import { randomInt } from "node:crypto";
import { WebSocket } from "ws";

const words = [
  "rocket", "sunflower", "cactus", "guitar", "castle", "carrot", "pizza", "bicycle",
  "clock", "umbrella", "penguin", "jellyfish", "volcano", "train", "turtle", "banana",
  "snowman", "crown", "pencil", "rainbow", "kite", "shark", "campfire", "telescope",
  "elephant", "pyramid", "butterfly", "airplane", "lighthouse", "pancakes", "robot",
  "toothbrush", "backpack", "whale", "scissors", "spider", "donut", "helicopter",
  "watermelon", "giraffe", "mushroom", "sailboat", "ghost", "octopus", "ladybug",
];
const duration = 60000;

export class DoodleRush {
  players = new Map();
  strokes = [];
  phase = "waiting";
  round = 0;
  deadline = 0;

  add(client, player) {
    this.players.set(client, { id: player.id, name: player.metadata.name, score: 0 });
    this.refresh();
    if (this.strokes.length) this.send(client, { strokes: this.strokes });
  }

  remove(client) {
    this.players.delete(client);
    this.refresh();
  }

  refresh() {
    if (this.players.size < 3) {
      this.phase = "waiting";
      this.deadline = 0;
      this.drawer = null;
      this.strokes = [];
      for (const player of this.players.values()) player.points = 0;
    } else if (this.phase === "waiting" || (this.phase === "drawing" && !this.players.has(this.drawer))) {
      this.start();
    } else if (this.phase === "drawing" && [...this.players].every(([client, player]) =>
      client === this.drawer || player.points)) {
      this.reveal();
    }
    this.publish();
  }

  start() {
    const candidates = [...this.players.keys()].filter(client => client !== this.drawer);
    this.drawer = candidates[randomInt(candidates.length)];
    this.word = words[randomInt(words.length)];
    this.round++;
    this.strokes = [];
    this.phase = "drawing";
    this.deadline = performance.now() + duration;
    for (const player of this.players.values()) player.points = 0;
  }

  reveal() {
    this.phase = "reveal";
    this.deadline = performance.now() + 4500;
  }

  tick() {
    if (!this.deadline || performance.now() < this.deadline) return;
    if (this.phase === "drawing") this.reveal();
    else this.start();
    this.publish();
  }

  input(client, input) {
    const now = performance.now();
    if (this.phase !== "drawing" || now >= this.deadline) return;
    const player = this.players.get(client);
    if (client === this.drawer) {
      if (input === "erase" && this.strokes.length) {
        this.strokes = [];
        this.broadcast({ erase: true });
      } else if (input.startsWith("stroke:") && this.strokes.length < 2000) {
        const points = input.slice(7).split(",").map(Number);
        if (points.length < 2 || points.length > 64 || points.length % 2 ||
            !points.every((v, i) => Number.isInteger(v) && v >= 0 && v <= (i % 2 ? 540 : 960))) return;
        this.strokes.push(points);
        this.broadcast({ strokes: [points] }, client);
        if (this.strokes.length === 2000) this.send(client, { full: true });
      }
      return;
    }
    if (!input.startsWith("guess:") || player.points || now < player.nextGuess) return;
    const guess = input.slice(6).trim().toLowerCase();
    if (!guess || guess.length > 40) return;
    player.nextGuess = now + 250;
    if (guess !== this.word) {
      this.send(client, { miss: guess });
      return;
    }
    player.points = Math.ceil(100 * (this.deadline - now) / duration);
    player.score += player.points;
    this.refresh();
  }

  send(client, data) {
    if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify({ type: "rush", ...data }));
  }

  broadcast(data, except) {
    for (const client of this.players.keys()) {
      if (client !== except) this.send(client, data);
    }
  }

  publish() {
    const scores = [...this.players.values()].sort((a, b) => b.score - a.score)
      .map(({ id, name, score, points }) => ({ id, name, score, points }));
    for (const client of this.players.keys()) {
      this.send(client, {
        phase: this.phase, round: this.round, scores,
        remaining: Math.max(0, this.deadline - performance.now()),
        drawer: this.players.get(this.drawer)?.id,
        word: this.phase === "reveal" || client === this.drawer ? this.word : undefined,
      });
    }
  }
}
