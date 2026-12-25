import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { useState } from "react";
import {
	Alert,
	Modal,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	View,
} from "react-native";
import { PALETTE } from "@/constants/brand";
import { CDN_BASE_URL } from "@/lib/dailyFlower";
import { modalStyles } from "@/styles/modals.styles";

interface DevDiagnosticsModalProps {
	visible: boolean;
	activeOverride: string | null;
	dbCount: number | null;
	onApplyOverride: (regionCode: string | null) => void;
	onClose: () => void;
}

const DEV_CHIPS: { code: string | null; label: string }[] = [
	{ code: null, label: "System" },
	{ code: "default", label: "default" },
	{ code: "CA", label: "CA" },
	{ code: "NY", label: "NY" },
	{ code: "TX", label: "TX" },
	{ code: "MX-MEX", label: "MX-MEX" },
	{ code: "IS", label: "IS" },
	{ code: "RU-MOW", label: "RU-MOW" },
	{ code: "CN-BJ", label: "CN-BJ" },
	{ code: "CA-ON", label: "CA-ON" },
];

/**
 * Strictly isolated behind the 5-tap `__DEV__` eyebrow gesture.
 * Never rendered in production or opened by Travel Mode.
 */
export function DevDiagnosticsModal({
	visible,
	activeOverride,
	dbCount,
	onApplyOverride,
	onClose,
}: DevDiagnosticsModalProps) {
	const [customCode, setCustomCode] = useState("");

	if (!__DEV__) return null;

	return (
		<Modal
			visible={visible}
			animationType="slide"
			transparent
			onRequestClose={onClose}
		>
			<View style={modalStyles.overlay}>
				<View style={modalStyles.sheet}>
					<Text style={modalStyles.headerCentered}>Diagnostics</Text>

					<Text style={modalStyles.eyebrow}>ACTIVE LOCATION OVERRIDE</Text>
					<Text style={modalStyles.statusValue}>
						{activeOverride ?? "System Location (No Override)"}
					</Text>

					<Text style={modalStyles.sectionTitle}>QUICK OVERRIDE</Text>
					<ScrollView
						contentContainerStyle={styles.chipWrap}
						showsVerticalScrollIndicator={false}
						style={styles.chipScroll}
					>
						{DEV_CHIPS.map((item) => {
							const isSelected = activeOverride === item.code;
							return (
								<Pressable
									key={String(item.code)}
									style={[
										modalStyles.chip,
										isSelected && modalStyles.chipSelected,
									]}
									onPress={() => onApplyOverride(item.code)}
								>
									<Text
										style={[
											modalStyles.chipText,
											isSelected && modalStyles.chipTextSelected,
										]}
									>
										{item.label}
									</Text>
								</Pressable>
							);
						})}
					</ScrollView>

					<Text style={modalStyles.sectionTitle}>CUSTOM REGION CODE</Text>
					<View style={modalStyles.inputRow}>
						<TextInput
							style={modalStyles.textInput}
							placeholder="e.g. CA-QC, AL, WY"
							placeholderTextColor={PALETTE.paperLow}
							value={customCode}
							onChangeText={setCustomCode}
							autoCapitalize="characters"
							autoCorrect={false}
						/>
						<Pressable
							style={modalStyles.applyBtn}
							onPress={() => {
								const trimmed = customCode.trim().toUpperCase();
								if (!trimmed) {
									Alert.alert("Invalid Code", "Please enter a region code.");
									return;
								}
								setCustomCode("");
								onApplyOverride(trimmed);
							}}
						>
							<Text style={modalStyles.applyBtnText}>Apply</Text>
						</Pressable>
					</View>

					<Text style={modalStyles.sectionTitle}>RUNTIME</Text>
					<View style={styles.diagBlock}>
						<Text style={modalStyles.diagText}>
							App Version: {Constants.expoConfig?.version ?? "Unknown"}
						</Text>
						<Text style={modalStyles.diagText}>
							OTA Update ID: {Updates.updateId ?? "None (Dev/Base Build)"}
						</Text>
						<Text style={modalStyles.diagText}>Environment: Development</Text>
						<Text style={modalStyles.diagText}>
							Local Species DB:{" "}
							{dbCount !== null ? `${dbCount} records` : "Loading..."}
						</Text>
						<Text style={modalStyles.diagText} numberOfLines={2}>
							CDN Base: {CDN_BASE_URL}
						</Text>
					</View>

					<Pressable
						style={modalStyles.dismissBtn}
						onPress={onClose}
						accessibilityRole="button"
						accessibilityLabel="Dismiss"
					>
						<Text style={modalStyles.dismissBtnText}>Dismiss</Text>
					</Pressable>
				</View>
			</View>
		</Modal>
	);
}

const styles = StyleSheet.create({
	chipScroll: {
		maxHeight: 120,
	},
	chipWrap: {
		flexDirection: "row",
		flexWrap: "wrap",
		gap: 8,
		paddingBottom: 6,
	},
	diagBlock: {
		marginBottom: 8,
		gap: 3,
	},
});
