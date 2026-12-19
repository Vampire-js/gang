import { WebSocket } from "ws";
import { levels } from "../levels.js";
import { lobby, roomSize, side } from "../world.js";
import { Physics } from "./physics.js";

export class Room {
  constructor(code = null, name = "Lobby") {
    this.code = code;
    this.name = name;
    this.players = new Map();
    this.loadLevel(null);
  }

  loadLevel(index) {
    this.index = index;
    this.level = levels[index];
    this.physics = new Physics(this.level ?? lobby);
    let slot = 0;
    for (const player of this.players.values()) {
      this.spawn(player, this.level?.spawns[slot] ?? 0);
      slot++;
    }
  }

  spawn(player, x) {
    player.body = this.physics.spawn(x);
    player.climb = null;
    player.direction = 0;
    player.stepTicks = 0;
    player.jumpHeld = false;
  }

  add(client, player) {
    this.players.set(client, player);
    if (this.code && this.players.size === roomSize) {
      this.loadLevel(0);
    } else {
      this.spawn(player, this.freePosition());
    }
    this.publish();
  }

  freePosition() {
    const occupied = Array.from(this.players.values(), player => player.body?.position.x);
    for (let distance = 0; distance <= lobby.limit; distance += side * 2) {
      for (const x of [distance, -distance]) {
        if (!occupied.some(other => Math.abs(other - x) < side)) return x;
      }
    }
    return 0;
  }

  remove(client) {
    const player = this.players.get(client);
    if (player.body) this.physics.remove(player.body);
    player.body = null;
    this.players.delete(client);
    if (this.code) this.loadLevel(null);
    this.publish();
  }

  tick() {
    if (!this.players.size) return;
    const active = [...this.players.values()].filter(player => player.body);
    if (!active.length) return;
    this.physics.step(active);
    if (this.level) {
      const door = this.level.door;
      for (const player of active) {
        const { x, y } = player.body.position;
        if (Math.abs(x - door.x) <= door.width / 2 && y >= side - door.height) {
          this.physics.remove(player.body);
          player.body = null;
        }
      }
      if (active.every(player => !player.body) && levels[this.index + 1]) {
        this.loadLevel(this.index + 1);
      }
    }
    this.publish();
  }

  publish() {
    // Finishers keep their room membership and chat, but no physical body.
    const players = [];
    for (const { id, metadata, body } of this.players.values()) {
      if (!body) continue;
      players.push({ id, metadata, x: Math.round(body.position.x), y: Math.round(body.position.y) });
    }
    const state = JSON.stringify({
      room: { code: this.code, name: this.name, level: this.index, count: this.players.size },
      players,
    });
    if (state === this.lastState) return;
    this.lastState = state;
    this.broadcast(state);
  }

  broadcast(message) {
    for (const client of this.players.keys()) {
      if (client.readyState === WebSocket.OPEN) client.send(message);
    }
  }
}
