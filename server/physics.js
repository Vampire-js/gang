// Import Phaser's Matter modules directly so Node doesn't need a browser DOM.
import Engine from "phaser/src/physics/matter-js/lib/core/Engine.js";
import Bodies from "phaser/src/physics/matter-js/lib/factory/Bodies.js";
import Body from "phaser/src/physics/matter-js/lib/body/Body.js";
import Composite from "phaser/src/physics/matter-js/lib/body/Composite.js";
import { car, lobby, side, worldWidth } from "../world.js";
import { bridgeSteps } from "../levels.js";
import { Puzzle } from "./Puzzle.js";

export const tickRate = 60;
const moveSpeed = 260 / tickRate;
// Cross the halfway point so even a tap between ticks settles on the next face.
const minimumStepTicks = Math.floor(side / 2 / moveSpeed) + 1;
const jumpSpeed = 680 / tickRate;
const climbSpeed = 445 / tickRate;

function approach(distance) {
  return Math.max(-moveSpeed, Math.min(moveSpeed, distance));
}

export class Physics {
  constructor(layout, powers = new Map()) {
    this.powers = powers;
    const { limit } = layout;
    const width = worldWidth(layout);
    this.engine = Engine.create({ positionIterations: 16 });
    this.engine.gravity.y = 1.8;

    // A standing player's center is at y = 0. Positive y points down.
    this.bridge = layout.bridge;
    this.relay = layout.relay;
    this.runnerId = null;
    this.resetTicks = 0;
    this.ink = 0;
    this.relayLocked = false;
    this.course = layout.course;
    this.courseTick = 0;
    this.offset = 0;
    this.movers = new Map();
    this.spawns = layout.spawns;
    this.stairsOpen = false;
    this.platforms = [];
    if (this.bridge || this.relay) {
      const { left, right, rise = 0 } = this.bridge ?? this.relay;
      this.platform(-width / 2, left + width / 2, -rise);
      this.platform(right, width / 2 - right, 0);
      if (this.relay?.split) {
        const { island, lower } = this.relay.split;
        this.platform(island.left, island.width, island.y);
        this.setRoute(lower);
      }
    } else if (this.course) {
      for (const { left, width, y, direction } of this.course.platforms) {
        const floor = this.platform(left, width, y, side / 2);
        if (direction) this.movers.set(floor, direction);
      }
    } else {
      this.platform(-width / 2, width, 0);
    }
    // Physical walls also stop players pushed by another box.
    const walls = [-1, 1].map(direction =>
      Bodies.rectangle(direction * (limit + side), 0, side, width, {
        isStatic: true,
        friction: 0,
      })
    );
    Composite.add(this.engine.world, walls);
    if (layout.puzzle) this.puzzle = new Puzzle(this, layout.puzzle);
  }

  addCar() {
    const carCategory = 2;
    this.car = Bodies.rectangle(car.x, 0, car.width, car.height, {
      friction: 0,
      frictionAir: 0.08,
      inertia: Infinity,
      mass: 1.2,
      collisionFilter: { category: carCategory },
    });
    // Stop only the car, leaving room to jump behind it and push it back.
    const stops = [-1, 1].map(sign =>
      Bodies.rectangle(sign * (lobby.limit - side), 0, side, side, {
        isStatic: true,
        collisionFilter: { mask: carCategory },
      })
    );
    Composite.add(this.engine.world, [this.car, ...stops]);
  }

  platform(left, width, y, depth = side * 5) {
    const floor = Bodies.rectangle(left + width / 2, y + side / 2 + depth / 2, width, depth, {
      isStatic: true,
      friction: 0,
    });
    Composite.add(this.engine.world, floor);
    this.platforms.push(floor);
    return floor;
  }

  movePlatforms() {
    let next;
    if (this.puzzle) {
      next = this.puzzle.ferryOffset();
    } else {
      const { travel, period } = this.course;
      const phase = ++this.courseTick * 2 * Math.PI / (period * tickRate);
      next = Math.round(travel * Math.sin(phase));
    }
    const delta = next - this.offset;
    for (const [floor, direction] of this.movers) {
      Body.translate(floor, { x: direction * delta, y: 0 });
    }
    this.offset = next;
    return delta;
  }

