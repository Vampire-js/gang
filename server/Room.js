import { WebSocket } from "ws";
import { randomInt } from "node:crypto";
import { levels } from "../levels.js";
import { car, lobby, minPlayers, side } from "../world.js";
import { Physics, tickRate } from "./physics.js";

const angryAfterTicks = 3 * tickRate;
const powers = ["Jumper", "Sprinter"];

function changes(previous, current) {
  if (!previous) return current;
  let patch;
  for (const key in current) {
    if (previous[key] === current[key]) continue;
    patch ??= {};
    patch[key] = current[key];
  }
  return patch;
}

export class Room {
  constructor(code = null, name = "Lobby") {
    this.code = code;
    this.name = name;
    this.players = new Map();
    this.lastPlayers = new Map();
    this.powers = new Map();
    this.loadLevel(null);
  }

  loadLevel(index) {
    this.index = index;
    this.level = levels[index];
    this.results = null;
    if (this.level?.relay || this.level?.puzzle) this.ensureRelayPowers();
    this.physics = new Physics(this.level ?? lobby, this.powers);
    if (!this.code) this.physics.addCar();
    let slot = 0;
    for (const player of this.players.values()) {
      this.spawn(player, this.level?.spawns[slot] ?? slot * 2 * side);
      slot++;
    }
  }

  spawn(player, x) {
    player.headJump = false;
    player.deaths = 0;
    player.body = this.physics.spawn(x);
    player.climb = null;
    player.direction = 0;
    player.stepTicks = 0;
    player.supportTicks = 0;
    player.jumpHeld = false;
  }

  add(client, player) {
    if (this.code) {
      // Draw from the least common powers so every group has both abilities.
      const counts = new Map(powers.map(power => [power, 0]));
      for (const power of this.powers.values()) counts.set(power, counts.get(power) + 1);
      const least = Math.min(...counts.values());
      const available = powers.filter(power => counts.get(power) === least);
      this.powers.set(player.id, available[randomInt(available.length)]);
    }
    if (this.results) this.loadLevel(null);
    this.spawn(player, this.freePosition());
    this.players.set(client, player);
    this.publish(client);
  }

  // Map insertion order promotes the longest-standing member when the host leaves.
  get host() {
    if (this.code) return this.players.values().next().value;
  }

  get playing() {
    return Boolean(this.level && !this.results);
  }

  start(player, index) {
    if (player !== this.host || this.playing || this.players.size < minPlayers) return;
    if (!Number.isInteger(index) || !levels[index]) return;
    this.loadLevel(index);
    this.publish();
  }

  kick(player, id) {
    if (player !== this.host || this.playing || player.id === id) return;
    const target = [...this.players.values()].find(member => member.id === id);
    target?.returnToLobby();
  }

  freePosition() {
    const occupied = Array.from(this.players.values(), player => player.body?.position.x);
    for (let distance = 0; distance <= lobby.limit; distance += side * 2) {
      for (const x of [distance, -distance]) {
        if (this.physics.car && Math.abs(this.physics.car.position.x - x) < (car.width + side) / 2) continue;
        if (!occupied.some(other => Math.abs(other - x) < side)) return x;
      }
    }
    return 0;
  }

  ensureRelayPowers() {
    if (this.players.size < minPlayers || new Set(this.powers.values()).size > 1) return;
    const remaining = this.powers.get(this.host.id);
    this.powers.set(this.host.id, powers.find(power => power !== remaining));
  }

  remove(client) {
    const player = this.players.get(client);
    if (player.body) this.physics.remove(player.body);
    player.body = null;
    this.players.delete(client);
    this.powers.delete(player.id);
    if ((this.level?.relay && !this.physics.relayLocked) ||
        (this.physics.puzzle && !this.physics.puzzle.solved)) this.ensureRelayPowers();
    if (!this.players.size || (this.level && this.players.size < minPlayers)) this.loadLevel(null);
    else this.checkCompletion();
    this.publish();
  }

  checkCompletion() {
    if (!this.playing) return;
    const members = [...this.players.values()];
    if (members.some(player => player.body)) return;
    this.results = members.map(({ id, metadata, deaths }) => ({
      id, name: metadata.name, deaths,
    }));
  }

  tick() {
    if (!this.players.size) return;
    const active = [...this.players.values()].filter(player => player.body);
    if (!active.length) return;
    this.physics.step(active);
    const supporting = this.physics.supportingBodies();
    for (const player of active) {
      player.supportTicks = supporting.has(player.body) ? player.supportTicks + 1 : 0;
    }
    const unlocked = (!this.physics.puzzle || this.physics.puzzle.solved) &&
      (!this.level?.bridge || this.physics.stairsOpen) &&
      (!this.level?.relay || this.physics.relayLocked);
    if (this.level && unlocked) {
      const door = this.level.door;
      for (const player of active) {
        const { x, y } = player.body.position;
        if (Math.abs(x - door.x) <= door.width / 2 && y >= side - door.height) {
          this.physics.remove(player.body);
          player.body = null;
        }
      }
      this.checkCompletion();
    }
    this.publish();
  }

  publish(joiningClient) {
    const puzzle = this.physics.puzzle;
    const room = {
      code: this.code,
      name: this.name,
      level: this.index,
      results: this.results,
      stairsOpen: this.physics.stairsOpen,
      offset: this.physics.offset,
      pressed: puzzle?.pressed ?? 0,
      ringing: puzzle?.ringing ?? -1,
      solved: puzzle?.solved ?? false,
      crateX: puzzle?.crate ? Math.round(puzzle.crate.position.x) : null,
      crateY: puzzle?.crate ? Math.round(puzzle.crate.position.y) : null,
      ink: Math.ceil(this.physics.ink * 10 / tickRate) / 10,
      relayLocked: this.physics.relayLocked,
      runnerId: this.physics.runnerId,
      resetting: this.physics.resetTicks > 0,
      hostId: this.host?.id ?? null,
      carX: this.physics.car ? Math.round(this.physics.car.position.x) : undefined,
    };
    const update = {};
    const roomChanges = changes(this.lastRoom, room);
    if (roomChanges) update.room = roomChanges;
    this.lastRoom = room;

    const current = new Map();
    for (const { id, metadata, body, supportTicks } of this.players.values()) {
      const mood = supportTicks >= angryAfterTicks ? "angry" : supportTicks ? "annoyed" : "idle";
      // Finishers stay on the roster with no position until the next level.
      const state = {
        id, name: metadata.name, power: this.powers.get(id), mood,
        x: body ? Math.round(body.position.x) : null,
        y: body ? Math.round(body.position.y) : null,
      };
      current.set(id, state);
      const patch = changes(this.lastPlayers.get(id), state);
      if (patch) {
        update.players ??= [];
        update.players.push({ id, ...patch });
      }
    }
    for (const id of this.lastPlayers.keys()) {
      if (current.has(id)) continue;
      update.removed ??= [];
      update.removed.push(id);
    }
    this.lastPlayers = current;

    // WebSockets deliver patches in order. Only newcomers need a fresh baseline.
    if (joiningClient?.readyState === WebSocket.OPEN) {
      joiningClient.send(JSON.stringify({ snapshot: true, room, players: [...current.values()] }));
    }
    if (update.room || update.players || update.removed) {
      this.broadcast(JSON.stringify(update), joiningClient);
    }
  }

  broadcast(message, except) {
    for (const client of this.players.keys()) {
      if (client !== except && client.readyState === WebSocket.OPEN) client.send(message);
    }
  }
}
