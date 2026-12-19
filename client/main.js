import Phaser from "phaser";
import { LobbyScene } from "./LobbyScene.js";
import { maxNameLength, validName } from "../world.js";

const entry = document.querySelector("#entry");
const nameInput = document.querySelector("#name");
nameInput.maxLength = maxNameLength;
nameInput.addEventListener("input", () => nameInput.setCustomValidity(""));

entry.addEventListener("submit", event => {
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
});
