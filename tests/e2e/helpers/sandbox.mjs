import { spawn, spawnSync } from "node:child_process";
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { REPO_ROOT } from "./repo.mjs";

export function createTempSandbox(prefix = "flowers-e2e-") {
	const dir = mkdtempSync(join(tmpdir(), prefix));
	return {
		dir,
		cleanup() {
			rmSync(dir, { recursive: true, force: true });
		},
	};
}

function prepareSandbox(scriptRelPath, options) {
	const sandbox = createTempSandbox("flowers-cli-");
	const projectRoot = join(sandbox.dir, "project");
	mkdirSync(projectRoot, { recursive: true });

	const destScript = join(projectRoot, scriptRelPath);
	mkdirSync(dirname(destScript), { recursive: true });
	copyFileSync(join(REPO_ROOT, scriptRelPath), destScript);

	const repoNm = join(REPO_ROOT, "node_modules");
	if (existsSync(repoNm)) {
		symlinkSync(repoNm, join(projectRoot, "node_modules"), "dir");
	}

	if (options.linkEasKit) {
		const realKit = resolve(REPO_ROOT, "..", "eas-app-store-kit");
		const kitDest = join(sandbox.dir, "eas-app-store-kit");
		if (existsSync(realKit)) {
			symlinkSync(realKit, kitDest, "dir");
		} else {
			// Hermetic stub matching eas-app-store-kit's public surface when the
			// sibling repo is absent (e.g., GitHub Actions or isolated worktrees).
			const kitSrc = join(kitDest, "src");
			mkdirSync(kitSrc, { recursive: true });
			writeFileSync(
				join(kitSrc, "index.mjs"),
				`import { createPrivateKey, sign } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ASC_BASE_URL = "https://api.appstoreconnect.apple.com/v1";

export class AppStoreConnectError extends Error {
	constructor(message, status, payload) {
		super(message);
		this.name = "AppStoreConnectError";
		this.status = status;
		this.payload = payload;
	}
}

export function parsePrivateKey(privateKeyText) {
	return createPrivateKey(privateKeyText);
}

export async function loadConfig({ projectRoot = process.cwd(), env = process.env } = {}) {
	const getEnv = (key) => env[key];
	const inlineKey = getEnv("APP_STORE_CONNECT_PRIVATE_KEY") || getEnv("ASC_PRIVATE_KEY");
	const keyPath = getEnv("APP_STORE_CONNECT_PRIVATE_KEY_PATH") || getEnv("ASC_PRIVATE_KEY_PATH") || getEnv("ASC_KEY_PATH");
	let privateKey = inlineKey;
	if (!privateKey && keyPath) {
		privateKey = readFileSync(resolve(projectRoot, keyPath), "utf8");
	}
	if (privateKey) {
		privateKey = privateKey.replace(/\\\\n/g, "\\n");
	}
	const dryRunRaw = String(getEnv("APP_STORE_DRY_RUN") ?? "").toLowerCase();
	return {
		appId: getEnv("APP_STORE_CONNECT_APP_ID") || getEnv("ASC_APP_ID"),
		keyId: getEnv("APP_STORE_CONNECT_KEY_ID") || getEnv("ASC_KEY_ID"),
		issuerId: getEnv("APP_STORE_CONNECT_ISSUER_ID") || getEnv("ASC_ISSUER_ID"),
		privateKey,
		dryRun: ["1", "true", "yes", "on"].includes(dryRunRaw),
		quiet: ["1", "true", "yes", "on"].includes(String(getEnv("APP_STORE_QUIET") ?? "").toLowerCase()),
	};
}

export class AppStoreConnectClient {
	constructor({ keyId, issuerId, privateKey, dryRun = false, verbose = false, quiet = false, fetch: fetchImpl } = {}) {
		this.keyId = keyId;
		this.issuerId = issuerId;
		this.privateKey = privateKey;
		this.dryRun = dryRun;
		this.verbose = verbose;
		this.quiet = quiet;
		this.fetch = fetchImpl ?? globalThis.fetch;
	}
	log(msg) {
		if (!this.quiet) process.stdout.write(\`\${msg}\\n\`);
	}
	token() {
		const now = Math.floor(Date.now() / 1000);
		const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
		const input = \`\${b64({ alg: "ES256", kid: this.keyId, typ: "JWT" })}.\${b64({ aud: "appstoreconnect-v1", exp: now + 1200, iat: now, iss: this.issuerId })}\`;
		const sig = sign("sha256", Buffer.from(input), { key: this.privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url");
		return \`\${input}.\${sig}\`;
	}
	async request(method, path, { query, body } = {}) {
		const url = new URL(\`\${ASC_BASE_URL}\${path}\`);
		for (const [key, value] of Object.entries(query ?? {})) {
			if (value === undefined || value === null || value === "") continue;
			url.searchParams.set(key, String(value));
		}
		const response = await this.fetch(url, {
			method,
			headers: {
				Authorization: \`Bearer \${this.token()}\`,
				"Content-Type": "application/json",
			},
			body: body ? JSON.stringify(body) : undefined,
		});
		const text = await response.text();
		const payload = text ? JSON.parse(text) : {};
		if (!response.ok) {
			throw new AppStoreConnectError(\`\${method} \${path} failed with \${response.status}\`, response.status, payload);
		}
		return payload;
	}
}
`,
				"utf8",
			);
		}
	}

	for (const rel of options.copyFiles ?? []) {
		const src = join(REPO_ROOT, rel);
		if (!existsSync(src)) continue;
		const dst = join(projectRoot, rel);
		mkdirSync(dirname(dst), { recursive: true });
		copyFileSync(src, dst);
	}

	for (const [rel, content] of Object.entries(options.seedFiles ?? {})) {
		const dst = join(projectRoot, rel);
		mkdirSync(dirname(dst), { recursive: true });
		writeFileSync(dst, content);
	}

	const nodeArgs = [];
	if (
		options.preloadCode ||
		options.mockTimeIso ||
		options.fastTimers ||
		options.httpProxyBaseMap
	) {
		const preloadPath = join(sandbox.dir, "preload.mjs");
		const parts = [];
		if (options.fastTimers) {
			parts.push(`
const origSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...rest) => {
	const scaled = typeof ms === "number" && ms >= 100 ? 5 : ms;
	return origSetTimeout(fn, scaled, ...rest);
};`);
		}
		if (options.mockTimeIso) {
			parts.push(`
const RealDate = Date;
const fixedMs = RealDate.parse(${JSON.stringify(options.mockTimeIso)});
class MockDate extends RealDate {
	constructor(...args) {
		if (args.length === 0) {
			super(fixedMs);
		} else {
			super(...args);
		}
	}
	static now() {
		return fixedMs;
	}
}
globalThis.Date = MockDate;`);
		}
		if (options.httpProxyBaseMap) {
			parts.push(`
const origFetch = globalThis.fetch;
const proxyMap = ${JSON.stringify(options.httpProxyBaseMap)};
globalThis.fetch = async (input, init) => {
	const urlStr =
		typeof input === "string"
			? input
			: input instanceof URL
				? input.href
				: input.url;
	for (const [prefix, target] of Object.entries(proxyMap)) {
		if (urlStr.startsWith(prefix)) {
			const rewritten = target + urlStr.slice(prefix.length);
			return origFetch(rewritten, init);
		}
	}
	return origFetch(input, init);
};`);
		}
		if (options.preloadCode) {
			parts.push(options.preloadCode);
		}
		writeFileSync(preloadPath, parts.join("\n"), "utf8");
		nodeArgs.push("--import", preloadPath);
	}

	const env = { ...process.env, ...(options.env ?? {}) };
	for (const k of options.unsetEnv ?? []) {
		delete env[k];
	}

	return { sandbox, projectRoot, destScript, nodeArgs, env };
}

