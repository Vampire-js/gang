import { maxChatLength } from "../world.js";

let toastTimer;

function dismissToast() {
  clearTimeout(toastTimer);
  document.querySelector("#chat-toast").hidden = true;
}

export function clearChat() {
  dismissToast();
  document.querySelector("#messages").replaceChildren();
  document.querySelector("#chat input").value = "";
  document.querySelector("#chat-hint").classList.remove("unread");
}

export function setupChat(send, stopMoving) {
  const panel = document.querySelector("#chat");
  const input = panel.querySelector("input");
  const log = panel.querySelector("[role=log]");
  const hint = document.querySelector("#chat-hint");
  const toast = document.querySelector("#chat-toast");
  input.maxLength = maxChatLength;

  function open() {
    stopMoving();
    dismissToast();
    panel.hidden = false;
    hint.classList.remove("unread");
    log.scrollTop = log.scrollHeight;
    input.focus();
  }

  hint.addEventListener("click", open);
  toast.addEventListener("click", open);
  document.addEventListener("pointerdown", event => {
    if (!panel.hidden && !panel.contains(event.target)) input.blur();
  }, true);
  log.addEventListener("mousedown", event => event.preventDefault());
  window.addEventListener("keydown", event => {
    if (panel.hidden && event.key === "/" && !event.repeat && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      open();
    }
  });

  // Keep Phaser's keyboard shortcuts from capturing letters and spaces.
  input.addEventListener("keydown", event => {
    event.stopPropagation();
    if (event.key === "Escape") {
      input.value = "";
      input.blur();
    }
  });
  input.addEventListener("keyup", event => event.stopPropagation());
  input.addEventListener("blur", () => {
    panel.hidden = true;
  });
  panel.addEventListener("submit", event => {
    event.preventDefault();
    const text = input.value.trim();
    if (text && !send(text)) return;
    input.value = "";
  });

  return function receiveChat({ senderId, name, text }, myId) {
    const line = document.createElement("div");
    const sender = document.createElement("strong");
    sender.textContent = `${name}: `;
    line.append(sender, text);
    log.append(line);
    if (log.childElementCount > 50) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
    if (!panel.hidden || senderId === myId) return;
    hint.classList.add("unread");
    toast.textContent = line.textContent;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(dismissToast, 4000);
  };
}
