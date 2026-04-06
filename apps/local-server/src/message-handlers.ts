import {
  isClientMessageType,
  type ActionRejectedMessage,
  type ClientMessageType,
  type GameFinishedMessage,
  type GameStartedMessage,
  type GameStateUpdatedMessage,
  type ProtocolMessage,
  type RoomCreatedMessage,
  type RoomState,
  type RoomUpdatedMessage
} from "@parchis-5p/shared-protocol";
import type { MoveInput } from "@parchis-5p/game-engine";
import WebSocket, { type RawData } from "ws";

import type { Logger } from "./logger.js";
import { RoomManager, RoomManagerError, type ManagedRoom } from "./room-manager.js";
import type { ClientSession } from "./session-registry.js";
import { SessionRegistry } from "./session-registry.js";

interface MessageHandlersOptions {
  logger: Logger;
  roomManager: RoomManager;
  sessionRegistry: SessionRegistry;
}

function summarizeRoom(room: RoomState): Record<string, unknown> {
  return {
    roomCode: room.roomCode,
    playerCount: room.players.length,
    connectedPlayers: room.players.filter((player) => player.isConnected).length,
    readyPlayers: room.players.filter((player) => player.isReady).length,
    hostPlayerId: room.hostPlayerId
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function toText(data: RawData): string {
  if (typeof data === "string") {
    return data;
  }

  if (Array.isArray(data)) {
    return Buffer.concat(data).toString("utf8");
  }

  if (Buffer.isBuffer(data)) {
    return data.toString("utf8");
  }

  return Buffer.from(data).toString("utf8");
}

function normalizeRoomCode(roomCode: string): string {
  return roomCode.trim().toUpperCase();
}

function parseClientMessage(raw: unknown): { type: ClientMessageType; message: Record<string, unknown> } | null {
  if (!isRecord(raw)) {
    return null;
  }

  const { type } = raw;

  if (typeof type !== "string" || !isClientMessageType(type)) {
    return null;
  }

  return { type, message: raw };
}

function parseMoveInput(value: unknown): MoveInput | null {
  if (!isRecord(value)) {
    return null;
  }

  if (typeof value['playerColor'] !== "string" || typeof value['pieceId'] !== "string") {
    return null;
  }

  return {
    playerColor: value['playerColor'],
    pieceId: value['pieceId']
  } as MoveInput;
}

export class MessageHandlers {
  private readonly logger: Logger;
  private readonly roomManager: RoomManager;
  private readonly sessionRegistry: SessionRegistry;

  constructor(options: MessageHandlersOptions) {
    this.logger = options.logger;
    this.roomManager = options.roomManager;
    this.sessionRegistry = options.sessionRegistry;
  }

  handleIncomingMessage(session: ClientSession, rawData: RawData): void {
    let parsed: unknown;

    try {
      parsed = JSON.parse(toText(rawData));
    } catch {
      this.logger.warn("Rejected invalid JSON payload.", { sessionId: session.id });
      return;
    }

    const payload = parseClientMessage(parsed);

    if (!payload) {
      this.logger.warn("Rejected unknown client message.", { sessionId: session.id });
      return;
    }

    this.logger.info("Received client message.", {
      sessionId: session.id,
      roomCode: session.roomCode,
      playerId: session.playerId,
      type: payload.type
    });

    try {
      switch (payload.type) {
        case "CREATE_ROOM":
          this.handleCreateRoom(session, payload.message);
          return;
        case "JOIN_ROOM":
          this.handleJoinRoom(session, payload.message);
          return;
        case "SET_READY":
          this.handleSetReady(session, payload.message, payload.type);
          return;
        case "START_GAME":
          this.handleStartGame(session, payload.type);
          return;
        case "ROLL_DICE":
          this.handleRollDice(session, payload.type);
          return;
        case "MOVE_PIECE":
          this.handleMovePiece(session, payload.message, payload.type);
          return;
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Unhandled server error.";
      this.logger.warn("Rejected client message.", {
        sessionId: session.id,
        roomCode: session.roomCode,
        playerId: session.playerId,
        type: payload.type,
        reason
      });
      this.sendRejected(session, payload.type, reason);
    }
  }

  handleDisconnect(session: ClientSession): void {
    if (!session.roomCode || !session.playerId) {
      return;
    }

    try {
      const result = this.roomManager.disconnectPlayer(session.roomCode, session.playerId);

      this.logger.info("Player disconnected.", {
        roomCode: result.roomCode,
        playerId: result.disconnectedPlayerId,
        roomClosed: result.roomClosed
      });

      if (!result.remainingRoom) {
        return;
      }

      this.broadcast(result.roomCode, {
        type: "PLAYER_DISCONNECTED",
        roomCode: result.roomCode,
        playerId: result.disconnectedPlayerId
      });
      this.broadcastRoomUpdated(result.remainingRoom.state);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Unknown disconnect error.";
      this.logger.warn("Disconnect cleanup failed.", {
        sessionId: session.id,
        roomCode: session.roomCode,
        reason
      });
    }
  }

  private handleCreateRoom(session: ClientSession, message: Record<string, unknown>): void {
    if (session.roomCode || session.playerId) {
      throw new RoomManagerError("Session is already attached to a room.");
    }

    if (typeof message["playerName"] !== "string" || message["playerName"].trim() === "") {
      throw new RoomManagerError("CREATE_ROOM requires a non-empty playerName.");
    }

    const room = this.roomManager.createRoom(session.id, message["playerName"]);

    this.sessionRegistry.assignPlayer(
      session.id,
      room.state.roomCode,
      session.id,
      message["playerName"].trim()
    );

    const response: RoomCreatedMessage = {
      type: "ROOM_CREATED",
      room: room.state,
      yourPlayerId: session.id
    };

    this.send(session, response);
    this.logger.info("Room created.", {
      roomCode: room.state.roomCode,
      playerId: session.id,
      ...summarizeRoom(room.state)
    });
  }

  private handleJoinRoom(session: ClientSession, message: Record<string, unknown>): void {
    if (session.roomCode || session.playerId) {
      throw new RoomManagerError("Session is already attached to a room.");
    }

    if (typeof message["playerName"] !== "string" || message["playerName"].trim() === "") {
      throw new RoomManagerError("JOIN_ROOM requires a non-empty playerName.");
    }

    if (typeof message["roomCode"] !== "string" || message["roomCode"].trim() === "") {
      throw new RoomManagerError("JOIN_ROOM requires a roomCode.");
    }

    const room = this.roomManager.joinRoom(message["roomCode"], session.id, message["playerName"]);

    this.sessionRegistry.assignPlayer(
      session.id,
      room.state.roomCode,
      session.id,
      message["playerName"].trim()
    );

    this.broadcastRoomUpdated(room.state);
    this.logger.info("Player joined room.", {
      roomCode: room.state.roomCode,
      playerId: session.id,
      ...summarizeRoom(room.state)
    });
  }

  private handleSetReady(
    session: ClientSession,
    message: Record<string, unknown>,
    rejectedMessageType: ClientMessageType
  ): void {
    if (!session.roomCode || !session.playerId) {
      throw new RoomManagerError("Session is not attached to a room.");
    }

    if (typeof message["isReady"] !== "boolean") {
      throw new RoomManagerError("SET_READY requires an isReady boolean.");
    }

    const room = this.roomManager.setReady(session.roomCode, session.playerId, message["isReady"]);

    this.broadcastRoomUpdated(room.state);
    this.logger.info("Player ready state updated.", {
      roomCode: room.state.roomCode,
      playerId: session.playerId,
      isReady: message["isReady"],
      rejectedMessageType,
      ...summarizeRoom(room.state)
    });
  }

  private handleStartGame(session: ClientSession, rejectedMessageType: ClientMessageType): void {
    if (!session.roomCode || !session.playerId) {
      throw new RoomManagerError("Session is not attached to a room.");
    }

    const room = this.roomManager.startGame(session.roomCode, session.playerId);

    if (!room.gameState) {
      throw new RoomManagerError("Game state was not created.");
    }

    const response: GameStartedMessage = {
      type: "GAME_STARTED",
      roomCode: room.state.roomCode,
      gameState: room.gameState
    };

    this.broadcast(room.state.roomCode, response);
    this.logger.info("Game started.", {
      roomCode: room.state.roomCode,
      rejectedMessageType,
      activePlayerColor: room.gameState.turn.activePlayerColor,
      ...summarizeRoom(room.state)
    });
  }

  private handleRollDice(session: ClientSession, rejectedMessageType: ClientMessageType): void {
    if (!session.roomCode || !session.playerId) {
      throw new RoomManagerError("Session is not attached to a room.");
    }

    const room = this.roomManager.rollDice(session.roomCode, session.playerId);

    this.broadcastGameState(room);
    this.logger.info("Dice rolled.", {
      roomCode: room.state.roomCode,
      playerId: session.playerId,
      rejectedMessageType,
      turnPhase: room.gameState?.turn.phase ?? null,
      diceValue: room.gameState?.dice.values[0] ?? null
    });
  }

  private handleMovePiece(
    session: ClientSession,
    message: Record<string, unknown>,
    rejectedMessageType: ClientMessageType
  ): void {
    if (!session.roomCode || !session.playerId) {
      throw new RoomManagerError("Session is not attached to a room.");
    }

    const move = parseMoveInput(message["move"]);

    if (!move) {
      throw new RoomManagerError("MOVE_PIECE requires a valid move payload.");
    }

    const room = this.roomManager.movePiece(session.roomCode, session.playerId, move);

    this.broadcastGameState(room);
    this.logger.info("Piece moved.", {
      roomCode: room.state.roomCode,
      playerId: session.playerId,
      rejectedMessageType,
      activePlayerColor: room.gameState?.turn.activePlayerColor ?? null,
      gamePhase: room.gameState?.phase ?? null
    });
  }

  private broadcastRoomUpdated(room: RoomState): void {
    const sessions = this.sessionRegistry.getSessionsInRoom(normalizeRoomCode(room.roomCode));

    this.logger.info("Broadcasting room update.", {
      recipients: sessions.length,
      ...summarizeRoom(room)
    });

    for (const session of sessions) {
      if (!session.playerId) {
        continue;
      }

      const response: RoomUpdatedMessage = {
        type: "ROOM_UPDATED",
        room,
        yourPlayerId: session.playerId
      };

      this.send(session, response);
    }
  }

  private broadcastGameState(room: ManagedRoom): void {
    if (!room.gameState) {
      return;
    }

    const recipients = this.sessionRegistry.getSessionsInRoom(normalizeRoomCode(room.state.roomCode)).length;

    const updateMessage: GameStateUpdatedMessage = {
      type: "GAME_STATE_UPDATED",
      roomCode: room.state.roomCode,
      gameState: room.gameState
    };

    this.broadcast(room.state.roomCode, updateMessage);
    this.logger.info("Broadcasting game state update.", {
      roomCode: room.state.roomCode,
      recipients,
      gamePhase: room.gameState.phase,
      activePlayerColor: room.gameState.turn.activePlayerColor
    });

    if (room.gameState.phase === "finished" && room.gameState.winner) {
      const finishedMessage: GameFinishedMessage = {
        type: "GAME_FINISHED",
        roomCode: room.state.roomCode,
        gameState: room.gameState,
        winner: room.gameState.winner
      };

      this.broadcast(room.state.roomCode, finishedMessage);
      this.logger.info("Broadcasting game finished.", {
        roomCode: room.state.roomCode,
        recipients,
        winner: room.gameState.winner
      });
    }
  }

  private broadcast(roomCode: string, message: ProtocolMessage): void {
    for (const session of this.sessionRegistry.getSessionsInRoom(normalizeRoomCode(roomCode))) {
      this.send(session, message);
    }
  }

  private sendRejected(
    session: ClientSession,
    rejectedMessageType: ClientMessageType,
    reason: string
  ): void {
    const response: ActionRejectedMessage = {
      type: "ACTION_REJECTED",
      reason,
      rejectedMessageType
    };

    this.logger.warn("Sending ACTION_REJECTED.", {
      sessionId: session.id,
      roomCode: session.roomCode,
      playerId: session.playerId,
      rejectedMessageType,
      reason
    });
    this.send(session, response);
  }

  private send(session: ClientSession, message: ProtocolMessage): void {
    if (session.socket.readyState !== WebSocket.OPEN) {
      return;
    }

    session.socket.send(JSON.stringify(message));
  }
}
