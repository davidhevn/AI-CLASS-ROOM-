import { connect } from "node:net";
import { WebSocket, WebSocketServer } from "ws";

const [wsPort, pgPort] = process.argv.slice(2).map(Number);
if (
  ![wsPort, pgPort].every(
    (port) => Number.isInteger(port) && port > 1023 && port < 65536,
  )
) {
  throw new Error("Expected WebSocket and PostgreSQL loopback ports");
}
const server = new WebSocketServer({
  host: "127.0.0.1",
  port: wsPort,
  path: "/postgres",
  verifyClient: ({ origin }) => !origin,
  maxPayload: 16 * 1024 * 1024,
});
server.on("connection", (socket) => {
  const upstream = connect(pgPort, "127.0.0.1");
  socket.on("message", (bytes, binary) => {
    if (!binary || Array.isArray(bytes)) return socket.close(1003);
    upstream.write(Buffer.from(bytes));
  });
  upstream.on("data", (bytes) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(bytes);
  });
  upstream.on("error", () => socket.close(1011));
  upstream.on("close", () => socket.close());
  socket.on("error", () => upstream.destroy());
  socket.on("close", () => upstream.destroy());
});
server.on("listening", () =>
  console.log("QA database bridge listening on loopback"),
);