  stepUp(body, speed) {
    if (!speed || !this.isGrounded(body)) return;

    // Lift the leading corner before Matter treats a low riser as a wall.
    const edge = body.position.x + Math.sign(speed) * side / 2;
    for (const { bounds } of this.platforms) {
      const face = speed > 0 ? bounds.min.x : bounds.max.x;
      const distance = (face - edge) * Math.sign(speed);
      if (distance < -0.5 || distance > Math.abs(speed)) continue;

      const rise = body.position.y + side / 2 - bounds.min.y;
      if (rise > 0.5 && rise <= side / 3) {
        Body.translate(body, { x: 0, y: -rise });
        return;
      }
    }
  }

  spawn(x) {
    const body = Bodies.rectangle(x, -(this.bridge?.rise ?? 0), side, side, {
      friction: 0,
      frictionAir: 0,
      inertia: Infinity,
    });
    Composite.add(this.engine.world, body);
    return body;
  }

  remove(body) {
    Composite.remove(this.engine.world, body);
  }

  supportingBodies() {
    const supporting = new Set();
    for (const { isActive, collision } of this.engine.pairs.list) {
      const { bodyA, bodyB, normal } = collision;
      if (!isActive || bodyA.isStatic || bodyB.isStatic || Math.abs(normal.y) < 0.5) continue;
      supporting.add(normal.y > 0 ? bodyA : bodyB);
    }
    return supporting;
  }

  supportUnder(body) {
    if (body.velocity.y < -0.01) return;
    for (const { isActive, collision } of this.engine.pairs.list) {
      if (!isActive) continue;
      // Matter's normal points from body B toward body A.
      const { bodyA, bodyB, normal } = collision;
      if (bodyA === body && normal.y < -0.5) return bodyB;
      if (bodyB === body && normal.y > 0.5) return bodyA;
    }
  }

  isGrounded(body) {
    return Boolean(this.supportUnder(body));
  }

  jump(player) {
    const { body } = player;
    const support = this.supportUnder(body);
    if (support) {
      player.climb = null;
      player.headJump = Boolean(this.bridge && !support.isStatic);
      const launch = this.powers.get(player.id) === "Jumper" ? jumpSpeed * 1.25 : jumpSpeed;
      Body.setVelocity(body, { x: body.velocity.x, y: -launch });
    }
  }

  move(player, direction) {
    player.direction = direction;
    if (direction) {
      player.stepDirection = direction;
      player.stepTicks = minimumStepTicks;
    }
  }

  startClimb(player, direction) {
    const { body } = player;
    if (!direction || !this.isGrounded(body)) return;

    for (const { isActive, collision } of this.engine.pairs.list) {
      if (!isActive || Math.abs(collision.normal.x) < 0.5) continue;
      const { bodyA, bodyB } = collision;
      if (body !== bodyA && body !== bodyB) continue;
      const target = body === bodyA ? bodyB : bodyA;
      if (target === this.car || target === this.puzzle?.crate || target.isStatic || !this.isGrounded(target)) continue;
      if (Math.sign(target.position.x - body.position.x) !== direction) continue;

      player.climb = { target, direction };
      Body.setVelocity(body, { x: 0, y: -climbSpeed });
      return;
    }
  }

  step(players) {
    const delta = this.movers.size ? this.movePlatforms() : 0;
    for (const player of players) {
      const { body } = player;
      const direction = player.stepTicks > 0 ? player.stepDirection : player.direction;
      if (player.stepTicks > 0) player.stepTicks--;
      if (player.jumpHeld) this.jump(player);
      if (player.climb) {
        const { target, direction: climbDirection } = player.climb;
        if (this.isGrounded(body) || direction === -climbDirection ||
            !this.engine.world.bodies.includes(target)) {
          player.climb = null;
        }
      } else {
        this.startClimb(player, direction);
      }

      const x = body.position.x;
      const support = this.supportUnder(body);
      const grounded = Boolean(support);
      const ride = this.movers.get(support) ?? 0;
      if (player.headJump && grounded) player.headJump = false;
      const multiplier = player.headJump ? this.bridge.headJumpMultiplier : 1;
      // Sprint boosts running speed, not solo jump distance.
      const sprinting = grounded && this.powers.get(player.id) === "Sprinter";
      const stride = sprinting ? moveSpeed * 1.3 : moveSpeed;
      let speed = direction * stride * multiplier;
      if (player.climb) {
        // Rise alongside the box before moving over it, even if the key is released.
        const top = player.climb.target.position;
        speed = body.position.y <= top.y - side ? approach(top.x - x) : 0;
      } else if (!direction) {
        // Snap relative to the moving floor, not the stationary world grid.
        const localX = x - ride * (this.offset - delta);
        speed = approach(Math.round(localX / side) * side - localX);
      }
      this.stepUp(body, speed);
      Body.setVelocity(body, { x: speed + ride * delta, y: body.velocity.y });
    }
    Engine.update(this.engine, 1000 / tickRate);
    this.puzzle?.step(players, tickRate);
    if (this.relay && !this.relayLocked) this.updateRelay(players);
    if (this.bridge || this.course || this.relay) {
      const raised = this.bridge && this.updateBridge(players);
      this.respawnFalls(players, raised);
    }
  }

