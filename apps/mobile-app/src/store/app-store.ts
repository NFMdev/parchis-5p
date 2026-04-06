import { create } from "zustand";
import type { GameState, MoveInput } from "@parchis-5p/game-engine";
import {
  isServerMessage,
  type ActionRejectedMessage,
  type ClientMessage,
  type ClientMessageType,
  type RoomState,
  type ServerMessage
} from "@parchis-5p/shared-protocol";

type AppScreen = "home" | "join-create" | "lobby" | "game-board" | "end";
type ConnectionStatus = "disconnected" | "connecting" | "connected";

interface AppStoreState {
  currentScreen: AppScreen;
  connectionStatus: ConnectionStatus;
  hasStaleSession: boolean;
  serverHost: string;
  serverPort: string;
  playerName: string;
  roomCodeInput: string;
  roomState: RoomState | null;
  gameState: GameState | null;
  yourPlayerId: string | null;
  statusMessage: string | null;
  errorMessage: string | null;
  lastRejectedAction: ClientMessageType | null;
  setCurrentScreen(screen: AppScreen): void;
  setServerHost(value: string): void;
  setServerPort(value: string): void;
  setPlayerName(value: string): void;
  setRoomCodeInput(value: string): void;
  clearError(): void;
  connect(): Promise<void>;
  disconnect(): void;
  createRoom(): Promise<void>;
  joinRoom(): Promise<void>;
  setReady(isReady: boolean): void;
  startGame(): void;
  rollDice(): void;
  movePiece(move: MoveInput): void;
}

let socket: WebSocket | null = null;
let connectPromise: Promise<void> | null = null;
let closeTargetScreen: AppScreen = "join-create";
let intentionalDisconnect = false;

function getSocketUrl(host: string, port: string): string {
  return `ws://${host.trim()}:${port.trim()}`;
}

function resetSocket(): void {
  socket = null;
  connectPromise = null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseServerMessage(raw: string): ServerMessage | null {
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(parsed) || typeof parsed["type"] !== "string") {
    return null;
  }

  return isServerMessage(parsed) ? parsed : null;
}

function sendMessage(message: ClientMessage): void {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    throw new Error("WebSocket connection is not open.");
  }

  socket.send(JSON.stringify(message));
}

function getNormalizedRoomCode(value: string): string {
  return value.trim().toUpperCase();
}

function getActionRejectedMessage(message: ActionRejectedMessage): string {
  const prefixByAction: Record<ClientMessageType, string> = {
    CREATE_ROOM: "Could not create room",
    JOIN_ROOM: "Could not join room",
    SET_READY: "Could not update ready state",
    START_GAME: "Could not start game",
    ROLL_DICE: "Could not roll dice",
    MOVE_PIECE: "Could not move piece"
  };

  return `${prefixByAction[message.rejectedMessageType]}: ${message.reason}`;
}

