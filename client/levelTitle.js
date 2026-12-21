const digits = [
  "M13 4C1 1 0 34 10 34C21 34 24 3 12 4",
  "M4 12L14 4L10 34",
  "M3 12C10 -4 28 4 15 19L2 33L19 32",
  "M4 9C18 -4 27 11 10 18C27 16 18 41 2 31",
  "M13 4L2 23L20 22M16 12L13 34",
  "M20 4L7 5L4 18C22 8 22 37 3 33",
  "M18 4C4 8 -3 35 10 34C22 33 22 10 5 21",
  "M3 6L20 4Q10 19 6 34",
  "M12 18C-5 9 15 -2 19 7C23 17 0 20 3 30C7 41 30 29 12 18",
  "M18 11C19 -3 0 5 4 16Q8 24 18 11Q15 28 5 34",
];

const title = document.querySelector("#level-title");
const number = document.querySelector("#level-number");

function drawNumber(value) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${value.length * 23} 38`);
  svg.style.width = `${value.length * 0.5}em`;
  for (const [index, digit] of [...value].entries()) {
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", digits[digit]);
    path.setAttribute("transform", `translate(${index * 23} 0)`);
    path.setAttribute("pathLength", "1");
    path.style.setProperty("--delay", `${index * 300}ms`);
    svg.append(path);
  }
  return svg;
}

let current;
export function updateLevelTitle(index) {
  if (index === current) return;
  title.hidden = index == null;
  number.replaceChildren();
  if (!title.hidden) {
    title.setAttribute("aria-label", `Level ${index + 1}`);
    if (current != null) {
      const previous = drawNumber(String(current + 1));
      const graphite = previous.cloneNode(true);
      graphite.classList.add("graphite");
      previous.classList.add("erased");
      number.append(previous, graphite);
    }
    number.append(drawNumber(String(index + 1)));
  }
  current = index;
}
