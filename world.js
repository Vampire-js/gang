export const side = 44;
export const lobby = { limit: 60 * side };
export const doodleLifetime = 4000;
export const doodleRushEnabled = false;
export const car = { x: 5 * side, width: 2 * side, height: side };
export const minPlayers = 2;
export const roomSize = 5;

export function worldWidth(layout) {
  return 2 * layout.limit + side + 8;
}
export const maxNameLength = 16;
export const maxChatLength = 200;

export function validName(name) {
  return name.length <= maxNameLength && /\S/.test(name) && !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(name);
}
