import { StyleSheet, Text, View } from "react-native";
import type { GameState, LegalMove } from "@parchis-5p/game-engine";

import {
  getPlayerColorValue,
  getTrackDestinationIndices,
  getTrackOccupancy,
  isSafeTrackCell
} from "../lib/game-ui";
import { theme } from "../theme";

interface TrackGridProps {
  gameState: GameState;
  legalMoves?: LegalMove[];
}

export function TrackGrid({ gameState, legalMoves = [] }: TrackGridProps): JSX.Element {
  const occupancy = getTrackOccupancy(gameState);
  const legalDestinations = new Set(getTrackDestinationIndices(legalMoves));

  return (
    <View style={styles.grid}>
      {Array.from({ length: 70 }, (_, trackIndex) => {
        const pieces = occupancy[trackIndex] ?? [];

        return (
          <View
            key={trackIndex}
            style={[
              styles.cell,
              isSafeTrackCell(trackIndex) ? styles.safeCell : null,
              legalDestinations.has(trackIndex) ? styles.legalCell : null
            ]}
          >
            <View style={styles.header}>
              <Text style={styles.index}>{trackIndex}</Text>
              {isSafeTrackCell(trackIndex) ? <Text style={styles.badge}>SAFE</Text> : null}
              {legalDestinations.has(trackIndex) ? <Text style={styles.legalBadge}>MOVE</Text> : null}
            </View>
            <View style={styles.pieces}>
              {pieces.map((color, pieceIndex) => (
                <View
                  key={`${trackIndex}-${color}-${pieceIndex}`}
                  style={[styles.piece, { backgroundColor: getPlayerColorValue(color) }]}
                >
                  <Text style={styles.pieceLabel}>{color.slice(0, 1).toUpperCase()}</Text>
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.xs
  },
  cell: {
    width: "13.2%",
    minWidth: 46,
    aspectRatio: 1,
    backgroundColor: theme.colors.trackCell,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: theme.radius.sm,
    padding: 4,
    justifyContent: "space-between"
  },
  header: {
    gap: 2
  },
  safeCell: {
    backgroundColor: theme.colors.safeCell
  },
  legalCell: {
    borderColor: theme.colors.accent,
    borderWidth: 2
  },
  index: {
    color: theme.colors.text,
    fontSize: 11,
    fontWeight: "700"
  },
  badge: {
    color: theme.colors.textMuted,
    fontSize: 9,
    fontWeight: "700"
  },
  legalBadge: {
    color: theme.colors.accent,
    fontSize: 9,
    fontWeight: "800"
  },
  pieces: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 3
  },
  piece: {
    width: 12,
    height: 12,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center"
  },
  pieceLabel: {
    color: theme.colors.white,
    fontSize: 7,
    fontWeight: "800"
  }
});
