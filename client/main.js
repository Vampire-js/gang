import Phaser from "phaser";
import "@fontsource/patrick-hand/latin-400.css";
import "@fontsource/caveat-brush/latin-400.css";
import { LobbyScene } from "./LobbyScene.js";
import { maxNameLength, validName } from "../world.js";

const help = document.querySelector("#help");
const guide = document.querySelector("#how-to-play");
help.hidden = false;
help.onclick = () => guide.showModal();
guide.onkeydown = guide.onkeyup = event => event.stopPropagation();

document.querySelector("#intro").addEventListener("close", () => {
  try {
    if (localStorage.getItem("gang:guideSeen")) return;
    localStorage.setItem("gang:guideSeen", "true");
  } catch {
    // Storage may be disabled; still show the guide for this visit.
  }
  guide.showModal();
}, { once: true });

const fullscreen = document.querySelector("#fullscreen");
fullscreen.hidden = !document.fullscreenEnabled;

function syncFullscreen() {
  const active = Boolean(document.fullscreenElement);
  fullscreen.setAttribute("aria-pressed", String(active));
  fullscreen.title = active ? "Exit fullscreen" : "Enter fullscreen";
  fullscreen.setAttribute("aria-label", fullscreen.title);
}

document.addEventListener("fullscreenchange", syncFullscreen);
fullscreen.addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    syncFullscreen();
  }
});

const entry = document.querySelector("#entry");
const nameInput = document.querySelector("#name");
nameInput.maxLength = maxNameLength;
nameInput.addEventListener("input", () => nameInput.setCustomValidity(""));

entry.onsubmit = event => {
  event.preventDefault();
  const name = nameInput.value.trim();
  if (!validName(name)) {
    nameInput.setCustomValidity(`Enter a name of 1 to ${maxNameLength} characters.`);
    nameInput.reportValidity();
    return;
  }

  entry.remove();
  document.querySelector("#status").hidden = false;
  document.querySelector(".controls").hidden = false;

  new Phaser.Game({
    type: Phaser.CANVAS,
    parent: "game",
    transparent: true,
    scale: { mode: Phaser.Scale.RESIZE },
    scene: new LobbyScene(name),
  });
};
