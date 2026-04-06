import { StyleSheet, Text, View } from "react-native";

import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { Field } from "../components/Field";
import { ScreenLayout } from "../components/ScreenLayout";
import { StatusBanner } from "../components/StatusBanner";
import { useAppStore } from "../store/app-store";
import { theme } from "../theme";

export function JoinCreateRoomScreen(): JSX.Element {
  const {
    connectionStatus,
    hasStaleSession,
    serverHost,
    serverPort,
    playerName,
    roomCodeInput,
    roomState,
    gameState,
    statusMessage,
    errorMessage,
    setCurrentScreen,
    setServerHost,
    setServerPort,
    setPlayerName,
    setRoomCodeInput,
    connect,
    disconnect,
    createRoom,
    joinRoom,
    clearError
  } = useAppStore();

  const isConnected = connectionStatus === "connected";

  return (
    <ScreenLayout
      title="Join Or Create"
      subtitle="Point the app at your local server first, then create a room or join with a code."
    >
      <StatusBanner message={statusMessage} tone="info" />
      <StatusBanner message={errorMessage} tone="error" />
      {hasStaleSession ? (
        <Card>
          <Text style={styles.sectionTitle}>Reconnect Hint</Text>
          <Text style={styles.helperText}>
            Last known room: {(roomState?.roomCode ?? roomCodeInput) || "unknown"}
          </Text>
          <Text style={styles.helperText}>
            Last screen: {gameState ? "Game in progress or finished" : "Lobby"}
          </Text>
          <Text style={styles.helperText}>
            Reconnect to the same server, then join the room again with the saved code.
          </Text>
        </Card>
      ) : null}
      <Card>
        <Field
          label="Server IP"
          value={serverHost}
          placeholder="192.168.1.10"
          onChangeText={(value) => {
            clearError();
            setServerHost(value);
          }}
        />
        <Field
          label="Port"
          value={serverPort}
          placeholder="8080"
          keyboardType="number-pad"
          onChangeText={(value) => {
            clearError();
            setServerPort(value);
          }}
        />
        <Field
          label="Player Name"
          value={playerName}
          placeholder="Player name"
          autoCapitalize="words"
          onChangeText={(value) => {
            clearError();
            setPlayerName(value);
          }}
        />
        <Field
          label="Room Code"
          value={roomCodeInput}
          placeholder="ABC123"
          autoCapitalize="characters"
          onChangeText={(value) => {
            clearError();
            setRoomCodeInput(value);
          }}
        />
      </Card>
      <Card>
        <Text style={styles.sectionTitle}>Connection</Text>
        <View style={styles.actions}>
          <Button
            label={connectionStatus === "connecting" ? "Connecting..." : "Connect"}
            disabled={connectionStatus === "connecting"}
            onPress={() => void connect()}
          />
          <Button label="Disconnect" tone="secondary" onPress={disconnect} />
        </View>
      </Card>
      <Card>
        <Text style={styles.sectionTitle}>Room Actions</Text>
        <View style={styles.actions}>
          <Button label="Create Room" disabled={!isConnected} onPress={() => void createRoom()} />
          <Button label="Join Room" disabled={!isConnected} onPress={() => void joinRoom()} />
        </View>
      </Card>
      <Button label="Back" tone="secondary" onPress={() => setCurrentScreen("home")} />
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: "800"
  },
  helperText: {
    color: theme.colors.textMuted,
    fontSize: 14,
    lineHeight: 20
  },
  actions: {
    gap: theme.spacing.sm
  }
});
