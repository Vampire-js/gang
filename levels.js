import { side } from "./world.js";

// Coordinates are relative to the floor center. Rooms play these in order.
export const levels = [
  {
    name: "First steps",
    limit: 15 * side,
    spawns: [-12 * side, -10 * side],
    door: { x: 14 * side, width: 64, height: 96 },
  },
];
