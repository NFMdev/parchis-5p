import { StyleSheet, Text } from "react-native";

import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ScreenLayout } from "../components/ScreenLayout";
import { StatusBanner } from "../components/StatusBanner";
import { useAppStore } from "../store/app-store";
import { theme } from "../theme";

export function EndScreen(): JSX.Element {
  const { gameState, statusMessage, errorMessage, disconnect } = useAppStore();

  return (
    <ScreenLayout
      title="Game Finished"
      subtitle="The match is over. Review the winner and return to the home screen."
    >
      <StatusBanner message={statusMessage} tone="info" />
      <StatusBanner message={errorMessage} tone="error" />
      <Card>
        <Text style={styles.winnerLabel}>Winner</Text>
        <Text style={styles.winnerValue}>{gameState?.winner?.toUpperCase() ?? "Unknown"}</Text>
      </Card>
      <Button label="Back To Home" onPress={disconnect} />
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  winnerLabel: {
    color: theme.colors.textMuted,
    fontSize: 14,
    fontWeight: "700"
  },
  winnerValue: {
    color: theme.colors.text,
    fontSize: 28,
    fontWeight: "800"
  }
});
