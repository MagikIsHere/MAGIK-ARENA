import { Server, WebSocketTransport } from "colyseus";
import cors from "cors";
import express from "express";
import { createServer } from "node:http";
import { ArenaRoom } from "./rooms/ArenaRoom.js";

const app = express();
app.use(cors({ origin: process.env.ALLOWED_ORIGIN?.split(",") ?? "*" }));
app.use(express.json({ limit: "16kb" }));
app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

const port = Number(process.env.PORT ?? 2567);
const httpServer = createServer(app);
const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});

gameServer.define("arena", ArenaRoom);

gameServer.listen(port).then(() => {
  console.log(`Magik Arena server listening on port ${port}`);
});
