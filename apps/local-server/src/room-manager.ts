import { randomInt } from "node:crypto";

import {
  MAX_PLAYERS,
  PLAYER_COLORS,
  applyMove,
  createInitialGameStateFromLobby,
  createInitialLobbyState,
  rollDice,
  type GameState,
  type LobbyState,
  type MoveInput
} from "@parchis-5p/game-engine";
import type { RoomPlayer, RoomState } from "@parchis-5p/shared-protocol";

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 6;

export class RoomManagerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RoomManagerError";
  }
}

export interface ManagedRoom {
  state: RoomState;
  gameState: GameState | null;
}

export interface DisconnectResult {
  roomCode: string;
  roomClosed: boolean;
  remainingRoom: ManagedRoom | null;
  disconnectedPlayerId: string;
}

function createRoomCode(): string {
  let code = "";

  for (let index = 0; index < ROOM_CODE_LENGTH; index += 1) {
    code += ROOM_CODE_ALPHABET[randomInt(0, ROOM_CODE_ALPHABET.length)];
  }

  return code;
}

function normalizeRoomCode(roomCode: string): string {
  return roomCode.trim().toUpperCase();
}

function buildLobbyState(players: RoomPlayer[]): LobbyState {
  const lobby = createInitialLobbyState();

  return {
    ...lobby,
    seats: lobby.seats.map((seat) => {
      const player = players.find((candidate) => candidate.seatIndex === seat.seatIndex);

      if (!player) {
        return seat;
      }

      return {
        ...seat,
        state: "occupied",
        name: player.name,
        isReady: player.isReady
      };
    })
  };
}

function cloneRoomPlayer(player: RoomPlayer): RoomPlayer {
  return { ...player };
}

function syncRoomState(roomCode: string, hostPlayerId: string, players: RoomPlayer[]): RoomState {
  const normalizedPlayers = players.map((player) => ({
    ...cloneRoomPlayer(player),
    isHost: player.playerId === hostPlayerId
  }));

  return {
    roomCode,
    hostPlayerId,
    lobby: buildLobbyState(normalizedPlayers),
    players: normalizedPlayers
  };
}

export class RoomManager {
  private readonly rooms = new Map<string, ManagedRoom>();

  createRoom(playerId: string, playerName: string): ManagedRoom {
    const roomCode = this.generateUniqueRoomCode();
    const color = PLAYER_COLORS[0];
    const hostPlayer: RoomPlayer = {
      playerId,
      name: playerName.trim(),
      color,
      seatIndex: 0,
      isConnected: true,
      isReady: false,
      isHost: true
    };
    const room: ManagedRoom = {
      state: syncRoomState(roomCode, playerId, [hostPlayer]),
      gameState: null
    };

    this.rooms.set(roomCode, room);

    return room;
  }

  joinRoom(roomCodeInput: string, playerId: string, playerName: string): ManagedRoom {
    const roomCode = normalizeRoomCode(roomCodeInput);
    const room = this.getRoomOrThrow(roomCode);

    if (room.gameState) {
      throw new RoomManagerError("Cannot join a room after the game has started.");
    }

    if (room.state.players.length >= MAX_PLAYERS) {
      throw new RoomManagerError("Room is already full.");
    }

    const openSeat = room.state.lobby.seats.find((seat) => seat.state === "open");

    if (!openSeat) {
      throw new RoomManagerError("Room has no open seats.");
    }

    const nextPlayer: RoomPlayer = {
      playerId,
      name: playerName.trim(),
      color: openSeat.color,
      seatIndex: openSeat.seatIndex,
      isConnected: true,
      isReady: false,
      isHost: false
    };

    room.state = syncRoomState(roomCode, room.state.hostPlayerId, [...room.state.players, nextPlayer]);

    return room;
  }

  setReady(roomCodeInput: string, playerId: string, isReady: boolean): ManagedRoom {
    const roomCode = normalizeRoomCode(roomCodeInput);
    const room = this.getRoomOrThrow(roomCode);

    if (room.gameState) {
      throw new RoomManagerError("Cannot change ready state after the game has started.");
    }

    const player = this.getRoomPlayerOrThrow(room, playerId);
    const updatedPlayers = room.state.players.map((candidate) =>
      candidate.playerId === player.playerId ? { ...candidate, isReady } : cloneRoomPlayer(candidate)
    );

    room.state = syncRoomState(roomCode, room.state.hostPlayerId, updatedPlayers);

    return room;
  }

  startGame(roomCodeInput: string, playerId: string): ManagedRoom {
    const roomCode = normalizeRoomCode(roomCodeInput);
    const room = this.getRoomOrThrow(roomCode);

    if (room.gameState) {
      throw new RoomManagerError("Game has already started.");
    }

    if (room.state.hostPlayerId !== playerId) {
      throw new RoomManagerError("Only the room host can start the game.");
    }

    if (room.state.players.length < 2) {
      throw new RoomManagerError("At least two players are required to start the game.");
    }

    if (room.state.players.some((player) => !player.isReady)) {
      throw new RoomManagerError("All players must be ready before starting the game.");
    }

    room.gameState = createInitialGameStateFromLobby(room.state.lobby);

    return room;
  }

