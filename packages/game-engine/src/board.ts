import { PLAYER_COLORS } from "./constants.js";
import type {
  GameState,
  HomeAreaDefinition,
  PieceLocation,
  PieceState,
  PlayerBoardDefinition,
  PlayerColor
} from "./types.js";

export const MAIN_TRACK_LENGTH = 70;
export const TRACK_SEGMENT_LENGTH = 14;
export const GOAL_PATH_LENGTH = 7;

const GOAL_PATH_TEMPLATE = Object.freeze(
  Array.from({ length: GOAL_PATH_LENGTH }, (_, laneIndex) => laneIndex)
);

function createHomeArea(color: PlayerColor): HomeAreaDefinition {
  return {
    color,
    goalPathLength: GOAL_PATH_LENGTH
  };
}

function createBoardDefinition(color: PlayerColor, seatIndex: number): PlayerBoardDefinition {
  const startIndex = seatIndex * TRACK_SEGMENT_LENGTH;
  const goalEntryIndex = (startIndex + MAIN_TRACK_LENGTH - 1) % MAIN_TRACK_LENGTH;

  return {
    color,
    startIndex,
    goalEntryIndex,
    homeArea: createHomeArea(color),
    goalPath: [...GOAL_PATH_TEMPLATE]
  };
}

export const PLAYER_BOARD_DEFINITIONS: Record<PlayerColor, PlayerBoardDefinition> = {
  red: createBoardDefinition("red", 0),
  blue: createBoardDefinition("blue", 1),
  yellow: createBoardDefinition("yellow", 2),
  green: createBoardDefinition("green", 3),
  purple: createBoardDefinition("purple", 4)
};

export const SAFE_TRACK_INDICES = Object.freeze(
  PLAYER_COLORS.flatMap((color) => {
    const { startIndex } = PLAYER_BOARD_DEFINITIONS[color];
    return [startIndex, (startIndex + TRACK_SEGMENT_LENGTH / 2) % MAIN_TRACK_LENGTH];
  }).sort((left, right) => left - right)
);

function getBoardDefinition(color: PlayerColor): PlayerBoardDefinition {
  return PLAYER_BOARD_DEFINITIONS[color];
}

function getTrackDistance(fromIndex: number, toIndex: number): number {
  return (toIndex - fromIndex + MAIN_TRACK_LENGTH) % MAIN_TRACK_LENGTH;
}

function assertValidStepCount(steps: number): void {
  if (!Number.isInteger(steps) || steps < 0) {
    throw new Error("Step count must be a non-negative integer.");
  }
}

function assertTrackIndex(trackIndex: number): void {
  if (!Number.isInteger(trackIndex) || trackIndex < 0 || trackIndex >= MAIN_TRACK_LENGTH) {
    throw new Error(`Track index must be an integer between 0 and ${MAIN_TRACK_LENGTH - 1}.`);
  }
}

function assertPieceBelongsToState(piece: PieceState, state: GameState): void {
  const owner = state.players.find((player) => player.color === piece.ownerColor);

  if (!owner) {
    throw new Error(`Player ${piece.ownerColor} is not present in the current game state.`);
  }

  const matchingPiece = owner.pieces.find((candidate) => candidate.id === piece.id);

  if (!matchingPiece) {
    throw new Error(`Piece ${piece.id} is not present in the current game state.`);
  }
}

function getStepsUntilGoalPathEntry(trackIndex: number, color: PlayerColor): number {
  const goalEntryIndex = getPlayerGoalEntryIndex(color);
  return getTrackDistance(trackIndex, goalEntryIndex) + 1;
}

function getRemainingStepsToHome(laneIndex: number): number {
  return GOAL_PATH_LENGTH - laneIndex;
}

export function isSafeCell(trackIndex: number): boolean {
  if (!Number.isInteger(trackIndex) || trackIndex < 0 || trackIndex >= MAIN_TRACK_LENGTH) {
    return false;
  }

  return SAFE_TRACK_INDICES.includes(trackIndex);
}

export function getPlayerStartIndex(color: PlayerColor): number {
  return getBoardDefinition(color).startIndex;
}

export function getPlayerGoalEntryIndex(color: PlayerColor): number {
  return getBoardDefinition(color).goalEntryIndex;
}

export function isExactGoalEntryRequired(piece: PieceState, steps: number, state: GameState): boolean {
  assertValidStepCount(steps);
  assertPieceBelongsToState(piece, state);

  if (piece.location.kind === "track") {
    return steps > getStepsUntilGoalPathEntry(piece.location.trackIndex, piece.ownerColor) + GOAL_PATH_LENGTH;
  }

  if (piece.location.kind === "home-lane") {
    return steps > getRemainingStepsToHome(piece.location.laneIndex);
  }

  return false;
}

export function getNextLocationForSteps(
  piece: PieceState,
  steps: number,
  state: GameState
): PieceLocation | null {
  assertValidStepCount(steps);
  assertPieceBelongsToState(piece, state);

  if (steps === 0) {
    return piece.location;
  }

  if (piece.location.kind === "yard" || piece.location.kind === "home") {
    return null;
  }

  if (piece.location.kind === "track") {
    assertTrackIndex(piece.location.trackIndex);

    const stepsUntilGoalPathEntry = getStepsUntilGoalPathEntry(
      piece.location.trackIndex,
      piece.ownerColor
    );

    if (steps < stepsUntilGoalPathEntry) {
      return {
        kind: "track",
        trackIndex: (piece.location.trackIndex + steps) % MAIN_TRACK_LENGTH
      };
    }

    if (steps === stepsUntilGoalPathEntry) {
      return {
        kind: "home-lane",
        laneIndex: 0
      };
    }

    const laneSteps = steps - stepsUntilGoalPathEntry;

    if (laneSteps < GOAL_PATH_LENGTH) {
      return {
        kind: "home-lane",
        laneIndex: laneSteps
      };
    }

    if (laneSteps === GOAL_PATH_LENGTH) {
      return { kind: "home" };
    }

    return null;
  }

  if (piece.location.laneIndex < 0 || piece.location.laneIndex >= GOAL_PATH_LENGTH) {
    throw new Error(`Lane index must be between 0 and ${GOAL_PATH_LENGTH - 1}.`);
  }

  const remainingStepsToHome = getRemainingStepsToHome(piece.location.laneIndex);

  if (steps < remainingStepsToHome) {
    return {
      kind: "home-lane",
      laneIndex: piece.location.laneIndex + steps
    };
  }

  if (steps === remainingStepsToHome) {
    return { kind: "home" };
  }

  return null;
}
