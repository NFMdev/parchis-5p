import type {
  GameState,
  LobbyState,
  MoveInput,
  PlayerColor
} from "@parchis-5p/game-engine";

export type ClientMessageType =
  | "CREATE_ROOM"
  | "JOIN_ROOM"
  | "SET_READY"
  | "START_GAME"
  | "ROLL_DICE"
  | "MOVE_PIECE";

export type ServerMessageType =
  | "ROOM_CREATED"
  | "ROOM_UPDATED"
  | "GAME_STARTED"
  | "GAME_STATE_UPDATED"
  | "ACTION_REJECTED"
  | "PLAYER_DISCONNECTED"
  | "GAME_FINISHED";

export interface RoomPlayer {
  playerId: string;
  name: string;
  color: PlayerColor;
  seatIndex: number;
  isConnected: boolean;
  isReady: boolean;
  isHost: boolean;
}

export interface RoomState {
  roomCode: string;
  hostPlayerId: string;
  lobby: LobbyState;
  players: RoomPlayer[];
}

export interface CreateRoomMessage {
  type: "CREATE_ROOM";
  playerName: string;
}

export interface JoinRoomMessage {
  type: "JOIN_ROOM";
  roomCode: string;
  playerName: string;
}

export interface SetReadyMessage {
  type: "SET_READY";
  isReady: boolean;
}

export interface StartGameMessage {
  type: "START_GAME";
}

export interface RollDiceMessage {
  type: "ROLL_DICE";
}

export interface MovePieceMessage {
  type: "MOVE_PIECE";
  move: MoveInput;
}

export type ClientMessage =
  | CreateRoomMessage
  | JoinRoomMessage
  | SetReadyMessage
  | StartGameMessage
  | RollDiceMessage
  | MovePieceMessage;

export interface RoomCreatedMessage {
  type: "ROOM_CREATED";
  room: RoomState;
  yourPlayerId: string;
}

export interface RoomUpdatedMessage {
  type: "ROOM_UPDATED";
  room: RoomState;
  yourPlayerId: string;
}

export interface GameStartedMessage {
  type: "GAME_STARTED";
  roomCode: string;
  gameState: GameState;
}

export interface GameStateUpdatedMessage {
  type: "GAME_STATE_UPDATED";
  roomCode: string;
  gameState: GameState;
}

export interface ActionRejectedMessage {
  type: "ACTION_REJECTED";
  reason: string;
  rejectedMessageType: ClientMessageType;
}

export interface PlayerDisconnectedMessage {
  type: "PLAYER_DISCONNECTED";
  roomCode: string;
  playerId: string;
}

export interface GameFinishedMessage {
  type: "GAME_FINISHED";
  roomCode: string;
  gameState: GameState;
  winner: PlayerColor;
}

export type ServerMessage =
  | RoomCreatedMessage
  | RoomUpdatedMessage
  | GameStartedMessage
  | GameStateUpdatedMessage
  | ActionRejectedMessage
  | PlayerDisconnectedMessage
  | GameFinishedMessage;

export type ProtocolMessage = ClientMessage | ServerMessage;

const CLIENT_MESSAGE_TYPES: Record<ClientMessageType, true> = {
  CREATE_ROOM: true,
  JOIN_ROOM: true,
  SET_READY: true,
  START_GAME: true,
  ROLL_DICE: true,
  MOVE_PIECE: true
};

const SERVER_MESSAGE_TYPES: Record<ServerMessageType, true> = {
  ROOM_CREATED: true,
  ROOM_UPDATED: true,
  GAME_STARTED: true,
  GAME_STATE_UPDATED: true,
  ACTION_REJECTED: true,
  PLAYER_DISCONNECTED: true,
  GAME_FINISHED: true
};

export function isClientMessageType(value: string): value is ClientMessageType {
  return value in CLIENT_MESSAGE_TYPES;
}

export function isServerMessageType(value: string): value is ServerMessageType {
  return value in SERVER_MESSAGE_TYPES;
}

function hasMessageType(value: unknown): value is { type: string } {
  return typeof value === "object" && value !== null && "type" in value && typeof value.type === "string";
}

export function isClientMessage(message: unknown): message is ClientMessage {
  return hasMessageType(message) && isClientMessageType(message.type);
}

export function isServerMessage(message: unknown): message is ServerMessage {
  return hasMessageType(message) && isServerMessageType(message.type);
}
