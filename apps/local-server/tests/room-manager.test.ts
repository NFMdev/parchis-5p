import assert from "node:assert/strict";
import test from "node:test";

import { RoomManager, RoomManagerError } from "../src/room-manager.js";

function createStartedRoom(manager: RoomManager) {
  const created = manager.createRoom("host-1", "Host");
  const roomCode = created.state.roomCode;

  manager.joinRoom(roomCode, "player-2", "Player Two");
  manager.setReady(roomCode, "host-1", true);
  manager.setReady(roomCode, "player-2", true);

  return manager.startGame(roomCode, "host-1");
}

test("room lifecycle supports create, join, ready, and start", () => {
  const manager = new RoomManager();
  const created = manager.createRoom("host-1", "Host");

  assert.equal(created.state.players.length, 1);
  assert.equal(created.state.hostPlayerId, "host-1");
  assert.equal(created.gameState, null);

  const joined = manager.joinRoom(created.state.roomCode, "player-2", "Player Two");

  assert.equal(joined.state.players.length, 2);
  assert.equal(joined.state.players[1]?.seatIndex, 1);

  manager.setReady(created.state.roomCode, "host-1", true);
  const readyState = manager.setReady(created.state.roomCode, "player-2", true);

  assert.equal(readyState.state.players.every((player) => player.isReady), true);

  const started = manager.startGame(created.state.roomCode, "host-1");

  assert.notEqual(started.gameState, null);
  assert.equal(started.gameState?.phase, "in_progress");
  assert.equal(started.gameState?.players.length, 2);
});

test("startGame rejects non-hosts and unready rooms", () => {
  const manager = new RoomManager();
  const created = manager.createRoom("host-1", "Host");

  manager.joinRoom(created.state.roomCode, "player-2", "Player Two");

  assert.throws(
    () => manager.startGame(created.state.roomCode, "player-2"),
    (error: unknown) =>
      error instanceof RoomManagerError && error.message === "Only the room host can start the game."
  );

  assert.throws(
    () => manager.startGame(created.state.roomCode, "host-1"),
    (error: unknown) =>
      error instanceof RoomManagerError &&
      error.message === "All players must be ready before starting the game."
  );
});

test("joinRoom rejects full rooms and started rooms", () => {
  const manager = new RoomManager();
  const created = manager.createRoom("host-1", "Host");

  manager.joinRoom(created.state.roomCode, "player-2", "P2");
  manager.joinRoom(created.state.roomCode, "player-3", "P3");
  manager.joinRoom(created.state.roomCode, "player-4", "P4");
  manager.joinRoom(created.state.roomCode, "player-5", "P5");

  assert.throws(
    () => manager.joinRoom(created.state.roomCode, "player-6", "P6"),
    (error: unknown) =>
      error instanceof RoomManagerError && error.message === "Room is already full."
  );

  const startedManager = new RoomManager();
  const startedRoom = createStartedRoom(startedManager);

  assert.throws(
    () => startedManager.joinRoom(startedRoom.state.roomCode, "player-3", "Late Joiner"),
    (error: unknown) =>
      error instanceof RoomManagerError &&
      error.message === "Cannot join a room after the game has started."
  );
});

test("rollDice rejects non-active players", () => {
  const manager = new RoomManager();
  const started = createStartedRoom(manager);

  assert.equal(started.gameState?.turn.activePlayerColor, "red");

  assert.throws(
    () => manager.rollDice(started.state.roomCode, "player-2"),
    (error: unknown) =>
      error instanceof RoomManagerError &&
      error.message === "Only the active player can roll the dice."
  );
});

test("movePiece rejects cross-player moves", () => {
  const manager = new RoomManager();
  const started = createStartedRoom(manager);
  const roomCode = started.state.roomCode;

  assert.throws(
    () => manager.movePiece(roomCode, "host-1", { playerColor: "blue", pieceId: "blue-0" }),
    (error: unknown) =>
      error instanceof RoomManagerError &&
      error.message === "Players can only move their own pieces."
  );
});

test("setReady rejects updates after game start", () => {
  const manager = new RoomManager();
  const started = createStartedRoom(manager);

  assert.throws(
    () => manager.setReady(started.state.roomCode, "host-1", false),
    (error: unknown) =>
      error instanceof RoomManagerError &&
      error.message === "Cannot change ready state after the game has started."
  );
});

test("disconnecting the host before game start reassigns host", () => {
  const manager = new RoomManager();
  const created = manager.createRoom("host-1", "Host");
  const roomCode = created.state.roomCode;

  manager.joinRoom(roomCode, "player-2", "Player Two");

  const disconnected = manager.disconnectPlayer(roomCode, "host-1");

  assert.equal(disconnected.roomClosed, false);
  assert.equal(disconnected.remainingRoom?.state.hostPlayerId, "player-2");
  assert.equal(disconnected.remainingRoom?.state.players.length, 1);
});

test("disconnecting the last player closes the room", () => {
  const manager = new RoomManager();
  const created = manager.createRoom("host-1", "Host");

  const disconnected = manager.disconnectPlayer(created.state.roomCode, "host-1");

  assert.equal(disconnected.roomClosed, true);
  assert.equal(disconnected.remainingRoom, null);
});
