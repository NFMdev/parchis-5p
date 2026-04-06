import type { GameState, PieceLocation, PlayerColor, TurnPhase } from "../src/index.js";

export function createPieceLocation(kind: "yard" | "home"): PieceLocation;
export function createPieceLocation(kind: "track", trackIndex: number): PieceLocation;
export function createPieceLocation(kind: "home-lane", laneIndex: number): PieceLocation;
export function createPieceLocation(
  kind: PieceLocation["kind"],
  index?: number
): PieceLocation {
  if (kind === "track") {
    return { kind, trackIndex: index ?? 0 };
  }

  if (kind === "home-lane") {
    return { kind, laneIndex: index ?? 0 };
  }

  return { kind };
}

export function createState(options: {
  activePlayerColor?: PlayerColor;
  dieValue?: number;
  turnPhase?: TurnPhase;
  turnNumber?: number;
  redLocations?: PieceLocation[];
  blueLocations?: PieceLocation[];
  yellowLocations?: PieceLocation[];
  greenLocations?: PieceLocation[];
  purpleLocations?: PieceLocation[];
} = {}): GameState {
  const colors: PlayerColor[] = ["red", "blue", "yellow", "green", "purple"];
  const locationMap = {
    red: options.redLocations ?? [
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ],
    blue: options.blueLocations ?? [
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ],
    yellow: options.yellowLocations ?? [
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ],
    green: options.greenLocations ?? [
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ],
    purple: options.purpleLocations ?? [
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard"),
      createPieceLocation("yard")
    ]
  };

  return {
    phase: "in_progress",
    maxPlayers: 5,
    piecesPerPlayer: 4,
    players: colors.map((color, seatIndex) => ({
      color,
      seatIndex,
      name: color,
      pieces: locationMap[color].map((location, pieceIndex) => ({
        id: `${color}-${pieceIndex}`,
        ownerColor: color,
        pieceIndex,
        location
      })),
      hasFinished: locationMap[color].every((location) => location.kind === "home")
    })),
    dice: {
      sides: 6,
      values: options.dieValue !== undefined ? [options.dieValue] : [],
      hasRolled: options.dieValue !== undefined
    },
    turn: {
      turnNumber: options.turnNumber ?? 1,
      activePlayerColor: options.activePlayerColor ?? "red",
      phase:
        options.turnPhase ?? (options.dieValue !== undefined ? "awaiting_move" : "awaiting_roll")
    },
    winner: null
  };
}
