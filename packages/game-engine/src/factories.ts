import { DICE_SIDES, MAX_PLAYERS, PIECES_PER_PLAYER, PLAYER_COLORS } from "./constants.js";
import type {
  DiceState,
  GameState,
  LobbyPlayerState,
  LobbyState,
  PieceState,
  PlayerColor,
  PlayerState,
  TurnState
} from "./types.js";

function createEmptyLobbySeat(color: PlayerColor, seatIndex: number): LobbyPlayerState {
  return {
    seatIndex,
    color,
    state: "open",
    name: null,
    isReady: false
  };
}

function createInitialPieces(ownerColor: PlayerColor): PieceState[] {
  return Array.from({ length: PIECES_PER_PLAYER }, (_, pieceIndex) => ({
    id: `${ownerColor}-${pieceIndex}`,
    ownerColor,
    pieceIndex,
    location: { kind: "yard" }
  }));
}

function createInitialDiceState(): DiceState {
  return {
    sides: DICE_SIDES,
    values: [],
    hasRolled: false
  };
}

function createInitialTurnState(activePlayerColor: PlayerColor): TurnState {
  return {
    turnNumber: 1,
    activePlayerColor,
    phase: "awaiting_roll"
  };
}

export function createInitialLobbyState(): LobbyState {
  return {
    phase: "waiting_for_players",
    maxPlayers: MAX_PLAYERS,
    seats: PLAYER_COLORS.map((color, seatIndex) => createEmptyLobbySeat(color, seatIndex))
  };
}

export function createInitialGameStateFromLobby(lobby: LobbyState): GameState {
  const occupiedSeats = lobby.seats.filter((seat) => seat.state === "occupied");

  if (occupiedSeats.length < 2) {
    throw new Error("At least two occupied lobby seats are required to start a game.");
  }

  const players: PlayerState[] = occupiedSeats.map((seat) => ({
    color: seat.color,
    seatIndex: seat.seatIndex,
    name: seat.name ?? seat.color,
    pieces: createInitialPieces(seat.color),
    hasFinished: false
  }));

  const [firstPlayer] = players;

  if (!firstPlayer) {
    throw new Error("Unable to determine the first player.");
  }

  return {
    phase: "in_progress",
    maxPlayers: MAX_PLAYERS,
    piecesPerPlayer: PIECES_PER_PLAYER,
    players,
    dice: createInitialDiceState(),
    // Turn-order rules can be refined later without changing the state shape.
    turn: createInitialTurnState(firstPlayer.color),
    winner: null
  };
}
