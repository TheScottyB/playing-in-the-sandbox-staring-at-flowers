import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	Alert,
	Linking,
	Modal,
	Platform,
	Pressable,
	StyleSheet,
	Text,
	View,
	type ViewStyle,
} from "react-native";
import {
	getSubscriptionOfferings,
	type PurchasesOffering,
	purchasePackage,
	restorePurchases,
} from "@/lib/purchases";
import { EYEBROW, PALETTE, RADIUS, TYPE } from "@/shared/constants/brand";
import { IridescentOverlay } from "./IridescentOverlay";

interface PremiumModalProps {
	visible: boolean;
	onClose: () => void;
	onSuccess: () => void;
}

export default function PremiumModal({
	visible,
	onClose,
	onSuccess,
}: PremiumModalProps) {
	const [purchasing, setPurchasing] = useState(false);
	const [offerings, setOfferings] = useState<PurchasesOffering[]>([]);
	const [selectedPackageId, setSelectedPackageId] = useState<string>("");
	const [loadingOfferings, setLoadingOfferings] = useState(true);
	const [offeringsError, setOfferingsError] = useState(false);
	const loadSeqRef = useRef(0);

	async function loadOfferings() {
		const reqId = ++loadSeqRef.current;
		setLoadingOfferings(true);
		setOfferingsError(false);
		setOfferings([]);
		setSelectedPackageId("");
		try {
			const pkgs = await getSubscriptionOfferings();
			if (reqId !== loadSeqRef.current) return;
			setOfferings(pkgs);
			if (pkgs.length > 0) {
				// Default to the monthly plan, else the first package. Match on
				// packageType, not identifier: identifiers come from two namespaces
				// ("premium_monthly" in mock mode vs "$rc_monthly" from RevenueCat in
				// production), so an identifier match would only ever hit in mock mode.
				const defaultPkg =
					pkgs.find((p) => p.packageType === "MONTHLY") || pkgs[0];
				setSelectedPackageId(defaultPkg.identifier);
			} else {
				setSelectedPackageId("");
				setOfferingsError(true);
			}
		} catch (e) {
			if (reqId !== loadSeqRef.current) return;
			console.error("Failed to load offerings:", e);
			setOfferings([]);
			setSelectedPackageId("");
			setOfferingsError(true);
		} finally {
			if (reqId === loadSeqRef.current) {
				setLoadingOfferings(false);
			}
		}
	}

	// biome-ignore lint/correctness/useExhaustiveDependencies: reload only when the modal opens
	useEffect(() => {
		if (visible) {
			loadOfferings();
		}
		return () => {
			loadSeqRef.current += 1;
		};
	}, [visible]);

	async function handlePurchase() {
		if (!selectedPackageId) {
			Alert.alert(
				"Subscription Unavailable",
				"We couldn't load the subscription options. Please check your connection and tap Retry.",
			);
			return;
		}
		if (offeringsError) {
			Alert.alert(
				"Subscription Unavailable",
				"We couldn't load the subscription options. Please check your connection and tap Retry.",
			);
			return;
		}
		setPurchasing(true);
		try {
			const success = await purchasePackage(selectedPackageId);
			if (success) {
				Alert.alert(
					"Premium Unlocked!",
					"Thank you for supporting Specimen Sandbox! All premium features are now active.",
					[
						{
							text: "Great!",
							onPress: () => {
								onSuccess();
								onClose();
							},
						},
					],
				);
			}
		} catch (e) {
			console.error("Purchase failed:", e);
			Alert.alert(
				"Purchase Error",
				"We were unable to complete your checkout transaction.",
			);
		} finally {
			setPurchasing(false);
		}
	}

	async function handleRestore() {
		setPurchasing(true);
		try {
			const success = await restorePurchases();
			if (success) {
				Alert.alert(
					"Restore Success",
					"Your Premium Pass was successfully restored! Enjoy all features.",
					[
						{
							text: "Great!",
							onPress: () => {
								onSuccess();
								onClose();
							},
						},
					],
				);
			} else {
				Alert.alert(
					"Restore Complete",
					"No previous purchases were found for this account.",
				);
			}
		} catch (e) {
			console.error("Restore failed:", e);
			Alert.alert("Restore Error", "Unable to restore purchases at this time.");
		} finally {
			setPurchasing(false);
		}
	}

	const selectedPkg = offerings.find((p) => p.identifier === selectedPackageId);
	const isLifetime = selectedPkg?.packageType === "LIFETIME";
	const billingDisclosure = isLifetime
		? Platform.select({
				ios: "One-time non-consumable purchase charged to your Apple Account at confirmation. Unlocks permanent Premium Pass access with no recurring charges or auto-renewal.",
				android:
					"One-time purchase charged to your Google Play account at confirmation. Unlocks permanent Premium Pass access with no recurring charges or auto-renewal.",
				default:
					"One-time purchase unlocking permanent Premium Pass access with no recurring charges or auto-renewal.",
			})
		: Platform.select({
				ios: "Subscriptions auto-renew at the price selected unless cancelled at least 24 hours prior to the end of the current billing period. Payments are charged to your Apple Account. You can manage or cancel your subscription anytime in your App Store Account Settings.",
				android:
					"Subscriptions auto-renew at the price selected unless cancelled prior to the end of the current billing period. Payments are charged to your Google Play account. You can manage or cancel your subscription anytime in Google Play Subscriptions.",
				default:
					"Subscriptions auto-renew at the price selected unless cancelled prior to the end of the current billing period. You can manage or cancel your subscription anytime in your account settings.",
			});

	return (
		<Modal
			visible={visible}
			animationType="fade"
			transparent={true}
			onRequestClose={onClose}
		>
			<View style={styles.overlay}>
				<View style={styles.glow} />
				<View style={styles.card}>
					<IridescentOverlay subtle />

					<Text style={styles.tag}>SPECIMEN PREMIUM</Text>
					<Text style={styles.title}>Unlock Premium Pass</Text>
					<Text style={styles.sub}>
						Enhance your daily flower ritual and support local offline database
						growth.
					</Text>

					<View style={styles.divider} />

					<View style={styles.features}>
						<View style={styles.featureRow}>
							<Text style={styles.featureIcon}>I</Text>
							<View style={styles.featureText}>
								<Text style={styles.featureTitle}>7-Day Archive</Text>
								<Text style={styles.featureDesc}>
									Return to the past week of daily blooms.
								</Text>
							</View>
						</View>

						<View style={styles.featureRow}>
							<Text style={styles.featureIcon}>II</Text>
							<View style={styles.featureText}>
								<Text style={styles.featureTitle}>
									Unlimited Botanical Search
								</Text>
								<Text style={styles.featureDesc}>
									Unlimited offline searches across the local species index.
								</Text>
							</View>
						</View>

						<View style={styles.featureRow}>
							<Text style={styles.featureIcon}>III</Text>
							<View style={styles.featureText}>
								<Text style={styles.featureTitle}>Travel Mode Atlas</Text>
								<Text style={styles.featureDesc}>
									Explore native flora across 112 states, provinces, and
									regions.
								</Text>
							</View>
						</View>

						<View style={styles.featureRow}>
							<Text style={styles.featureIcon}>IV</Text>
							<View style={styles.featureText}>
								<Text style={styles.featureTitle}>Unlimited Herbarium</Text>
								<Text style={styles.featureDesc}>
									Press unlimited specimens with personal field notes.
								</Text>
							</View>
						</View>
					</View>

					<View style={styles.divider} />

					{/* Packages Selection Section */}
					<View style={styles.packagesContainer}>
						{loadingOfferings ? (
							<ActivityIndicator
								size="small"
								color={PALETTE.accent}
								style={{ marginVertical: 20 }}
							/>
						) : offeringsError || offerings.length === 0 ? (
							<View style={styles.offeringsErrorBox}>
								<Text style={styles.offeringsErrorText}>
									We couldn't load the subscription options right now. Please
									check your connection and try again.
								</Text>
								<Pressable style={styles.retryBtn} onPress={loadOfferings}>
									<Text style={styles.retryBtnText}>Retry</Text>
								</Pressable>
							</View>
						) : (
							offerings.map((pkg) => {
								const isSelected = selectedPackageId === pkg.identifier;
								return (
									<Pressable
										key={pkg.identifier}
										style={[
											styles.packageCard,
											isSelected && styles.packageCardSelected,
										]}
										onPress={() => setSelectedPackageId(pkg.identifier)}
										disabled={purchasing}
									>
										<View style={styles.packageCardHeader}>
											<Text style={styles.packageTitle}>{pkg.title}</Text>
											<Text style={styles.packagePrice}>{pkg.priceString}</Text>
										</View>
										<Text style={styles.packageDesc}>{pkg.description}</Text>
										{isSelected && (
											<LinearGradient
												colors={[
													"rgba(242, 184, 218, 0.08)",
													"rgba(242, 184, 218, 0.0)",
												]}
												start={{ x: 0, y: 0 }}
												end={{ x: 1, y: 1 }}
												style={StyleSheet.absoluteFill}
												pointerEvents="none"
											/>
										)}
									</Pressable>
								);
							})
						)}
					</View>

					{/* Store Billing Disclosure */}
					<Text style={styles.disclosureText}>{billingDisclosure}</Text>

					<Pressable
						style={[
							styles.primaryBtn,
							(purchasing ||
								loadingOfferings ||
								offeringsError ||
								!selectedPackageId) &&
								styles.disabledBtn,
						]}
						onPress={handlePurchase}
						disabled={
							purchasing ||
							loadingOfferings ||
							offeringsError ||
							!selectedPackageId
						}
					>
						<LinearGradient
							colors={[PALETTE.accent, PALETTE.accentDeep]}
							start={{ x: 0, y: 0 }}
							end={{ x: 1, y: 1 }}
							style={styles.gradientBtn}
						>
							{purchasing ? (
								<ActivityIndicator size="small" color="#000" />
							) : (
								<Text style={styles.primaryBtnLabel}>UNLOCK PASS</Text>
							)}
						</LinearGradient>
					</Pressable>

					{/* Footer with Legal Links & Restores */}
					<View style={styles.footerRow}>
						<Pressable onPress={handleRestore} disabled={purchasing}>
							<Text style={styles.footerLink}>Restore Purchases</Text>
						</Pressable>
						<Pressable onPress={onClose} disabled={purchasing}>
							<Text style={styles.footerLink}>Close</Text>
						</Pressable>
					</View>

					<View style={styles.legalLinksRow}>
						<Pressable
							onPress={() =>
								Linking.openURL(
									"https://thescottyb.github.io/playing-in-the-sandbox-staring-at-flowers/privacy.html",
								)
							}
							disabled={purchasing}
						>
							<Text style={styles.legalLink}>Privacy Policy</Text>
						</Pressable>
						<Text style={styles.legalSeparator}>•</Text>
						<Pressable
							onPress={() =>
								Linking.openURL(
									"https://thescottyb.github.io/playing-in-the-sandbox-staring-at-flowers/terms.html",
								)
							}
							disabled={purchasing}
						>
							<Text style={styles.legalLink}>Terms of Use (EULA)</Text>
						</Pressable>
					</View>
				</View>
			</View>
		</Modal>
	);
}