  rollDice(roomCodeInput: string, playerId: string): ManagedRoom {
    const roomCode = normalizeRoomCode(roomCodeInput);
    const room = this.getRoomOrThrow(roomCode);
    const gameState = this.getGameStateOrThrow(room);
    const player = this.getRoomPlayerOrThrow(room, playerId);

    if (!player.isConnected) {
      throw new RoomManagerError("Disconnected players cannot act.");
    }

    if (player.color !== gameState.turn.activePlayerColor) {
      throw new RoomManagerError("Only the active player can roll the dice.");
    }

    room.gameState = rollDice(gameState);

    return room;
  }

  movePiece(roomCodeInput: string, playerId: string, move: MoveInput): ManagedRoom {
    const roomCode = normalizeRoomCode(roomCodeInput);
    const room = this.getRoomOrThrow(roomCode);
    const gameState = this.getGameStateOrThrow(room);
    const player = this.getRoomPlayerOrThrow(room, playerId);

    if (!player.isConnected) {
      throw new RoomManagerError("Disconnected players cannot act.");
    }

    if (player.color !== gameState.turn.activePlayerColor) {
      throw new RoomManagerError("Only the active player can move a piece.");
    }

    if (move.playerColor !== player.color) {
      throw new RoomManagerError("Players can only move their own pieces.");
    }

    try {
      room.gameState = applyMove(gameState, move);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Move could not be applied.";
      throw new RoomManagerError(message);
    }

    return room;
  }

  disconnectPlayer(roomCodeInput: string, playerId: string): DisconnectResult {
    const roomCode = normalizeRoomCode(roomCodeInput);
    const room = this.getRoomOrThrow(roomCode);
    const disconnectedPlayer = this.getRoomPlayerOrThrow(room, playerId);

    if (!room.gameState) {
      const remainingPlayers = room.state.players.filter((player) => player.playerId !== playerId);
      const nextRemainingPlayer = remainingPlayers[0];

      if (!nextRemainingPlayer) {
        this.rooms.delete(roomCode);
        return {
          roomCode,
          roomClosed: true,
          remainingRoom: null,
          disconnectedPlayerId: disconnectedPlayer.playerId
        };
      }

      const nextHostPlayerId =
        room.state.hostPlayerId === playerId ? nextRemainingPlayer.playerId : room.state.hostPlayerId;

      room.state = syncRoomState(roomCode, nextHostPlayerId, remainingPlayers);

      return {
        roomCode,
        roomClosed: false,
        remainingRoom: room,
        disconnectedPlayerId: disconnectedPlayer.playerId
      };
    }

    const updatedPlayers = room.state.players.map((player) =>
      player.playerId === playerId
        ? { ...player, isConnected: false, isReady: false }
        : cloneRoomPlayer(player)
    );
    const connectedPlayers = updatedPlayers.filter((player) => player.isConnected);
    const nextConnectedPlayer = connectedPlayers[0];

    if (!nextConnectedPlayer) {
      this.rooms.delete(roomCode);
      return {
        roomCode,
        roomClosed: true,
        remainingRoom: null,
        disconnectedPlayerId: disconnectedPlayer.playerId
      };
    }

    const nextHostPlayerId =
      room.state.hostPlayerId === playerId ? nextConnectedPlayer.playerId : room.state.hostPlayerId;

    room.state = syncRoomState(roomCode, nextHostPlayerId, updatedPlayers);

    return {
      roomCode,
      roomClosed: false,
      remainingRoom: room,
      disconnectedPlayerId: disconnectedPlayer.playerId
    };
  }

  private generateUniqueRoomCode(): string {
    let roomCode = createRoomCode();

    while (this.rooms.has(roomCode)) {
      roomCode = createRoomCode();
    }

    return roomCode;
  }

  private getRoomOrThrow(roomCode: string): ManagedRoom {
    const room = this.rooms.get(roomCode);

    if (!room) {
      throw new RoomManagerError(`Room ${roomCode} was not found.`);
    }

    return room;
  }

  private getRoomPlayerOrThrow(room: ManagedRoom, playerId: string): RoomPlayer {
    const player = room.state.players.find((candidate) => candidate.playerId === playerId);

    if (!player) {
      throw new RoomManagerError("Player is not part of this room.");
    }

    return player;
  }

  private getGameStateOrThrow(room: ManagedRoom): GameState {
    if (!room.gameState) {
      throw new RoomManagerError("Game has not started yet.");
    }

    return room.gameState;
  }
}
