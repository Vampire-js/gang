export function connectLobby(name, onState, onChat, onRoomError) {
  const status = document.querySelector("#status");
  const protocol = location.protocol === "https:" ? "wss" : "ws";
  let socket;
  let myId;
  let direction = 0;
  let jumpHeld = false;

  function send(input) {
    if (socket.readyState === WebSocket.OPEN) socket.send(input);
  }

  function connect() {
    const players = new Map();
    let room;
    socket = new WebSocket(`${protocol}://${location.host}/lobby`);
    socket.onopen = () => {
      send(`join:${name}`);
      send(String(direction));
      if (jumpHeld) send("jump");
    };
    socket.onmessage = event => {
      const message = JSON.parse(event.data);
      if (message.type === "roomError") {
        onRoomError(message.error);
        return;
      }
      if (message.type === "chat") {
        onChat(message, myId);
        return;
      }
      if (message.id) {
        myId = message.id;
        return;
      }
      if (message.snapshot) {
        players.clear();
        room = message.room;
      }
      for (const id of message.removed ?? []) players.delete(id);
      for (const patch of message.players ?? []) {
        players.set(patch.id, { ...players.get(patch.id), ...patch });
      }
      const count = players.size;
      if (count !== room.count) {
        status.textContent = `${count} player${count === 1 ? "" : "s"}`;
      }
      if (message.room || count !== room.count) {
        room = { ...room, ...message.room, count, members: [...players.values()] };
      }
      const active = [...players.values()].filter(player => player.x !== null);
      onState(room, active, myId);
    };
    socket.onclose = () => {
      status.textContent = "Reconnecting...";
      onState(null, [], myId);
      setTimeout(connect, 1000);
    };
  }

  connect();
  return {
    send,
    chat(text) {
      if (socket.readyState !== WebSocket.OPEN) return false;
      send(`chat:${text}`);
      return true;
    },
    move(value) {
      direction = value;
      send(String(value));
    },
    setJumpHeld(held) {
      jumpHeld = held;
      send(held ? "jump" : "releaseJump");
    },
  };
}
