import { createLocalServer } from "./server.js";

function parsePort(rawPort: string | undefined): number {
  const fallbackPort = 8080;

  if (!rawPort) {
    return fallbackPort;
  }

  const parsed = Number.parseInt(rawPort, 10);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    return fallbackPort;
  }

  return parsed;
}

createLocalServer({
  host: process.env["HOST"] ?? "0.0.0.0",
  port: parsePort(process.env["PORT"]),
});
