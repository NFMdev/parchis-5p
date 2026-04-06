import { StyleSheet, Text, TextInput, View } from "react-native";

import { theme } from "../theme";

interface FieldProps {
  label: string;
  value: string;
  placeholder: string;
  onChangeText(value: string): void;
  autoCapitalize?: "none" | "characters" | "words";
  keyboardType?: "default" | "number-pad";
}

export function Field({
  label,
  value,
  placeholder,
  onChangeText,
  autoCapitalize = "none",
  keyboardType = "default"
}: FieldProps): JSX.Element {
  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textMuted}
        style={styles.input}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: theme.spacing.xs
  },
  label: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: "700"
  },
  input: {
    backgroundColor: theme.colors.white,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    color: theme.colors.text,
    fontSize: 16,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm
  }
});

