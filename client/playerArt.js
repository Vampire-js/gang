import playerSvg from "./art/player.svg?raw";

export function loadPlayerFace(loader) {
  const artwork = new DOMParser().parseFromString(playerSvg, "image/svg+xml");
  // Keep the original paths, cropping away the export margin and embedded square.
  const [leftEye, rightEye, leftPupil, rightPupil] = artwork.querySelectorAll("svg > g[stroke-linecap]");
  for (const [name, layers] of [["eyes", [leftEye, rightEye]], ["pupils", [leftPupil, rightPupil]]]) {
    const paths = layers.map(layer => layer.outerHTML).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="183" height="183"
      viewBox="10 10 183 183">${paths}</svg>`;
    loader.image(name, `data:image/svg+xml;base64,${btoa(svg)}`);
  }
}
