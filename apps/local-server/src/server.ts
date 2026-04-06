import { WebSocketServer } from "ws";

import { createLogger, type Logger } from "./logger.js";
import { MessageHandlers } from "./message-handlers.js";
import { RoomManager } from "./room-manager.js";
import { SessionRegistry } from "./session-registry.js";

export interface LocalServerOptions {
  host?: string;
  port?: number;
  logger?: Logger;
}

export interface LocalServerHandle {
  close(): Promise<void>;
}

export function createLocalServer(options: LocalServerOptions = {}): LocalServerHandle {
  const host = options.host ?? "0.0.0.0";
  const port = options.port ?? 8080;
  const logger = options.logger ?? createLogger();
  const sessionRegistry = new SessionRegistry();
  const roomManager = new RoomManager();
  const messageHandlers = new MessageHandlers({
    logger,
    roomManager,
    sessionRegistry
  });
  const server = new WebSocketServer({
    host,
    port
  });

  server.on("listening", () => {
    logger.info("Local WebSocket server listening.", { host, port });
  });

  server.on("connection", (socket, request) => {
    const session = sessionRegistry.register(socket);

    logger.info("Client connected.", {
      sessionId: session.id,
      remoteAddress: request.socket.remoteAddress ?? "unknown"
    });

    socket.on("message", (data) => {
      messageHandlers.handleIncomingMessage(session, data);
    });

    socket.on("close", () => {
      sessionRegistry.unregister(socket);
      messageHandlers.handleDisconnect(session);
      logger.info("Client connection closed.", { sessionId: session.id });
    });

    socket.on("error", (error) => {
      logger.warn("Socket error.", {
        sessionId: session.id,
        message: error.message
      });
    });
  });

  server.on("error", (error) => {
    logger.error("WebSocket server error.", { message: error.message });
  });

  return {
    close() {
      return new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }

          logger.info("Local WebSocket server stopped.");
          resolve();
        });
      });
    }
  };
}

