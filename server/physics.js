// Import Phaser's Matter modules directly so Node doesn't need a browser DOM.
import Engine from "phaser/src/physics/matter-js/lib/core/Engine.js";
import Bodies from "phaser/src/physics/matter-js/lib/factory/Bodies.js";
import Body from "phaser/src/physics/matter-js/lib/body/Body.js";
import Composite from "phaser/src/physics/matter-js/lib/body/Composite.js";
import { side, worldWidth } from "../world.js";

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
  constructor(layout) {
    const { limit } = layout;
    const width = worldWidth(layout);
    this.engine = Engine.create({ positionIterations: 16 });
    this.engine.gravity.y = 1.8;

    // A standing player's center is at y = 0. Positive y points down.
    const floor = Bodies.rectangle(0, side, width, side, {
      isStatic: true,
      friction: 0,
    });
    // Physical walls also stop players pushed by another box.
    const walls = [-1, 1].map(direction =>
      Bodies.rectangle(direction * (limit + side), 0, side, width, {
        isStatic: true,
        friction: 0,
      })
    );
    Composite.add(this.engine.world, [floor, ...walls]);
  }

  spawn(x) {
    const body = Bodies.rectangle(x, 0, side, side, {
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

  isGrounded(body) {
    if (body.velocity.y < -0.01) return false;
    return this.engine.pairs.list.some(({ isActive, collision }) => {
      if (!isActive) return false;
      // Matter's normal points from body B toward body A.
      const { bodyA, bodyB, normal } = collision;
      return (bodyA === body && normal.y < -0.5) ||
             (bodyB === body && normal.y > 0.5);
    });
  }

  jump(player) {
    const { body } = player;
    if (this.isGrounded(body)) {
      player.climb = null;
      Body.setVelocity(body, { x: body.velocity.x, y: -jumpSpeed });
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
      if (target.isStatic || !this.isGrounded(target)) continue;
      if (Math.sign(target.position.x - body.position.x) !== direction) continue;

      player.climb = { target, direction };
      Body.setVelocity(body, { x: 0, y: -climbSpeed });
      return;
    }
  }

  step(players) {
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
      let speed = direction * moveSpeed;
      if (player.climb) {
        // Rise alongside the box before moving over it, even if the key is released.
        const top = player.climb.target.position;
        speed = body.position.y <= top.y - side ? approach(top.x - x) : 0;
      } else if (!direction) {
        // On release, finish rolling onto the nearest flat face.
        speed = approach(Math.round(x / side) * side - x);
      }
      Body.setVelocity(body, { x: speed, y: body.velocity.y });
    }
    Engine.update(this.engine, 1000 / tickRate);
  }
}
