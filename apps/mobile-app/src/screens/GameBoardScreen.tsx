import { Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "../components/Button";
import { Card } from "../components/Card";
import { ScreenLayout } from "../components/ScreenLayout";
import { StatusBanner } from "../components/StatusBanner";
import { TrackGrid } from "../components/TrackGrid";
import {
  getActiveRollLabel,
  getLegalMoveMap,
  getOwnLegalMoves,
  getOwnPlayer,
  getPieceLocationLabel,
  getPlayerColorValue
} from "../lib/game-ui";
import { useAppStore } from "../store/app-store";
import { theme } from "../theme";

export function GameBoardScreen(): JSX.Element {
  const { roomState, gameState, yourPlayerId, statusMessage, errorMessage, rollDice, movePiece, disconnect } =
    useAppStore();

  const ownPlayer = getOwnPlayer(roomState, yourPlayerId);
  const ownColor = ownPlayer?.color ?? null;
  const legalMoves = getOwnLegalMoves(gameState, ownColor);
  const legalMoveMap = getLegalMoveMap(legalMoves);
  const activeTurnIsMine = Boolean(ownColor && gameState?.turn.activePlayerColor === ownColor);

  if (!gameState || !roomState) {
    return (
      <ScreenLayout title="Game Board" subtitle="Waiting for the server to send game state.">
        <StatusBanner message="No active game is loaded." tone="error" />
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout
      title={`Board ${roomState.roomCode}`}
      subtitle="The board is intentionally simple: numbered cells, colored pieces, and legal move taps."
    >
      <StatusBanner message={statusMessage} tone="info" />
      <StatusBanner message={errorMessage} tone="error" />
      <Card>
        <Text style={styles.summaryTitle}>Turn Summary</Text>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Current turn</Text>
          <Text style={styles.summaryValue}>{gameState.turn.activePlayerColor.toUpperCase()}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Phase</Text>
          <Text style={styles.summaryValue}>{gameState.turn.phase}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Dice</Text>
          <Text style={styles.summaryValue}>{getActiveRollLabel(gameState)}</Text>
        </View>
        {gameState.winner ? (
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Winner</Text>
            <Text style={[styles.summaryValue, styles.winnerValue]}>{gameState.winner.toUpperCase()}</Text>
          </View>
        ) : null}
        <Text style={styles.turnHint}>
          {activeTurnIsMine ? "Your turn." : `Waiting for ${gameState.turn.activePlayerColor}.`}
        </Text>
      </Card>
      <Card>
        <Text style={styles.sectionTitle}>Track</Text>
        <TrackGrid gameState={gameState} legalMoves={legalMoves} />
      </Card>
      <Card>
        <Text style={styles.sectionTitle}>Legal Pieces</Text>
        {legalMoves.length === 0 ? (
          <Text style={styles.hint}>No selectable pieces right now.</Text>
        ) : (
          <View style={styles.legalMoveList}>
            {legalMoves.map((move) => (
              <Pressable
                key={move.pieceId}
                onPress={() =>
                  movePiece({
                    playerColor: move.playerColor,
                    pieceId: move.pieceId
                  })
                }
                style={styles.legalMoveButton}
              >
                <Text style={styles.legalMoveTitle}>{move.pieceId}</Text>
                <Text style={styles.legalMoveText}>
                  {getPieceLocationLabel(move.from)} &#8594; {getPieceLocationLabel(move.to)}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </Card>
      <Card>
        <Text style={styles.sectionTitle}>Actions</Text>
        <View style={styles.actions}>
          <Button
            label="Roll Dice"
            disabled={!activeTurnIsMine || gameState.turn.phase !== "awaiting_roll"}
            onPress={rollDice}
          />
          <Button label="Disconnect" tone="secondary" onPress={disconnect} />
        </View>
        <Text style={styles.hint}>
          {activeTurnIsMine && gameState.turn.phase === "awaiting_move"
            ? "Tap one of your highlighted pieces below to send MOVE_PIECE."
            : "Wait for the server if it is not your move."}
        </Text>
      </Card>
          {gameState.players.map((player) => (
        <Card key={player.color}>
          <View style={styles.playerHeader}>
            <View style={[styles.playerSwatch, { backgroundColor: getPlayerColorValue(player.color) }]} />
            <View>
              <Text style={styles.playerTitle}>{player.name}</Text>
              <Text style={styles.playerSubtitle}>
                {player.color} • {gameState.turn.activePlayerColor === player.color ? "Current turn" : player.hasFinished ? "Finished" : "In play"}
              </Text>
            </View>
          </View>
          <View style={styles.pieceList}>
            {player.pieces.map((piece) => {
              const move = legalMoveMap[piece.id];
              const isInteractive = Boolean(move && activeTurnIsMine && gameState.turn.phase === "awaiting_move");

              return (
                <Pressable
                  key={piece.id}
                  disabled={!isInteractive}
                  onPress={() =>
                    movePiece({
                      playerColor: piece.ownerColor,
                      pieceId: piece.id
                    })
                  }
                  style={[
                    styles.pieceRow,
                    gameState.turn.activePlayerColor === player.color ? styles.activePlayerRow : null,
                    isInteractive ? styles.pieceRowInteractive : null
                  ]}
                >
                  <Text style={styles.pieceLabel}>
                    {piece.id} • {getPieceLocationLabel(piece.location)}
                  </Text>
                  <Text style={styles.pieceDestination}>
                    {move ? `to ${getPieceLocationLabel(move.to)}` : "No move"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>
      ))}
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  summaryTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: "800"
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm
  },
  summaryLabel: {
    color: theme.colors.textMuted,
    fontSize: 13,
    fontWeight: "700"
  },
  summaryValue: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: "800"
  },
  winnerValue: {
    color: theme.colors.success
  },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: "800"
  },
  turnHint: {
    color: theme.colors.textMuted,
    fontSize: 13
  },
  actions: {
    gap: theme.spacing.sm
  },
  legalMoveList: {
    gap: theme.spacing.xs
  },
  legalMoveButton: {
    borderColor: theme.colors.accent,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    backgroundColor: "#fbe9d7",
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    gap: 2
  },
  legalMoveTitle: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: "800"
  },
  legalMoveText: {
    color: theme.colors.textMuted,
    fontSize: 13
  },
  hint: {
    color: theme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18
  },
  playerHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm
  },
  playerSwatch: {
    width: 18,
    height: 18,
    borderRadius: 999
  },
  playerTitle: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: "800"
  },
  playerSubtitle: {
    color: theme.colors.textMuted,
    fontSize: 13
  },
  pieceList: {
    gap: theme.spacing.xs
  },
  pieceRow: {
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    gap: 2
  },
  pieceRowInteractive: {
    backgroundColor: "#fbe9d7",
    borderColor: theme.colors.accent
  },
  activePlayerRow: {
    backgroundColor: "#f8f2e6"
  },
  pieceLabel: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: "700"
  },
  pieceDestination: {
    color: theme.colors.textMuted,
    fontSize: 13
  }
});
