import { side } from "./world.js";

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
];

export function bridgeSteps({ left, right, rise, steps }) {
  const width = (right - left) / steps;
  return Array.from({ length: steps }, (_, i) => ({
    left: left + i * width,
    width,
    y: -rise + (i + 1) * rise / steps,
  }));
}
