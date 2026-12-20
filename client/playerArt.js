import playerSvg from "./art/player.svg?raw";
import jumperSvg from "./art/springy.svg?raw";
import sprinterSvg from "./art/sprinter.svg?raw";

function loadLayers(loader, key, layers, viewBox) {
  const paths = layers.map(layer => layer.outerHTML).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="183" height="183"
    viewBox="${viewBox}">${paths}</svg>`;
  loader.image(key, `data:image/svg+xml;base64,${btoa(svg)}`);
}

export function loadPlayerFace(loader) {
  const designs = { normal: playerSvg, Jumper: jumperSvg, Sprinter: sprinterSvg };
  for (const [key, source] of Object.entries(designs)) {
    const artwork = new DOMParser().parseFromString(source, "image/svg+xml");
    // Each export starts with the same embedded 183px square, then eyes and pupils.
    const [box, left, right, pupilL, pupilR, ...springs] = artwork.querySelectorAll("svg > g");
    const { e: x, f: y } = box.transform.baseVal.consolidate().matrix;
    const crop = `${x} ${y} 183 183`;
    loadLayers(loader, `${key}-eyes`, [left, right], crop);
    loadLayers(loader, `${key}-pupils`, [pupilL, pupilR], crop);
    if (springs.length) loadLayers(loader, "springs", springs, `${x} ${y - 91.5} 183 183`);
  }
}
