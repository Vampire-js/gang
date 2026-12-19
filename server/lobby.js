import { WebSocket, WebSocketServer } from "ws";
import { limit, maxChatLength, side, validName } from "../world.js";
import { LobbyPhysics, tickRate } from "./physics.js";

function spawnX(players) {
  for (let distance = 0; distance <= limit; distance += side * 2) {
    for (const x of [distance, -distance]) {
      if (players.every(player => Math.abs(player.body.position.x - x) >= side)) {
        return x;
      }
    }
  }
  return 0;
}

function snapshot({ id, metadata, body }) {
  return {
    id,
    metadata,
    x: Math.round(body.position.x),
    y: Math.round(body.position.y),
  };
}

export function attachLobby({ httpServer }) {
  const lobby = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const physics = new LobbyPhysics();
  const players = new Map();
  let nextId = 1;
  let lastState;

  function broadcast(message) {
    for (const client of players.keys()) {
      if (client.readyState === WebSocket.OPEN) client.send(message);
    }
  }

  function join(client, name) {
    const x = spawnX([...players.values()]);
    const player = {
      id: nextId++,
      metadata: { name },
      body: physics.spawn(x),
      direction: 0,
      jumpHeld: false,
    };
    players.set(client, player);
    client.send(JSON.stringify({ id: player.id }));

    client.on("message", data => {
      const input = data.toString();
      if (input.startsWith("chat:")) {
        const text = input.slice(5).trim();
        if (!text || text.length > maxChatLength || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(text)) return;
        broadcast(JSON.stringify({ type: "chat", senderId: player.id, name: player.metadata.name, text }));
      } else if (input === "jump") {
        player.jumpHeld = true;
        physics.jump(player);
      } else if (input === "releaseJump") {
        player.jumpHeld = false;
      } else if (["-1", "0", "1"].includes(input)) {
        player.direction = Number(input);
      }
    });
    client.on("close", () => {
      physics.remove(player.body);
      players.delete(client);
    });
  }

  function onConnection(client) {
    client.on("error", () => client.terminate());
    client.once("message", data => {
      const input = data.toString();
      const name = input.startsWith("join:") ? input.slice(5).trim() : "";
      if (!validName(name)) {
        client.close(1008, "Invalid player name");
        return;
      }
      join(client, name);
    });
  }

  httpServer.on("upgrade", (request, socket, head) => {
    if (request.url === "/lobby") {
      lobby.handleUpgrade(request, socket, head, onConnection);
    }
  });

  const timer = setInterval(() => {
    if (!players.size) return;
    physics.step(players.values());
    const state = JSON.stringify({ players: Array.from(players.values(), snapshot) });
    if (state === lastState) return;
    lastState = state;

    broadcast(state);
  }, 1000 / tickRate);

  httpServer.once("close", () => {
    clearInterval(timer);
    for (const client of lobby.clients) client.terminate();
    lobby.close();
  });
}
