import { randomInt } from "node:crypto";
import { WebSocket, WebSocketServer } from "ws";
import { maxChatLength, minPlayers, roomSize, validName } from "../world.js";
import { tickRate } from "./physics.js";
import { Room } from "./Room.js";

export function attachLobby({ httpServer }) {
  const lobby = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const publicLobby = new Room();
  const rooms = new Map();
  const waiting = new Map();
  let matchTimer;
  let nextId = 1;
  let stats = null;

  function createRoom(name) {
    let code;
    do {
      code = String(randomInt(100000, 1000000));
    } while (rooms.has(code));
    const room = new Room(code, name);
    rooms.set(code, room);
    return room;
  }

  function match() {
    clearTimeout(matchTimer);
    matchTimer = null;
    for (const client of waiting.keys()) {
      if (client.readyState !== WebSocket.OPEN) waiting.delete(client);
    }
    if (waiting.size < minPlayers) return updateQueue();
    const group = [...waiting.values()];
    waiting.clear();
    const destination = createRoom("Random gang");
    // Room.host is the first member to enter.
    const [host] = group.splice(randomInt(group.length), 1);
    host(destination);
    for (const transfer of group) transfer(destination);
  }

  function updateQueue() {
    if (waiting.size >= roomSize) return match();
    if (waiting.size < minPlayers) {
      clearTimeout(matchTimer);
      matchTimer = null;
    } else if (!matchTimer) {
      matchTimer = setTimeout(match, 4000);
    }
    const message = JSON.stringify({ type: "queue", count: waiting.size });
    for (const client of waiting.keys()) client.send(message);
  }

  function join(client, name) {
    const player = {
      id: nextId++,
      metadata: { name },
      returnToLobby: () => transfer(publicLobby),
    };
    let room = publicLobby;
    client.send(JSON.stringify({ id: player.id }));
    room.add(client, player);

    function leave() {
      if (waiting.delete(client)) updateQueue();
      room.remove(client);
      if (room.code && !room.players.size) rooms.delete(room.code);
    }

    function transfer(destination) {
      leave();
      room = destination;
      room.add(client, player);
    }

    function reject(error) {
      client.send(JSON.stringify({ type: "roomError", error }));
    }

    client.on("message", data => {
      const input = data.toString();
      if (input === "stats") {
        client.send(JSON.stringify({ type: "stats", stats }));
      } else if (input.startsWith("chat:")) {
        const text = input.slice(5).trim();
        if (!text || text.length > maxChatLength || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(text)) return;
        room.broadcast(JSON.stringify({ type: "chat", senderId: player.id, name: player.metadata.name, text }));
      } else if (input === "queue" && !room.code && !waiting.has(client)) {
        waiting.set(client, transfer);
        updateQueue();
      } else if (input === "cancelQueue" && waiting.delete(client)) {
        client.send(JSON.stringify({ type: "queue", count: 0 }));
        updateQueue();
      } else if (input.startsWith("create:") && !room.code) {
        const roomName = input.slice(7).trim();
        if (!validName(roomName)) return reject("Enter a valid room name.");
        transfer(createRoom(roomName));
      } else if (input.startsWith("enter:") && !room.code) {
        const destination = rooms.get(input.slice(6));
        if (!destination) return reject("Room not found. Check the ID.");
        if (destination.players.size >= roomSize) return reject("This room is full.");
        if (destination.playing) return reject("This room is playing. Join after the level ends.");
        transfer(destination);
      } else if (input === "leave" && room.code) {
        player.returnToLobby();
      } else if (/^kick:\d+$/.test(input)) {
        room.kick(player, Number(input.slice(5)));
      } else if (/^start:\d+$/.test(input)) {
        room.start(player, Number(input.slice(6)));
      } else if (!player.body) {
        return;
      } else if (input === "jump") {
        player.jumpHeld = true;
        room.physics.jump(player);
      } else if (input === "releaseJump") {
        player.jumpHeld = false;
      } else if (["-1", "0", "1"].includes(input)) {
        room.physics.move(player, Number(input));
      }
    });
    client.on("close", leave);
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

  let sampleStart = performance.now();
  let ticks = 0;
  let work = 0;
  let peak = 0;
  const timer = setInterval(() => {
    const start = performance.now();
    publicLobby.tick();
    for (const room of rooms.values()) room.tick();
    const end = performance.now();
    ticks++;
    work += end - start;
    peak = Math.max(peak, end - start);
    const elapsed = end - sampleStart;
    if (elapsed >= 1000) {
      stats = { hz: ticks * 1000 / elapsed, average: work / ticks, peak };
      sampleStart = end;
      ticks = work = peak = 0;
    }
  }, 1000 / tickRate);

  httpServer.once("close", () => {
    clearTimeout(matchTimer);
    clearInterval(timer);
    for (const client of lobby.clients) client.terminate();
    lobby.close();
  });
}
