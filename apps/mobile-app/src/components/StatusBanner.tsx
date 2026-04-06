import { StyleSheet, Text, View } from "react-native";

import { theme } from "../theme";

interface StatusBannerProps {
  message: string | null;
  tone?: "info" | "error";
}

export function StatusBanner({ message, tone = "info" }: StatusBannerProps): JSX.Element | null {
  if (!message) {
    return null;
  }

  return (
    <View style={[styles.banner, tone === "info" ? styles.info : styles.error]}>
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm
  },
  info: {
    backgroundColor: "#eef6fb",
    borderColor: "#b7d2e5"
  },
  error: {
    backgroundColor: "#fdeaea",
    borderColor: "#e4afaf"
  },
  text: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: "600"
  }
});

