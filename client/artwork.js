const files = import.meta.glob(["./art/*.svg", "!./art/player.svg"], {
  eager: true, import: "default", query: "?url",
});

export const artwork = {};

export function preloadArtwork() {
  return Object.entries(files).map(async ([path, url]) => {
    const name = path.split("/").pop().slice(0, -4);
    const image = new Image();
    image.src = url;
    await image.decode();
    artwork[name] = image;
  });
}
