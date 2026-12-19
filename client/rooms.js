import { maxNameLength, validName } from "../world.js";
import { levels } from "../levels.js";

export function setupRooms(send, stopMoving) {
  const dialog = document.querySelector("#room-dialog");
  const form = document.querySelector("#room-form");
  const name = document.querySelector("#room-name");
  const code = document.querySelector("#room-id");
  const keypad = document.querySelector("#keypad");
  const error = document.querySelector("#room-error");
  const roomCode = document.querySelector("#room-code");
  const progress = document.querySelector("#progress");
  name.maxLength = maxNameLength;

  function open(creating) {
    stopMoving();
    form.reset();
    error.textContent = "";
    const title = creating ? "Create room" : "Join room";
    document.querySelector("#room-heading").textContent = title;
    form.querySelector("[type=submit]").textContent = title;
    name.disabled = !creating;
    code.disabled = creating;
    document.querySelector("#name-field").hidden = !creating;
    document.querySelector("#code-field").hidden = creating;
    keypad.hidden = creating;
    dialog.showModal();
    (creating ? name : code).focus();
  }

  document.querySelector("#create-room").onclick = () => open(true);
  document.querySelector("#join-room").onclick = () => open(false);
  document.querySelector("#cancel-room").onclick = () => dialog.close();
  document.querySelector("#leave-room").onclick = () => send("leave");
  document.querySelector("#copy-code").onclick = async () => {
    try {
      await navigator.clipboard.writeText(roomCode.textContent);
    } catch {
      window.getSelection().selectAllChildren(roomCode);
    }
  };

  // Let the dialog handle typing without forwarding keys to Phaser or chat.
  dialog.onkeydown = dialog.onkeyup = event => event.stopPropagation();
  code.oninput = () => {
    code.value = code.value.replace(/\D/g, "");
  };
  for (const key of ["1", "2", "3", "4", "5", "6", "7", "8", "9", "Clear", "0", "Delete"]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = key;
    button.onclick = () => {
      if (key === "Clear") code.value = "";
      else if (key === "Delete") code.value = code.value.slice(0, -1);
      else if (code.value.length < code.maxLength) code.value += key;
      code.focus();
    };
    keypad.append(button);
  }

  form.onsubmit = event => {
    event.preventDefault();
    if (!name.disabled && !validName(name.value.trim())) {
      error.textContent = "Enter a room name.";
      return;
    }
    send(name.disabled ? `enter:${code.value}` : `create:${name.value.trim()}`);
  };

  return {
    showError(message) {
      error.textContent = message;
    },
    update(room, players, myId) {
      document.querySelector("#rooms").hidden = !room;
      if (!room || room.code) dialog.close();
      if (!room) return;
      document.querySelector("#room-actions").hidden = Boolean(room.code);
      document.querySelector("#room-info").hidden = !room.code;
      if (!room.code) return;
      roomCode.textContent = room.code;
      document.querySelector("#room-title").textContent = room.name;
      if (room.level === null) {
        progress.textContent = "Waiting for a second player";
      } else if (!players.length) {
        progress.textContent = "Level complete!";
      } else if (!players.some(player => player.id === myId)) {
        progress.textContent = `Watching ${players[0].metadata.name}`;
      } else {
        progress.textContent = `${levels[room.level].name} · Reach the door on the right`;
      }
    },
  };
}
