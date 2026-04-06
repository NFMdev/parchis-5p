import { StyleSheet, Text } from "react-native";

import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ScreenLayout } from "../components/ScreenLayout";
import { useAppStore } from "../store/app-store";
import { theme } from "../theme";

export function HomeScreen(): JSX.Element {
  const setCurrentScreen = useAppStore((state) => state.setCurrentScreen);

  return (
    <ScreenLayout
      title="Parchis 5P"
      subtitle="A simple Expo client for LAN rooms, lobby state, and server-authoritative board play."
    >
      <Card>
        <Text style={styles.heading}>LAN Multiplayer Client</Text>
        <Text style={styles.body}>
          Connect to a local WebSocket server, create or join a room, ready up, and play from the
          server-driven game state.
        </Text>
        <Button label="Open LAN Setup" onPress={() => setCurrentScreen("join-create")} />
      </Card>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  heading: {
    color: theme.colors.text,
    fontSize: 22,
    fontWeight: "800"
  },
  body: {
    color: theme.colors.textMuted,
    fontSize: 15,
    lineHeight: 22
  }
});

