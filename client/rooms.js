import { maxNameLength, minPlayers, roomSize, validName } from "../world.js";
import { levels } from "../levels.js";
import { updateLevelTitle } from "./levelTitle.js";
import jumper from "./art/springy.svg";
import sprinter from "./art/sprinter.svg";

const powers = {
  Jumper: { art: jumper, description: "Your springs let you jump higher and clear wider gaps." },
  Sprinter: { art: sprinter, description: "Run 30% faster while your feet are on the ground." },
};

export function setupRooms(send, stopMoving) {
  const dialog = document.querySelector("#room-dialog");
  const form = document.querySelector("#room-form");
  const menu = document.querySelector("#room-menu");
  const openRooms = document.querySelector("#open-rooms");
  const randomRoom = document.querySelector("#random-room");
  const queueStatus = document.querySelector("#queue-status");
  const cancelQueue = document.querySelector("#cancel-queue");
  const name = document.querySelector("#room-name");
  const code = document.querySelector("#room-id");
  const keypad = document.querySelector("#keypad");
  const error = document.querySelector("#room-error");
  const roomCode = document.querySelector("#room-code");
  const progress = document.querySelector("#progress");
  const roster = document.querySelector("#roster");
  const members = document.querySelector("#members");
  const start = document.querySelector("#start-game");
  const picker = document.querySelector("#level-picker");
  const chapters = document.querySelector("#chapter-index");
  const chapter = document.querySelector("#last-bench");
  const levelList = document.querySelector("#level-list");
  const heading = document.querySelector("#level-heading");
  const results = document.querySelector("#results");
  const next = document.querySelector("#next-level");
  const reveal = document.querySelector("#power-reveal");
  let assignedPower;
  reveal.onclick = () => reveal.close();
  reveal.onkeyup = event => event.stopPropagation();
  reveal.onkeydown = event => {
    event.stopPropagation();
    if (event.key === "Enter" && !event.repeat) {
      event.preventDefault();
      reveal.close();
    }
  };

  function updatePower(member) {
    if (member?.power === assignedPower) return;
    assignedPower = member?.power;
    if (!assignedPower) {
      reveal.close();
      return;
    }
    const { art, description } = powers[assignedPower];
    document.querySelector("#power-player").textContent = member.name;
    reveal.querySelector("img").src = art;
    document.querySelector("#power-name").textContent = assignedPower;
    document.querySelector("#power-description").textContent = description;
    stopMoving();
    reveal.showModal();
  }

  name.maxLength = maxNameLength;

  function showIndex() {
    heading.textContent = "Index";
    chapters.hidden = false;
    levelList.hidden = true;
  }

  start.onclick = () => {
    stopMoving();
    showIndex();
    picker.showModal();
  };
  chapter.onclick = () => {
    heading.textContent = "The Last Bench";
    chapters.hidden = true;
    levelList.hidden = false;
    levelList.firstElementChild.focus();
  };
  picker.onkeydown = picker.onkeyup = event => event.stopPropagation();
  document.querySelector("#cancel-level").onclick = () => {
    if (levelList.hidden) return picker.close();
    showIndex();
    chapter.focus();
  };
  levels.forEach((_, index) => {
    const button = document.createElement("button");
    button.textContent = String(index + 1);
    button.onclick = () => send(`start:${index}`);
    levelList.append(button);
  });

  function updateResults(room, myId) {
    results.hidden = !room?.results;
    if (results.hidden) return;
    roster.scrollTop = 0;
    document.querySelector("#result-heading").textContent = `Level ${room.level + 1} complete!`;
    const scores = document.querySelector("#scores");
    scores.replaceChildren();
    for (const { id, name, deaths } of room.results) {
      const row = scores.insertRow();
      row.insertCell().textContent = name + (id === myId ? " (you)" : "");
      row.insertCell().textContent = deaths;
    }
    next.hidden = myId !== room.hostId || !levels[room.level + 1];
    next.onclick = () => send(`start:${room.level + 1}`);
  }

  function updateRoster(room, myId) {
    const isHost = myId === room.hostId;
    document.querySelector("#member-count").textContent = `${room.count}/${roomSize}`;
    members.replaceChildren();
    for (const member of room.members) {
      const row = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = member.name + (member.id === myId ? " (you)" : "");
      const power = document.createElement("small");
      power.textContent = member.power;
      name.append(document.createElement("br"), power);
      row.append(name);
      if (member.id === room.hostId) {
        const badge = document.createElement("small");
        badge.textContent = "Host";
        row.append(badge);
      } else if (isHost) {
        const kick = document.createElement("button");
        kick.textContent = "Kick";
        kick.setAttribute("aria-label", `Kick ${member.name}`);
        kick.onclick = () => send(`kick:${member.id}`);
        row.append(kick);
      }
      members.append(row);
    }
    start.hidden = !isHost;
    start.disabled = room.count < minPlayers;
    start.textContent = room.results ? "Pick a level" : "Start";
  }

  function showMenu() {
    stopMoving();
    document.querySelector("#room-heading").textContent = "Rooms";
    menu.hidden = false;
    form.hidden = true;
    if (!dialog.open) dialog.showModal();
    document.querySelector("#create-room").focus();
  }

  function updateQueue(count) {
    openRooms.hidden = count > 0;
    queueStatus.hidden = cancelQueue.hidden = !count;
    queueStatus.textContent = count > 1 ? `${count}/${roomSize} · Matching...` : "Waiting for players...";
  }

  function open(creating) {
    menu.hidden = true;
    form.hidden = false;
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
    randomRoom.hidden = creating;
    (creating ? name : code).focus();
  }

  document.querySelector("#create-room").onclick = () => open(true);
  document.querySelector("#join-room").onclick = () => open(false);
  openRooms.onclick = showMenu;
  document.querySelector("#close-rooms").onclick = () => dialog.close();
  document.querySelector("#cancel-room").onclick = showMenu;
  randomRoom.onclick = () => {
    send("queue");
    dialog.close();
  };
  cancelQueue.onclick = () => send("cancelQueue");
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
    updateQueue,
    showError(message) {
      error.textContent = message;
    },
    update(room, players, myId) {
      updateLevelTitle(room?.level);
      picker.close();
      updateResults(room, myId);
      roster.hidden = !room?.code || (room.level !== null && players.length > 0);
      if (!roster.hidden) updateRoster(room, myId);
      document.querySelector("#rooms").hidden = !room;
      if (!room || room.code) {
        dialog.close();
        updateQueue(0);
      }
      updatePower(room?.members.find(member => member.id === myId));
      if (!room) return;
      document.querySelector("#room-actions").hidden = Boolean(room.code);
      document.querySelector("#room-info").hidden = !room.code;
      if (!room.code) return;
      roomCode.textContent = room.code;
      document.querySelector("#room-title").textContent = room.name;
      if (room.level === null) {
        if (room.count < minPlayers) progress.textContent = "Waiting for a second player";
        else progress.textContent = myId === room.hostId ? "Ready to start" : "Waiting for the host";
      } else if (!players.length) {
        progress.textContent = `Level ${room.level + 1} complete!`;
      } else if (!players.some(player => player.id === myId)) {
        progress.textContent = `Watching ${players[0].name}`;
      } else {
        progress.textContent = "";
      }
    },
  };
}
