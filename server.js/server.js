import express from "express";
import http from "http";
import { WebSocketServer } from "ws";

const app = express();
app.use(express.json());
app.use(express.static("public"));

const server = http.createServer(app);
const wss = new WebSocketServer({ server });
const players = new Map();

wss.on("connection", ws => {
  if (players.size >= 50) {
    ws.close();
    return;
  }

  const id = Math.random().toString(36).slice(2);
  const player = {
    id,
    x: 0,
    z: 0,
    name: "Player"
  };

  players.set(id, player);

  ws.send(JSON.stringify({
    type: "welcome",
    id,
    players: [...players.values()]
  }));

  ws.on("message", message => {
    try {
      const data = JSON.parse(message);

      if (data.type === "move") {
        player.x = Number(data.x) || 0;
        player.z = Number(data.z) || 0;

        wss.clients.forEach(client => {
          if (client.readyState === 1) {
            client.send(JSON.stringify({
              type: "move",
              player
            }));
          }
        });
      }

      if (data.type === "chat") {
        wss.clients.forEach(client => {
          if (client.readyState === 1) {
            client.send(JSON.stringify({
              type: "chat",
              name: player.name,
              message: String(data.message).slice(0, 180)
            }));
          }
        });
      }
    } catch (error) {
      console.log("Message error");
    }
  });

  ws.on("close", () => {
    players.delete(id);
  });
});

app.get("/", (req, res) => {
  res.sendFile(process.cwd() + "/public/index.html");
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log("LOVE WORLD Server Started!");
});
