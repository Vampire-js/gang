export const side = 44;
export const limit = 60 * side;
export const worldWidth = 2 * limit + side + 8;
export const maxNameLength = 16;
export const maxChatLength = 200;

export function validName(name) {
  return name.length <= maxNameLength && /\S/.test(name) && !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(name);
}
