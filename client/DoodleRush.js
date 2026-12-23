export class DoodleRush {
  constructor(send) {
    this.dialog = document.querySelector("#rush");
    this.canvas = this.dialog.querySelector("canvas");
    this.ctx = this.canvas.getContext("2d");
    this.prompt = document.querySelector("#rush-prompt");
    this.time = document.querySelector("#rush-time");
    this.form = document.querySelector("#rush-form");
    this.input = this.form.querySelector("input");
    this.erase = document.querySelector("#rush-erase");
    this.send = send;
    this.points = [];

    this.dialog.onkeydown = this.dialog.onkeyup = event => event.stopPropagation();
    this.dialog.oncancel = event => {
      event.preventDefault();
      send("leave");
    };
    document.querySelector("#rush-leave").onclick = () => send("leave");
    this.erase.onclick = () => {
      this.stopStroke();
      send("erase");
    };
    this.form.onsubmit = event => {
      event.preventDefault();
      send(`guess:${this.input.value}`);
      this.input.value = "";
      this.input.focus();
    };
    this.canvas.onpointerdown = event => {
      if (!this.drawing || this.full || event.button !== 0 || this.pointer != null) return;
      this.pointer = event.pointerId;
      this.canvas.setPointerCapture(this.pointer);
      this.trace(event);
    };
    this.canvas.onpointermove = event => {
      if (event.pointerId === this.pointer) this.trace(event);
    };
    this.canvas.onlostpointercapture = event => {
      if (this.pointer !== event.pointerId) return;
      this.flush();
      this.points = [];
      this.pointer = null;
    };
  }

  trace(event) {
    const rect = this.canvas.getBoundingClientRect();
    const x = Math.round((event.clientX - rect.left) * this.canvas.width / rect.width);
    const y = Math.round((event.clientY - rect.top) * this.canvas.height / rect.height);
    if (x < 0 || y < 0 || x > this.canvas.width || y > this.canvas.height) return;
    this.points.push(x, y);
    this.batchPending = true;
    this.paint(this.points.slice(-4));
    if (this.points.length >= 64) this.flush();
    else this.batch ??= setTimeout(() => this.flush(), 40);
  }

  flush() {
    clearTimeout(this.batch);
    this.batch = null;
    if (!this.points.length || !this.batchPending) return;
    this.batchPending = false;
    this.send(`stroke:${this.points.join(",")}`);
    this.points = this.points.slice(-2);
  }

  paint(points) {
    const ctx = this.ctx;
    ctx.strokeStyle = ctx.fillStyle = "#34322e";
    ctx.lineWidth = 5;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.arc(points[0], points[1], 2.5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.stroke();
  }

  stopStroke() {
    clearTimeout(this.batch);
    this.batch = null;
    this.points = [];
    this.batchPending = false;
    this.pointer = null;
  }

  receive(message, myId) {
    if (message.full) {
      this.full = true;
      this.stopStroke();
      this.prompt.textContent = "Page full! Clear your drawing to continue.";
      return;
    }
    if (message.strokes) {
      for (const points of message.strokes) this.paint(points);
      return;
    }
    if (message.miss) {
      this.prompt.textContent = `Not "${message.miss}". Try again!`;
      return;
    }
    if (message.erase || this.round !== message.round || message.phase === "waiting") {
      this.full = false;
      this.stopStroke();
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.input.value = "";
    }
    if (message.erase) {
      if (this.drawing) this.prompt.textContent = `Your turn! Draw: ${this.word}`;
      return;
    }
    if (!this.dialog.open) this.dialog.showModal();
    this.round = message.round;
    const me = message.scores.find(player => player.id === myId);
    const drawer = message.scores.find(player => player.id === message.drawer);
    this.drawing = message.phase === "drawing" && me === drawer;
    if (!this.drawing) this.stopStroke();
    this.erase.hidden = !this.drawing;
    this.form.hidden = message.phase !== "drawing" || this.drawing || Boolean(me.points);
    if (message.phase === "waiting") {
      this.prompt.textContent = `Waiting for 3 players (${message.scores.length}/3)`;
    } else if (message.phase === "reveal") {
      const result = me.points ? ` +${me.points} points!` : "";
      this.prompt.textContent = `The word was ${message.word}!${result} Next round soon...`;
    } else if (this.drawing) {
      this.word = message.word;
      if (!this.full) this.prompt.textContent = `Your turn! Draw: ${message.word}`;
    } else {
      this.prompt.textContent = me.points ? `You got it! +${me.points}` : `${drawer.name} is drawing. Guess fast!`;
    }
    const rows = message.scores.map(player => {
      const row = document.createElement("li");
      row.classList.toggle("me", player === me);
      row.textContent = `${player.name}: ${player.score}${player.points ? " ✓" : ""}`;
      return row;
    });
    document.querySelector("#rush-scores").replaceChildren(...rows);
    clearInterval(this.timer);
    const deadline = performance.now() + message.remaining;
    const countdown = () => {
      this.time.textContent = message.remaining ? `${Math.max(0, Math.ceil((deadline - performance.now()) / 1000))}s` : "";
    };
    countdown();
    if (message.remaining) this.timer = setInterval(countdown, 250);
  }

  close() {
    this.dialog.close();
    this.stopStroke();
    this.round = null;
    clearInterval(this.timer);
  }
}
