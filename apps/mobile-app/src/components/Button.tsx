import { Pressable, StyleSheet, Text } from "react-native";

import { theme } from "../theme";

interface ButtonProps {
  label: string;
  onPress(): void;
  disabled?: boolean;
  tone?: "primary" | "secondary" | "danger";
}

export function Button({ label, onPress, disabled = false, tone = "primary" }: ButtonProps): JSX.Element {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        tone === "primary" ? styles.primary : null,
        tone === "secondary" ? styles.secondary : null,
        tone === "danger" ? styles.danger : null,
        disabled ? styles.disabled : null
      ]}
    >
      <Text style={[styles.label, tone === "secondary" ? styles.secondaryLabel : null]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    minHeight: 48
  },
  primary: {
    backgroundColor: theme.colors.accent,
    borderColor: theme.colors.accent
  },
  secondary: {
    backgroundColor: theme.colors.surfaceStrong,
    borderColor: theme.colors.border
  },
  danger: {
    backgroundColor: theme.colors.danger,
    borderColor: theme.colors.danger
  },
  disabled: {
    opacity: 0.45
  },
  label: {
    color: theme.colors.white,
    fontSize: 15,
    fontWeight: "700"
  },
  secondaryLabel: {
    color: theme.colors.text
  }
});

