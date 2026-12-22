import Bodies from "phaser/src/physics/matter-js/lib/factory/Bodies.js";
import Body from "phaser/src/physics/matter-js/lib/body/Body.js";
import Composite from "phaser/src/physics/matter-js/lib/body/Composite.js";
import { bridgeVisible } from "../levels.js";
import { side } from "../world.js";

export class Puzzle {
  constructor(physics, rules) {
    this.physics = physics;
    this.rules = rules;
    this.pressed = 0;
    this.ringing = -1;
    this.solved = false;
    this.floors = [];
    if (rules.crate !== undefined) {
      this.crate = Bodies.rectangle(rules.crate, 0, side, side, {
        friction: 0, frictionAir: 0.24, inertia: Infinity, mass: 0.7,
      });
      Composite.add(physics.engine.world, this.crate);
    }
  }

  ferryOffset() {
    const target = this.pressed & 1 ? this.rules.travel : 0;
    return this.physics.offset + Math.max(-3, Math.min(3, target - this.physics.offset));
  }

  step(players, tickRate) {
    const { physics, rules, crate } = this;
    if (this.solved) return;
    const expired = physics.ink > 0 && --physics.ink === 0;
    if (expired) this.ringing = -1;
    const missedDelivery = expired && rules.type === "cargo" && crate.position.x > rules.bridges[0].left;
    if (crate && (missedDelivery || crate.position.y > 3 * side || crate.position.x < rules.crate - 3 * side)) {
      Body.setPosition(crate, { x: rules.crate, y: -2 * side });
      Body.setVelocity(crate, { x: 0, y: 0 });
    }

    this.pressed = 0;
    rules.plates.forEach((plate, index) => {
      const onPlate = body => Math.abs(body.position.x - plate.x) <= plate.width / 2 &&
        Math.abs(body.position.y - plate.y) < 1 && physics.isGrounded(body);
      if (plate.cargo ? onPlate(crate) : players.some(player => onPlate(player.body))) {
        this.pressed |= 1 << index;
      }
    });

    rules.bells.forEach(({ x, height }, index) => {
      if (index === this.ringing || this.solved) return;
      const ringer = players.find(({ body }) => body.velocity.y < 0 &&
        Math.abs(body.position.x - x) <= side && body.position.y <= -height);
      if (!ringer) return;
      if (this.ringing !== -1) {
        this.solved = true;
      } else {
        this.ringing = index;
        this.ringerId = ringer.id;
        physics.ink = Math.round(rules.seconds * tickRate);
      }
    });

    switch (rules.type) {
      case "counterweight":
        this.solved = this.pressed === (1 << rules.plates.length) - 1;
        break;
      case "ferry":
        this.solved = Boolean(this.pressed & 2);
        if (this.solved) {
          for (const floor of physics.movers.keys()) physics.removePlatform(floor);
          physics.movers.clear();
        }
        break;
      case "cargo":
        this.solved = physics.ink > 0 && Boolean(this.pressed & 1);
        break;
      case "switchback":
        this.solved = physics.ink > 0 && players.some(({ id, body }) =>
          id !== this.ringerId && physics.onPiston(body, rules.plates[1]));
        break;
    }
    if (this.solved) {
      physics.ink = 0;
      if (crate) Body.setStatic(crate, true);
    }
    rules.bridges.forEach((tile, index) => {
      const visible = bridgeVisible(rules.type, index, this.pressed, physics.ink > 0, this.solved);
      if (visible === Boolean(this.floors[index])) return;
      if (!visible) {
        physics.removePlatform(this.floors[index]);
        this.floors[index] = null;
        return;
      }
      this.floors[index] = physics.platform(tile.left, tile.width, tile.y, side / 2);
      for (const player of players) {
        const { x, y } = player.body.position;
        if (x > tile.left && x < tile.left + tile.width && y > tile.y + 1) {
          physics.respawn(player, players);
        }
      }
    });
  }
}
