import type WebSocket from "ws";

export interface ClientSession {
  id: string;
  socket: WebSocket;
  roomCode: string | null;
  playerId: string | null;
  playerName: string | null;
}

export class SessionRegistry {
  private readonly sessionsBySocket = new Map<WebSocket, ClientSession>();
  private readonly sessionsById = new Map<string, ClientSession>();
  private nextSessionNumber = 1;

  register(socket: WebSocket): ClientSession {
    const session: ClientSession = {
      id: `session-${this.nextSessionNumber}`,
      socket,
      roomCode: null,
      playerId: null,
      playerName: null
    };

    this.nextSessionNumber += 1;
    this.sessionsBySocket.set(socket, session);
    this.sessionsById.set(session.id, session);

    return session;
  }

  unregister(socket: WebSocket): ClientSession | undefined {
    const session = this.sessionsBySocket.get(socket);

    if (!session) {
      return undefined;
    }

    this.sessionsBySocket.delete(socket);
    this.sessionsById.delete(session.id);

    return session;
  }

  assignPlayer(sessionId: string, roomCode: string, playerId: string, playerName: string): ClientSession {
    const session = this.getByIdOrThrow(sessionId);

    session.roomCode = roomCode;
    session.playerId = playerId;
    session.playerName = playerName;

    return session;
  }

  clearRoom(sessionId: string): ClientSession {
    const session = this.getByIdOrThrow(sessionId);

    session.roomCode = null;
    session.playerId = null;

    return session;
  }

  getById(sessionId: string): ClientSession | undefined {
    return this.sessionsById.get(sessionId);
  }

  getSessionsInRoom(roomCode: string): ClientSession[] {
    return Array.from(this.sessionsById.values()).filter((session) => session.roomCode === roomCode);
  }

  private getByIdOrThrow(sessionId: string): ClientSession {
    const session = this.sessionsById.get(sessionId);

    if (!session) {
      throw new Error(`Session ${sessionId} was not found.`);
    }

    return session;
  }
}