  removePlatform(floor) {
    this.remove(floor);
    this.platforms.splice(this.platforms.indexOf(floor), 1);
  }

  setRoute(platforms) {
    for (const floor of this.route ?? []) this.removePlatform(floor);
    this.route = platforms.map(({ left, width, y }) => this.platform(left, width, y, side / 2));
  }

  resetRelay() {
    if (this.inkFloor) this.removePlatform(this.inkFloor);
    this.inkFloor = null;
    this.ink = 0;
    this.runnerId = null;
    if (this.relay.split) {
      // Leave the gap empty long enough for both routes to drop their riders.
      this.setRoute([]);
      this.resetTicks = tickRate;
    }
  }

  updateRelay(players) {
    const { left, right, bell, height, finish, seconds, split } = this.relay;
    if (this.resetTicks) {
      if (--this.resetTicks === 0) this.setRoute(split.lower);
      return;
    }
    if (split && this.runnerId === null) {
      const runner = players.find(({ body }) => this.onPiston(body, split.piston));
      if (runner) {
        this.runnerId = runner.id;
        this.setRoute(split.upper);
      }
      return;
    }
    if (split && !players.some(player => player.id === this.runnerId && player.body.position.y <= side * 3)) {
      this.resetRelay();
      return;
    }
    if (!this.ink) {
      if (!split) {
        for (const player of players) {
          if (player.body.position.x >= right - side / 2) this.respawn(player, players);
        }
      }
      const rang = players.some(({ id, body }) =>
        this.powers.get(id) === "Jumper" && body.velocity.y < 0 &&
        Math.abs(body.position.x - bell) <= side && body.position.y <= -height
      );
      if (!rang) return;
      this.ink = Math.round(seconds * tickRate);
      const start = split ? split.island.left + split.island.width : left;
      this.inkFloor = this.platform(start, right - start, 0, side / 2);
      // Don't trap anyone already falling inside the newly drawn line.
      for (const player of players) {
        const { x, y } = player.body.position;
        if (x > start && x < right && y > 1) this.respawn(player, players);
      }
      return;
    }

    const finished = players.some(({ id, body }) =>
      (split ? id === this.runnerId : this.powers.get(id) === "Sprinter") && body.position.x >= finish &&
      this.isGrounded(body) && Math.abs(body.position.y) < 1
    );
    if (finished) {
      this.relayLocked = true;
      this.ink = 0;
      if (split) {
        // Let late teammates and respawns reach the middle after the race.
        for (const step of split.lower) {
          if (step.left < split.island.left) this.platform(step.left, step.width, step.y, side / 2);
        }
      }
    } else if (--this.ink === 0) {
      this.resetRelay();
    }
  }

  onPiston(body, piston) {
    const { x, y } = body.position;
    return Math.abs(x - piston.x) <= piston.width / 2 && Math.abs(y) < 1 && this.isGrounded(body);
  }

  updateBridge(players) {
    const { piston } = this.bridge;
    const pressed = !this.stairsOpen && players.some(({ body }) => this.onPiston(body, piston));
    if (pressed) {
      this.stairsOpen = true;
      for (const step of bridgeSteps(this.bridge)) {
        this.platform(step.left, step.width, step.y);
      }
    }

    return pressed;
  }

  respawnFalls(players, raised) {
    for (const player of players) {
      const { body } = player;
      const { x, y } = body.position;
      // Don't trap a falling teammate inside newly raised stairs.
      const insideSteps = raised && x > this.bridge.left && x < this.bridge.right &&
        y > -this.bridge.rise;
      const fell = y > side * 3;
      if (fell || insideSteps) {
        if (fell) player.deaths++;
        this.respawn(player, players);
      }
    }
  }

  respawn(player, players) {
    this.remove(player.body);
    const spawn = this.spawns.find(x => players.every(other =>
      other === player || Math.abs(other.body.position.x - x) >= side
    ));
    player.body = this.spawn(spawn ?? this.spawns[0]);
    player.headJump = false;
    player.climb = null;
  }
}
