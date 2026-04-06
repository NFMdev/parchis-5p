import { DICE_SIDES } from "./constants.js";
import { getLegalMoves, validateMove } from "./moves.js";
import type {
  GameState,
  MoveInput,
  PieceLocation,
  PlayerColor,
  PlayerState
} from "./types.js";

function cloneLocation(location: PieceLocation): PieceLocation {
  if (location.kind === "track") {
    return { kind: "track", trackIndex: location.trackIndex };
  }

  if (location.kind === "home-lane") {
    return { kind: "home-lane", laneIndex: location.laneIndex };
  }

  if (location.kind === "yard") {
    return { kind: "yard" };
  }

  return { kind: "home" };
}

function getPlayerByColor(state: GameState, color: PlayerColor): PlayerState | undefined {
  return state.players.find((player) => player.color === color);
}

function getCurrentRollValue(state: GameState): number {
  if (!state.dice.hasRolled) {
    throw new Error("A die roll is required before resolving the turn.");
  }

  const value = state.dice.values[0];

  if (value === undefined) {
    throw new Error("No die value available.");
  }

  if (!Number.isInteger(value) || value < 1 || value > DICE_SIDES) {
    throw new Error("The current die value is invalid.");
  }

  return value;
}

function getResolvedPlayers(players: PlayerState[]): PlayerState[] {
  return players.map((player) => ({
    ...player,
    pieces: player.pieces.map((piece) => ({
      ...piece,
      location: cloneLocation(piece.location)
    })),
    hasFinished: player.pieces.every((piece) => piece.location.kind === "home")
  }));
}

function getNextActivePlayerColor(state: GameState, currentColor: PlayerColor): PlayerColor {
  const currentIndex = state.players.findIndex((player) => player.color === currentColor);

  if (currentIndex === -1) {
    throw new Error(`Player ${currentColor} is not present in the current game state.`);
  }

  for (let offset = 1; offset <= state.players.length; offset += 1) {
    const candidate = state.players[(currentIndex + offset) % state.players.length];

    if (candidate && !candidate.hasFinished) {
      return candidate.color;
    }
  }

  throw new Error("Unable to determine the next active player.");
}

function getRollValue(randomValue?: number): number {
  if (randomValue !== undefined) {
    if (!Number.isInteger(randomValue) || randomValue < 1 || randomValue > DICE_SIDES) {
      throw new Error(`Injected die value must be an integer between 1 and ${DICE_SIDES}.`);
    }

    return randomValue;
  }

  return Math.floor(Math.random() * DICE_SIDES) + 1;
}

export function advanceTurn(state: GameState): GameState {
  if (state.phase !== "in_progress") {
    throw new Error("Cannot advance turn when the game is not in progress.");
  }

  const players = getResolvedPlayers(state.players);
  const nextActivePlayerColor = getNextActivePlayerColor(
    { ...state, players },
    state.turn.activePlayerColor
  );

  return {
    ...state,
    players,
    dice: {
      ...state.dice,
      values: [],
      hasRolled: false
    },
    turn: {
      ...state.turn,
      turnNumber: state.turn.turnNumber + 1,
      activePlayerColor: nextActivePlayerColor,
      phase: "awaiting_roll"
    }
  };
}

export function resolveEndOfMove(state: GameState): GameState {
  if (state.phase !== "in_progress") {
    throw new Error("Cannot resolve a move when the game is not in progress.");
  }

  if (state.turn.phase !== "awaiting_move") {
    throw new Error("Game is not waiting for move resolution.");
  }

  const players = getResolvedPlayers(state.players);
  const activePlayer = getPlayerByColor({ ...state, players }, state.turn.activePlayerColor);

  if (!activePlayer) {
    throw new Error(`Active player ${state.turn.activePlayerColor} was not found.`);
  }

  const winner = activePlayer.hasFinished ? activePlayer.color : null;

  if (winner) {
    return {
      ...state,
      phase: "finished",
      players,
      dice: {
        ...state.dice,
        values: [],
        hasRolled: false
      },
      turn: {
        ...state.turn,
        turnNumber: state.turn.turnNumber + 1,
        phase: "awaiting_roll"
      },
      winner
    };
  }

  const rollValue = getCurrentRollValue(state);

  if (rollValue === 6) {
    return {
      ...state,
      players,
      dice: {
        ...state.dice,
        values: [],
        hasRolled: false
      },
      turn: {
        ...state.turn,
        turnNumber: state.turn.turnNumber + 1,
        phase: "awaiting_roll"
      },
      winner: null
    };
  }

  return advanceTurn({ ...state, players, winner: null });
}

export function rollDice(state: GameState, randomValue?: number): GameState {
  if (state.phase !== "in_progress") {
    throw new Error("Cannot roll dice when the game is not in progress.");
  }

  if (state.turn.phase !== "awaiting_roll") {
    throw new Error("Current player has already rolled this turn.");
  }

  const rolledState: GameState = {
    ...state,
    dice: {
      ...state.dice,
      values: [getRollValue(randomValue)],
      hasRolled: true
    },
    turn: {
      ...state.turn,
      phase: "awaiting_move"
    }
  };

  return getLegalMoves(rolledState).length > 0 ? rolledState : advanceTurn(rolledState);
}

export function applyMove(state: GameState, move: MoveInput): GameState {
  const validation = validateMove(state, move);

  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const legalMove = validation.move;
  const players = state.players.map((player) => {
    const pieces = player.pieces.map((piece) => {
      if (piece.ownerColor === legalMove.playerColor && piece.id === legalMove.pieceId) {
        return {
          ...piece,
          location: cloneLocation(legalMove.to)
        };
      }

      const captured = legalMove.captures.find(
        (capture) => capture.ownerColor === piece.ownerColor && capture.pieceId === piece.id
      );

      if (captured) {
        return {
          ...piece,
          location: { kind: "yard" as const }
        };
      }

      return {
        ...piece,
        location: cloneLocation(piece.location)
      };
    });

    return {
      ...player,
      pieces
    };
  });

  return resolveEndOfMove({
    ...state,
    players
  });
}
