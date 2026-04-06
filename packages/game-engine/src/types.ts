import { DICE_SIDES, MAX_PLAYERS, PIECES_PER_PLAYER, PLAYER_COLORS } from "./constants.js";

export type PlayerColor = (typeof PLAYER_COLORS)[number];

export type LobbySeatState = "open" | "occupied";
export type TurnPhase = "awaiting_roll" | "awaiting_move";
export type GamePhase = "waiting_for_players" | "in_progress" | "finished";

export interface LobbyPlayerState {
  seatIndex: number;
  color: PlayerColor;
  state: LobbySeatState;
  name: string | null;
  isReady: boolean;
}

export interface LobbyState {
  phase: "waiting_for_players";
  maxPlayers: typeof MAX_PLAYERS;
  seats: LobbyPlayerState[];
}

export interface HomeAreaDefinition {
  color: PlayerColor;
  goalPathLength: number;
}

export interface PlayerBoardDefinition {
  color: PlayerColor;
  startIndex: number;
  goalEntryIndex: number;
  homeArea: HomeAreaDefinition;
  goalPath: number[];
}

export interface PieceLocationYard {
  kind: "yard";
}

export interface PieceLocationTrack {
  kind: "track";
  trackIndex: number;
}

export interface PieceLocationHomeLane {
  kind: "home-lane";
  laneIndex: number;
}

export interface PieceLocationHome {
  kind: "home";
}

export type PieceLocation =
  | PieceLocationYard
  | PieceLocationTrack
  | PieceLocationHomeLane
  | PieceLocationHome;

export interface PieceState {
  id: string;
  ownerColor: PlayerColor;
  pieceIndex: number;
  location: PieceLocation;
}

export interface CapturedPiece {
  pieceId: string;
  ownerColor: PlayerColor;
  trackIndex: number;
}

export interface MoveInput {
  playerColor: PlayerColor;
  pieceId: string;
}

export interface LegalMove extends MoveInput {
  steps: number;
  from: PieceLocation;
  to: PieceLocation;
  captures: CapturedPiece[];
  grantsExtraTurn: boolean;
}

export type ValidationErrorCode =
  | "game_not_in_progress"
  | "not_waiting_for_move"
  | "roll_not_available"
  | "active_player_not_found"
  | "wrong_player"
  | "piece_not_found"
  | "move_not_legal";

export interface ValidationSuccess {
  valid: true;
  move: LegalMove;
}

export interface ValidationFailure {
  valid: false;
  errorCode: ValidationErrorCode;
  message: string;
}

export type ValidationResult = ValidationSuccess | ValidationFailure;

export interface PlayerState {
  color: PlayerColor;
  seatIndex: number;
  name: string;
  pieces: PieceState[];
  hasFinished: boolean;
}

export interface DiceState {
  sides: typeof DICE_SIDES;
  values: number[];
  hasRolled: boolean;
}

export interface TurnState {
  turnNumber: number;
  activePlayerColor: PlayerColor;
  phase: TurnPhase;
}

export interface GameState {
  phase: "in_progress" | "finished";
  maxPlayers: typeof MAX_PLAYERS;
  piecesPerPlayer: typeof PIECES_PER_PLAYER;
  players: PlayerState[];
  dice: DiceState;
  turn: TurnState;
  winner: PlayerColor | null;
}