const styles = StyleSheet.create({
	overlay: {
		flex: 1,
		backgroundColor: "rgba(5, 5, 8, 0.95)",
		justifyContent: "center",
		alignItems: "center",
		padding: 20,
	},
	glow: {
		position: "absolute",
		width: 250,
		height: 250,
		borderRadius: 125,
		backgroundColor: "rgba(242, 184, 218, 0.05)",
		...(Platform.select<ViewStyle>({
			web: { filter: "blur(80px)" },
			ios: {
				shadowColor: PALETTE.accent,
				shadowOffset: { width: 0, height: 0 },
				shadowOpacity: 0.35,
				shadowRadius: 60,
			},
			android: {
				backgroundColor: "rgba(242, 184, 218, 0.07)",
			},
			default: {},
		}) ?? {}),
	},
	card: {
		width: "100%",
		maxWidth: 420,
		backgroundColor: "#121216",
		borderRadius: RADIUS.card + 6,
		borderWidth: 1,
		borderColor: "rgba(242, 184, 218, 0.15)",
		padding: 24,
		alignItems: "center",
		shadowColor: "#000",
		shadowOffset: { width: 0, height: 12 },
		shadowOpacity: 0.5,
		shadowRadius: 16,
		elevation: 8,
	},
	tag: {
		...EYEBROW.tiny,
		color: PALETTE.accent,
		marginBottom: 8,
	},
	title: {
		fontFamily: TYPE.serif,
		fontSize: 24,
		color: PALETTE.paper,
		textAlign: "center",
		marginBottom: 8,
	},
	sub: {
		fontSize: 13,
		color: PALETTE.paperFaint,
		textAlign: "center",
		lineHeight: 18,
		paddingHorizontal: 8,
	},
	divider: {
		width: "100%",
		height: 1,
		backgroundColor: "rgba(255, 255, 255, 0.08)",
		marginVertical: 14,
	},
	features: {
		width: "100%",
		gap: 10,
	},
	featureRow: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 12,
	},
	featureIcon: {
		fontFamily: TYPE.serif,
		fontSize: 13,
		color: PALETTE.accent,
		width: 24,
		textAlign: "center",
		marginTop: 1,
	},
	featureText: {
		flex: 1,
	},
	featureTitle: {
		fontSize: 13,
		fontWeight: "600",
		color: PALETTE.paper,
		marginBottom: 2,
	},
	featureDesc: {
		fontSize: 11,
		color: PALETTE.paperGhost,
		lineHeight: 15,
	},
	packagesContainer: {
		width: "100%",
		gap: 10,
		marginBottom: 14,
	},
	packageCard: {
		width: "100%",
		backgroundColor: "#171721",
		borderRadius: 14,
		borderWidth: 1,
		borderColor: "rgba(255, 255, 255, 0.06)",
		padding: 12,
		overflow: "hidden",
	},
	packageCardSelected: {
		borderColor: "rgba(242, 184, 218, 0.5)",
		backgroundColor: "#1c1c28",
	},
	packageCardHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		marginBottom: 4,
	},
	packageTitle: {
		fontSize: 13,
		fontWeight: "bold",
		color: "#ffffff",
	},
	packagePrice: {
		fontSize: 13,
		fontWeight: "bold",
		color: PALETTE.accent,
	},
	packageDesc: {
		fontSize: 11,
		color: "rgba(255, 255, 255, 0.5)",
		lineHeight: 14,
	},
	disclosureText: {
		fontSize: 9,
		color: "rgba(255, 255, 255, 0.35)",
		textAlign: "center",
		lineHeight: 12,
		marginBottom: 16,
		paddingHorizontal: 4,
	},
	primaryBtn: {
		width: "100%",
		height: 48,
		borderRadius: 12,
		overflow: "hidden",
		marginBottom: 14,
	},
	disabledBtn: {
		opacity: 0.5,
	},
	offeringsErrorBox: {
		alignItems: "center",
		paddingVertical: 16,
		gap: 12,
	},
	offeringsErrorText: {
		color: "rgba(255, 255, 255, 0.7)",
		fontSize: 13,
		lineHeight: 19,
		textAlign: "center",
	},
	retryBtn: {
		borderWidth: 1,
		borderColor: "rgba(242, 184, 218, 0.4)",
		borderRadius: 10,
		paddingHorizontal: 22,
		paddingVertical: 8,
	},
	retryBtnText: {
		color: PALETTE.accent,
		fontSize: 14,
		fontWeight: "600",
	},
	gradientBtn: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
	},
	primaryBtnLabel: {
		color: "#000000",
		fontSize: 14,
		fontWeight: "bold",
		letterSpacing: 1.5,
	},
	footerRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		width: "100%",
		paddingHorizontal: 8,
		marginBottom: 12,
	},
	footerLink: {
		color: "rgba(255, 255, 255, 0.4)",
		fontSize: 12,
	},
	legalLinksRow: {
		flexDirection: "row",
		justifyContent: "center",
		alignItems: "center",
		gap: 8,
		width: "100%",
	},
	legalLink: {
		color: PALETTE.accentDeep,
		fontSize: 11,
	},
	legalSeparator: {
		color: "rgba(255, 255, 255, 0.3)",
		fontSize: 11,
	},
});
