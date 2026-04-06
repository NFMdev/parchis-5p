import { StyleSheet, Text, View } from "react-native";

import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ScreenLayout } from "../components/ScreenLayout";
import { StatusBanner } from "../components/StatusBanner";
import { getOwnPlayer, getPlayerColorValue } from "../lib/game-ui";
import { useAppStore } from "../store/app-store";
import { theme } from "../theme";

export function LobbyScreen(): JSX.Element {
  const { roomState, yourPlayerId, statusMessage, errorMessage, setReady, startGame, disconnect } =
    useAppStore();
  const ownPlayer = getOwnPlayer(roomState, yourPlayerId);

  if (!roomState) {
    return (
      <ScreenLayout title="Lobby" subtitle="Waiting for lobby state from the server.">
        <StatusBanner message="No active room is loaded." tone="error" />
      </ScreenLayout>
    );
  }

  const allPlayersReady = roomState.players.length > 1 && roomState.players.every((player) => player.isReady);
  const canStartGame = ownPlayer?.isHost === true && allPlayersReady;

  return (
    <ScreenLayout
      title={`Room ${roomState.roomCode}`}
      subtitle="The lobby is server-owned. Ready up here, then let the host start the match."
    >
      <StatusBanner message={statusMessage} tone="info" />
      <StatusBanner message={errorMessage} tone="error" />
      <Card>
        <Text style={styles.ownLabel}>You are {ownPlayer?.name ?? "unknown"}</Text>
        <Text style={styles.meta}>
          Color: {ownPlayer?.color ?? "unassigned"} • Role: {ownPlayer?.isHost ? "Host" : "Player"}
        </Text>
      </Card>
      <Card>
        <Text style={styles.sectionTitle}>Players</Text>
        <View style={styles.list}>
          {roomState.players.map((player) => (
            <View key={player.playerId} style={styles.playerRow}>
              <View style={styles.playerIdentity}>
                <View style={[styles.swatch, { backgroundColor: getPlayerColorValue(player.color) }]} />
                <View>
                  <Text style={styles.playerName}>
                    {player.name} {player.isHost ? "(Host)" : ""}
                  </Text>
                  <Text style={styles.playerMeta}>
                    Seat {player.seatIndex + 1} • {player.isConnected ? "Connected" : "Disconnected"}
                  </Text>
                </View>
              </View>
              <Text style={[styles.readyState, player.isReady ? styles.ready : styles.notReady]}>
                {player.isReady ? "Ready" : "Not ready"}
              </Text>
            </View>
          ))}
        </View>
      </Card>
      <Card>
        <Text style={styles.sectionTitle}>Actions</Text>
        <View style={styles.actions}>
          <Button
            label={ownPlayer?.isReady ? "Set Not Ready" : "Set Ready"}
            onPress={() => setReady(!(ownPlayer?.isReady ?? false))}
          />
          <Button label="Start Game" disabled={!canStartGame} onPress={startGame} />
          <Button label="Disconnect" tone="secondary" onPress={disconnect} />
        </View>
      </Card>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  ownLabel: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: "800"
  },
  meta: {
    color: theme.colors.textMuted,
    fontSize: 14
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: "800"
  },
  list: {
    gap: theme.spacing.sm
  },
  playerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm
  },
  playerIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    flex: 1
  },
  swatch: {
    width: 18,
    height: 18,
    borderRadius: 999
  },
  playerName: {
    color: theme.colors.text,
    fontSize: 15,
    fontWeight: "700"
  },
  playerMeta: {
    color: theme.colors.textMuted,
    fontSize: 13
  },
  readyState: {
    fontSize: 13,
    fontWeight: "800"
  },
  ready: {
    color: theme.colors.success
  },
  notReady: {
    color: theme.colors.danger
  },
  actions: {
    gap: theme.spacing.sm
  }
});

