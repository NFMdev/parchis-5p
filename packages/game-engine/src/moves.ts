import { DICE_SIDES } from "./constants.js";
import {
  GOAL_PATH_LENGTH,
  MAIN_TRACK_LENGTH,
  getNextLocationForSteps,
  getPlayerGoalEntryIndex,
  getPlayerStartIndex,
  isSafeCell
} from "./board.js";
import type {
  CapturedPiece,
  GameState,
  LegalMove,
  MoveInput,
  PieceLocation,
  PieceState,
  PlayerColor,
  PlayerState,
  ValidationFailure,
  ValidationResult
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

function createValidationFailure(
  errorCode: ValidationFailure["errorCode"],
  message: string
): ValidationFailure {
  return {
    valid: false,
    errorCode,
    message
  };
}

function getPlayerByColor(state: GameState, color: PlayerColor): PlayerState | undefined {
  return state.players.find((player) => player.color === color);
}

function getPieceById(player: PlayerState, pieceId: string): PieceState | undefined {
  return player.pieces.find((piece) => piece.id === pieceId);
}

function getTrackOccupants(state: GameState, trackIndex: number): PieceState[] {
  return state.players.flatMap((player) =>
    player.pieces.filter(
      (piece) => piece.location.kind === "track" && piece.location.trackIndex === trackIndex
    )
  );
}

function getHomeLaneOccupants(state: GameState, color: PlayerColor, laneIndex: number): PieceState[] {
  const player = getPlayerByColor(state, color);

  if (!player) {
    return [];
  }

  return player.pieces.filter(
    (piece) => piece.location.kind === "home-lane" && piece.location.laneIndex === laneIndex
  );
}

function isBlockedTrackCell(state: GameState, trackIndex: number): boolean {
  return getTrackOccupants(state, trackIndex).length >= 2;
}

function getCurrentRollSteps(state: GameState): number | null {
  if (!state.dice.hasRolled) {
    return null;
  }

  const [steps] = state.dice.values;

  if (!Number.isInteger(steps) || steps === undefined || steps < 1 || steps > DICE_SIDES) {
    return null;
  }

  return steps;
}

function advanceOneStep(location: PieceLocation, color: PlayerColor): PieceLocation | null {
  if (location.kind === "yard" || location.kind === "home") {
    return null;
  }

  if (location.kind === "track") {
    return location.trackIndex === getPlayerGoalEntryIndex(color)
      ? { kind: "home-lane", laneIndex: 0 }
      : {
          kind: "track",
          trackIndex: (location.trackIndex + 1) % MAIN_TRACK_LENGTH
        };
  }

  return location.laneIndex === GOAL_PATH_LENGTH - 1
    ? { kind: "home" }
    : { kind: "home-lane", laneIndex: location.laneIndex + 1 };
}

function getPathLocations(piece: PieceState, steps: number): PieceLocation[] | null {
  if (piece.location.kind === "yard" || piece.location.kind === "home") {
    return null;
  }

  const path: PieceLocation[] = [];
  let currentLocation: PieceLocation = cloneLocation(piece.location);

  for (let step = 0; step < steps; step += 1) {
    const nextLocation = advanceOneStep(currentLocation, piece.ownerColor);

    if (!nextLocation) {
      return null;
    }

    path.push(nextLocation);
    currentLocation = nextLocation;
  }

  return path;
}

function getPathIsClear(piece: PieceState, steps: number, state: GameState): boolean {
  const path = getPathLocations(piece, steps);

  if (!path || path.length === 0) {
    return false;
  }

  const intermediateLocations = path.slice(0, -1);

  for (const location of intermediateLocations) {
    if (location.kind === "track" && isBlockedTrackCell(state, location.trackIndex)) {
      return false;
    }

    if (
      location.kind === "home-lane" &&
      getHomeLaneOccupants(state, piece.ownerColor, location.laneIndex).length > 0
    ) {
      return false;
    }
  }

  return true;
}

function resolveTrackDestinationMove(
  piece: PieceState,
  state: GameState,
  steps: number,
  destination: Extract<PieceLocation, { kind: "track" }>
): LegalMove | null {
  const occupants = getTrackOccupants(state, destination.trackIndex);
  const sameColorOccupants = occupants.filter((occupant) => occupant.ownerColor === piece.ownerColor);
  const opponentOccupants = occupants.filter((occupant) => occupant.ownerColor !== piece.ownerColor);

  if (occupants.length >= 2) {
    return null;
  }

  if (sameColorOccupants.length > 1 || opponentOccupants.length > 1) {
    return null;
  }

  if (sameColorOccupants.length === 1 && opponentOccupants.length > 0) {
    return null;
  }

  if (isSafeCell(destination.trackIndex) && opponentOccupants.length > 0) {
    return null;
  }

  const captures: CapturedPiece[] =
    opponentOccupants.length === 1 && opponentOccupants[0]
      ? [
          {
            pieceId: opponentOccupants[0].id,
            ownerColor: opponentOccupants[0].ownerColor,
            trackIndex: destination.trackIndex
          }
        ]
      : [];

  return {
    playerColor: piece.ownerColor,
    pieceId: piece.id,
    steps,
    from: cloneLocation(piece.location),
    to: cloneLocation(destination),
    captures,
    grantsExtraTurn: steps === 6
  };
}

function resolveHomeLaneDestinationMove(
  piece: PieceState,
  state: GameState,
  steps: number,
  destination: Extract<PieceLocation, { kind: "home-lane" }>
): LegalMove | null {
  if (getHomeLaneOccupants(state, piece.ownerColor, destination.laneIndex).length > 0) {
    return null;
  }

  return {
    playerColor: piece.ownerColor,
    pieceId: piece.id,
    steps,
    from: cloneLocation(piece.location),
    to: cloneLocation(destination),
    captures: [],
    grantsExtraTurn: steps === 6
  };
}

function resolveHomeDestinationMove(piece: PieceState, steps: number): LegalMove {
  return {
    playerColor: piece.ownerColor,
    pieceId: piece.id,
    steps,
    from: cloneLocation(piece.location),
    to: { kind: "home" },
    captures: [],
    grantsExtraTurn: steps === 6
  };
}

function resolveYardExitMove(piece: PieceState, state: GameState, steps: number): LegalMove | null {
  if (piece.location.kind !== "yard" || steps !== 5) {
    return null;
  }

  return resolveTrackDestinationMove(piece, state, steps, {
    kind: "track",
    trackIndex: getPlayerStartIndex(piece.ownerColor)
  });
}

function resolvePieceMove(piece: PieceState, state: GameState, steps: number): LegalMove | null {
  if (piece.location.kind === "yard") {
    return resolveYardExitMove(piece, state, steps);
  }

  if (piece.location.kind === "home") {
    return null;
  }

  if (!getPathIsClear(piece, steps, state)) {
    return null;
  }

  const destination = getNextLocationForSteps(piece, steps, state);

  if (!destination) {
    return null;
  }

  if (destination.kind === "track") {
    return resolveTrackDestinationMove(piece, state, steps, destination);
  }

  if (destination.kind === "home-lane") {
    return resolveHomeLaneDestinationMove(piece, state, steps, destination);
  }

  return resolveHomeDestinationMove(piece, steps);
}

function getMoveContext(state: GameState): { activePlayer: PlayerState; steps: number } | ValidationFailure {
  if (state.phase !== "in_progress") {
    return createValidationFailure("game_not_in_progress", "Game is not in progress.");
  }

  if (state.turn.phase !== "awaiting_move") {
    return createValidationFailure("not_waiting_for_move", "Game is not waiting for a move.");
  }

  const steps = getCurrentRollSteps(state);

  if (!steps) {
    return createValidationFailure("roll_not_available", "A valid die roll is required.");
  }

  const activePlayer = getPlayerByColor(state, state.turn.activePlayerColor);

  if (!activePlayer) {
    return createValidationFailure(
      "active_player_not_found",
      `Active player ${state.turn.activePlayerColor} was not found.`
    );
  }

  return { activePlayer, steps };
}

export function getLegalMoves(state: GameState): LegalMove[] {
  const context = getMoveContext(state);

  if ("valid" in context) {
    return [];
  }

  return context.activePlayer.pieces.flatMap((piece) => {
    const move = resolvePieceMove(piece, state, context.steps);
    return move ? [move] : [];
  });
}

export function validateMove(state: GameState, move: MoveInput): ValidationResult {
  const context = getMoveContext(state);

  if ("valid" in context) {
    return context;
  }

  if (move.playerColor !== context.activePlayer.color) {
    return createValidationFailure("wrong_player", "Move does not belong to the active player.");
  }

  const piece = getPieceById(context.activePlayer, move.pieceId);

  if (!piece) {
    return createValidationFailure("piece_not_found", `Piece ${move.pieceId} was not found.`);
  }

  const legalMove = resolvePieceMove(piece, state, context.steps);

  if (!legalMove) {
    return createValidationFailure("move_not_legal", "Requested move is not legal for the current state.");
  }

  return {
    valid: true,
    move: legalMove
  };
}
