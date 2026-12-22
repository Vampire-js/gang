import { side } from "./world.js";

function tile(left, width, y, direction = 0) {
  return { left: left * side, width: width * side, y: y * side, direction };
}

function puzzle(limit, spawns, door, platforms, rules) {
  return {
    limit: limit * side,
    spawns: spawns.map(x => x * side),
    course: { platforms },
    door: { x: door * side, width: 64, height: 96 },
    puzzle: { bells: [], plates: [], bridges: [], ...rules },
  };
}

function plate(x, y = 0, cargo = false) {
  return { x: x * side, y: y * side, width: 2 * side, cargo };
}

function bell(x, height) {
  return { x: x * side, height: height * side };
}

// Coordinates are relative to the floor center. Array order sets the level number.
export const levels = [
  {
    limit: 15 * side,
    spawns: [-12, -10, -8, -6, -4].map(x => x * side),
    door: { x: 14 * side, width: 64, height: 96 },
  },
  {
    limit: 12 * side,
    spawns: [-8, -3, -5, -10, -12].map(x => x * side),
    bridge: {
      left: -3 * side,
      right: 3 * side,
      rise: side,
      steps: 4,
      headJumpMultiplier: 1.35,
      piston: { x: 6 * side, width: 72 },
    },
    door: { x: 11 * side, width: 64, height: 96 },
  },
  {
    limit: 29 * side,
    spawns: [-21, -23, -25, -27, -29].map(x => x * side),
    course: {
      travel: 1.5 * side,
      period: 4,
      platforms: [
        { left: -30, width: 12, y: 0 },
        { left: -15, width: 3, y: -1 },
        { left: -9, width: 3, y: -1, direction: 1 },
        { left: -3, width: 3, y: -2 },
        { left: 3, width: 2, y: -1 },
        { left: 8, width: 3, y: -1, direction: -1 },
        { left: 14, width: 2, y: -2 },
        { left: 19, width: 11, y: 0 },
      ].map(({ left, width, y, direction = 0 }) => ({
        left: left * side, width: width * side, y: y * side, direction,
      })),
    },
    door: { x: 28 * side, width: 64, height: 96 },
  },
  {
    limit: 19 * side,
    spawns: [-12, -9, -14, -16, -18].map(x => x * side),
    relay: {
      bell: -11 * side,
      height: 3.75 * side,
      left: -7 * side,
      right: 7 * side,
      finish: 7.5 * side,
      seconds: 2.3,
    },
    door: { x: 18 * side, width: 64, height: 96 },
  },
  {
    limit: 22 * side,
    spawns: [-13, -15, -17, -19, -21].map(x => x * side),
    relay: {
      left: -12 * side,
      right: 12 * side,
      bell: -9 * side,
      height: 9.75 * side,
      finish: 12.5 * side,
      seconds: 2,
      split: {
        piston: { x: 0, width: 2 * side },
        island: { left: -2 * side, width: 4 * side, y: 0 },
        lower: [
          { left: -9 * side, width: 4 * side, y: -side },
          { left: 5 * side, width: 4 * side, y: -side },
        ],
        upper: [
          { left: -20 * side, width: 3 * side, y: -2 * side },
          { left: -14 * side, width: 3 * side, y: -4 * side },
          { left: -10 * side, width: 26 * side, y: -6 * side },
        ],
      },
    },
    door: { x: 20 * side, width: 64, height: 96 },
  },
  // 6: The counterweight doubles as a launch pad for the high switch.
  puzzle(22, [-13, -15, -17, -19, -21], 20, [
    tile(-23, 21, 0), tile(-6, 3, -5), tile(10, 13, 0),
  ], {
    type: "counterweight", crate: -11 * side,
    goal: "Three plates at once",
    plates: [plate(-8, 0, true), plate(-17), plate(-4.5, -5)],
    bridges: [tile(-2, 12, 0)],
  }),
  // 7: Split up and time two jumps. The exit is back at the start.
  puzzle(22, [-2, 2, -4, 4, 0], 0, [
    tile(-6, 12, 0), tile(-11, 2, -2), tile(-17, 2, -1), tile(-23, 3, -3),
    tile(9, 2, -1), tile(14, 2, -3), tile(20, 3, -2),
  ], {
    type: "duet", seconds: 0.55,
    goal: "Two bells, one beat",
    bells: [bell(-21, 5.5), bell(21, 4.5)],
  }),
  // 8: A player on shore drives the ferry; the passenger builds the return path.
  puzzle(24, [-14, -16, -18, -20, -22], 23, [
    tile(-25, 14, 0), tile(-9, 3, -1, 1), tile(11, 14, 0),
    tile(15, 2, -2), tile(20, 3, -4),
  ], {
    type: "ferry", travel: 15 * side,
    goal: "Hold to sail",
    plates: [plate(-19), plate(21, -4)],
    bridges: [tile(-11, 22, 0)],
  }),
  // 9: Deliver the crate, not the runner, before the ink dries.
  puzzle(22, [-12, -15, -17, -19, -21], 20, [
    tile(-23, 17, 0), tile(6, 17, 0),
  ], {
    type: "cargo", crate: -9 * side, seconds: 2.85,
    goal: "Deliver the crate",
    bells: [bell(-17, 3.8)], plates: [plate(9, 0, true)],
    bridges: [tile(-6, 12, 0)],
  }),
  // 10: The bell trades the approach bridge for two short-lived stepping stones.
  puzzle(30, [-20, -22, -24, -26, -28], 28, [
    tile(-31, 18, 0), tile(-4, 8, 0), tile(20, 11, 0),
  ], {
    type: "switchback", crate: -18 * side, seconds: 3.7,
    goal: "Trade bridges",
    plates: [plate(-15, 0, true), plate(22)],
    bells: [bell(-2, 3.8)],
    bridges: [tile(-13, 9, 0), tile(7, 3, -2), tile(14, 3, -1)],
  }),
];

export function bridgeSteps({ left, right, rise, steps }) {
  const width = (right - left) / steps;
  return Array.from({ length: steps }, (_, i) => ({
    left: left + i * width,
    width,
    y: -rise + (i + 1) * rise / steps,
  }));
}

export function bridgeVisible(type, index, pressed, timed, solved) {
  if (solved) return true;
  if (type === "cargo") return timed;
  if (type === "switchback") return index === 0 ? Boolean(pressed & 1) && !timed : timed;
  return false;
}
