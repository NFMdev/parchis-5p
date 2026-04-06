import { getLegalMoves, isSafeCell, type GameState, type LegalMove, type PieceLocation, type PlayerColor } from "@parchis-5p/game-engine";
import type { RoomPlayer, RoomState } from "@parchis-5p/shared-protocol";

import { theme } from "../theme";

export function getOwnPlayer(roomState: RoomState | null, yourPlayerId: string | null): RoomPlayer | null {
  if (!roomState || !yourPlayerId) {
    return null;
  }

  return roomState.players.find((player) => player.playerId === yourPlayerId) ?? null;
}

export function getPlayerColorValue(color: PlayerColor): string {
  return theme.playerColors[color];
}

export function getPieceLocationLabel(location: PieceLocation): string {
  if (location.kind === "yard") {
    return "Yard";
  }

  if (location.kind === "home") {
    return "Home";
  }

  if (location.kind === "track") {
    return `Track ${location.trackIndex}`;
  }

  return `Goal ${location.laneIndex}`;
}

export function getTrackOccupancy(gameState: GameState): Record<number, PlayerColor[]> {
  const occupancy: Record<number, PlayerColor[]> = {};

  for (const player of gameState.players) {
    for (const piece of player.pieces) {
      if (piece.location.kind !== "track") {
        continue;
      }

      const current = occupancy[piece.location.trackIndex] ?? [];
      occupancy[piece.location.trackIndex] = [...current, piece.ownerColor];
    }
  }

  return occupancy;
}

export function getOwnLegalMoves(gameState: GameState | null, ownColor: PlayerColor | null) {
  if (!gameState || !ownColor) {
    return [];
  }

  return getLegalMoves(gameState).filter((move) => move.playerColor === ownColor);
}

export function getLegalMoveMap(legalMoves: LegalMove[]): Record<string, LegalMove> {
  return Object.fromEntries(legalMoves.map((move) => [move.pieceId, move]));
}

export function getTrackDestinationIndices(legalMoves: LegalMove[]): number[] {
  return legalMoves.flatMap((move) =>
    move.to.kind === "track" ? [move.to.trackIndex] : []
  );
}

export function getActiveRollLabel(gameState: GameState | null): string {
  if (!gameState || !gameState.dice.hasRolled || gameState.dice.values.length === 0) {
    return "No roll";
  }

  return String(gameState.dice.values[0]);
}

export function isSafeTrackCell(trackIndex: number): boolean {
  return isSafeCell(trackIndex);
}