export function runScriptInSandbox(scriptRelPath, options = {}) {
	const { sandbox, projectRoot, destScript, nodeArgs, env } = prepareSandbox(
		scriptRelPath,
		options,
	);
	try {
		const res = spawnSync(
			process.execPath,
			[...nodeArgs, destScript, ...(options.args ?? [])],
			{
				cwd: options.cwd ?? projectRoot,
				env,
				encoding: "utf8",
				timeout: options.timeout ?? 30000,
			},
		);

		let inspectResult = null;
		if (options.inspect) {
			inspectResult = options.inspect(projectRoot, sandbox.dir);
		}

		return {
			status: res.status ?? 1,
			stdout: res.stdout ?? "",
			stderr: res.stderr ?? "",
			signal: res.signal ?? null,
			inspectResult,
		};
	} finally {
		sandbox.cleanup();
	}
}

export async function runScriptInSandboxAsync(scriptRelPath, options = {}) {
	const { sandbox, projectRoot, destScript, nodeArgs, env } = prepareSandbox(
		scriptRelPath,
		options,
	);
	try {
		const res = await new Promise((resolveRun) => {
			const child = spawn(
				process.execPath,
				[...nodeArgs, destScript, ...(options.args ?? [])],
				{
					cwd: options.cwd ?? projectRoot,
					env,
					stdio: ["ignore", "pipe", "pipe"],
				},
			);
			let stdout = "";
			let stderr = "";
			let timedOut = false;
			const timer = setTimeout(() => {
				timedOut = true;
				child.kill("SIGKILL");
			}, options.timeout ?? 30000);
			child.stdout.on("data", (d) => {
				stdout += d.toString("utf8");
			});
			child.stderr.on("data", (d) => {
				stderr += d.toString("utf8");
			});
			child.on("close", (code, signal) => {
				clearTimeout(timer);
				resolveRun({
					status: timedOut ? 1 : (code ?? 1),
					stdout,
					stderr,
					signal: signal ?? null,
				});
			});
		});

		let inspectResult = null;
		if (options.inspect) {
			inspectResult = options.inspect(projectRoot, sandbox.dir);
		}

		return { ...res, inspectResult };
	} finally {
		sandbox.cleanup();
	}
}