export const useAppStore = create<AppStoreState>((set, get) => ({
  currentScreen: "home",
  connectionStatus: "disconnected",
  hasStaleSession: false,
  serverHost: "192.168.1.10",
  serverPort: "8080",
  playerName: "",
  roomCodeInput: "",
  roomState: null,
  gameState: null,
  yourPlayerId: null,
  statusMessage: "Open LAN setup to connect to a local server.",
  errorMessage: null,
  lastRejectedAction: null,
  setCurrentScreen(screen) {
    set({ currentScreen: screen, errorMessage: null });
  },
  setServerHost(value) {
    set({ serverHost: value });
  },
  setServerPort(value) {
    set({ serverPort: value.replace(/[^0-9]/g, "") });
  },
  setPlayerName(value) {
    set({ playerName: value });
  },
  setRoomCodeInput(value) {
    set({ roomCodeInput: value.toUpperCase() });
  },
  clearError() {
    set({ errorMessage: null });
  },
  async connect() {
    const { serverHost, serverPort, connectionStatus } = get();

    if (connectionStatus === "connected" && socket?.readyState === WebSocket.OPEN) {
      return;
    }

    if (connectPromise) {
      return connectPromise;
    }

    if (!serverHost.trim() || !serverPort.trim()) {
      set({ errorMessage: "Server IP and port are required." });
      return;
    }

    set({
      connectionStatus: "connecting",
      statusMessage: "Connecting to LAN server...",
      errorMessage: null,
      lastRejectedAction: null
    });

    connectPromise = new Promise<void>((resolve, reject) => {
      const nextSocket = new WebSocket(getSocketUrl(serverHost, serverPort));
      socket = nextSocket;
      closeTargetScreen = "join-create";
      intentionalDisconnect = false;

      nextSocket.onopen = () => {
        set({
          connectionStatus: "connected",
          hasStaleSession: false,
          statusMessage: "Connected to LAN server.",
          errorMessage: null
        });
        resolve();
      };

      nextSocket.onmessage = (event) => {
        const message = parseServerMessage(String(event.data));

        if (!message) {
          set({ errorMessage: "Received an invalid message from the server." });
          return;
        }

        if (message.type === "ROOM_CREATED") {
          set({
            roomState: message.room,
            roomCodeInput: message.room.roomCode,
            yourPlayerId: message.yourPlayerId,
            currentScreen: "lobby",
            statusMessage: `Room ${message.room.roomCode} created.`,
            errorMessage: null,
            hasStaleSession: false,
            lastRejectedAction: null
          });
          return;
        }

        if (message.type === "ROOM_UPDATED") {
          set({
            roomState: message.room,
            roomCodeInput: message.room.roomCode,
            yourPlayerId: message.yourPlayerId,
            currentScreen: get().gameState ? get().currentScreen : "lobby",
            statusMessage: `Room ${message.room.roomCode} updated.`,
            errorMessage: null,
            hasStaleSession: false
          });
          return;
        }

        if (message.type === "GAME_STARTED") {
          set({
            gameState: message.gameState,
            currentScreen: "game-board",
            statusMessage: "Game started.",
            errorMessage: null,
            hasStaleSession: false
          });
          return;
        }

        if (message.type === "GAME_STATE_UPDATED") {
          set({
            gameState: message.gameState,
            currentScreen: message.gameState.phase === "finished" ? "end" : "game-board",
            statusMessage: "Game state updated.",
            errorMessage: null,
            hasStaleSession: false
          });
          return;
        }

        if (message.type === "GAME_FINISHED") {
          set({
            gameState: message.gameState,
            currentScreen: "end",
            statusMessage: `${message.winner.toUpperCase()} wins the match.`,
            errorMessage: null,
            hasStaleSession: false
          });
          return;
        }

        if (message.type === "PLAYER_DISCONNECTED") {
          set({
            statusMessage: `Player ${message.playerId} disconnected.`,
            errorMessage: null
          });
          return;
        }

        if (message.type === "ACTION_REJECTED") {
          set({
            statusMessage: `Server rejected ${message.rejectedMessageType}.`,
            errorMessage: getActionRejectedMessage(message),
            lastRejectedAction: message.rejectedMessageType
          });
        }
      };

      nextSocket.onerror = () => {
        set({
          connectionStatus: "disconnected",
          statusMessage: "Connection failed.",
          errorMessage: "Could not reach the local server."
        });
        resetSocket();
        reject(new Error("Connection failed."));
      };

      nextSocket.onclose = () => {
        const staleSession = !intentionalDisconnect && (Boolean(get().roomState) || Boolean(get().gameState));
        const nextScreen = intentionalDisconnect ? closeTargetScreen : staleSession ? "join-create" : closeTargetScreen;

        set({
          connectionStatus: "disconnected",
          hasStaleSession: staleSession,
          yourPlayerId: null,
          currentScreen: nextScreen,
          statusMessage: staleSession
            ? "Disconnected. Reconnect and rejoin the room to restore live state."
            : "Disconnected from server."
        });
        closeTargetScreen = "join-create";
        intentionalDisconnect = false;
        resetSocket();
      };
    }).finally(() => {
      connectPromise = null;
    });

    return connectPromise;
  },
  disconnect() {
    if (socket) {
      intentionalDisconnect = true;
      closeTargetScreen = get().currentScreen === "join-create" ? "join-create" : "home";
      socket.close();
      return;
    }

    resetSocket();
    set({
      connectionStatus: "disconnected",
      hasStaleSession: false,
      roomState: null,
      gameState: null,
      yourPlayerId: null,
      currentScreen: "home",
      statusMessage: "Disconnected.",
      errorMessage: null,
      lastRejectedAction: null
    });
  },
  async createRoom() {
    const playerName = get().playerName.trim();

    if (!playerName) {
      set({ errorMessage: "Enter a player name first." });
      return;
    }

    try {
      await get().connect();
      sendMessage({ type: "CREATE_ROOM", playerName });
    } catch (error) {
      set({ errorMessage: error instanceof Error ? error.message : "Failed to create room." });
    }
  },
  async joinRoom() {
    const playerName = get().playerName.trim();
    const roomCode = getNormalizedRoomCode(get().roomCodeInput);

    if (!playerName || !roomCode) {
      set({ errorMessage: "Player name and room code are required." });
      return;
    }

    try {
      await get().connect();
      sendMessage({ type: "JOIN_ROOM", roomCode, playerName });
    } catch (error) {
      set({ errorMessage: error instanceof Error ? error.message : "Failed to join room." });
    }
  },
  setReady(isReady) {
    try {
      sendMessage({ type: "SET_READY", isReady });
    } catch (error) {
      set({ errorMessage: error instanceof Error ? error.message : "Failed to update ready state." });
    }
  },
  startGame() {
    try {
      sendMessage({ type: "START_GAME" });
    } catch (error) {
      set({ errorMessage: error instanceof Error ? error.message : "Failed to start game." });
    }
  },
  rollDice() {
    try {
      sendMessage({ type: "ROLL_DICE" });
    } catch (error) {
      set({ errorMessage: error instanceof Error ? error.message : "Failed to roll the dice." });
    }
  },
  movePiece(move) {
    try {
      sendMessage({ type: "MOVE_PIECE", move });
    } catch (error) {
      set({ errorMessage: error instanceof Error ? error.message : "Failed to move the piece." });
    }
  }
}));
