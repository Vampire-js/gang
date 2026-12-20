export function setupDebug(status, getFps, probe) {
  const panel = document.querySelector("#debug");
  const encoder = new TextEncoder();
  let timer;
  let started, sent, ping, server;
  let bytes, updates;
  const differences = [];

  function reset() {
    started = performance.now();
    sent = ping = server = null;
    bytes = updates = 0;
    differences.length = 0;
  }

  function receive(message, raw) {
    if (panel.hidden) return;
    if (message.type === "stats") {
      if (sent === null) return;
      const elapsed = performance.now() - sent;
      if (ping !== null) {
        differences.push(Math.abs(elapsed - ping));
        if (differences.length > 10) differences.shift();
      }
      ping = elapsed;
      sent = null;
      server = message.stats;
      return;
    }
    bytes += encoder.encode(raw).length;
    if (message.room || message.players || message.removed) updates++;
  }

  function refresh() {
    const now = performance.now();
    const seconds = (now - started) / 1000;
    const jitter = differences.reduce((sum, value) => sum + value, 0) / differences.length;
    const waiting = sent !== null && now - sent >= 1000;
    const latency = waiting ? `>${Math.floor(now - sent)}` : ping?.toFixed(0) ?? "--";
    panel.textContent = [
      `FPS          ${Math.round(getFps())}`,
      `Ping         ${latency} ms`,
      `Jitter       ${differences.length ? jitter.toFixed(1) : "--"} ms`,
      `Server tick  ${server?.average.toFixed(2) ?? "--"} ms`,
      `Peak tick    ${server?.peak.toFixed(2) ?? "--"} ms`,
      `Tick rate    ${server?.hz.toFixed(1) ?? "--"} Hz`,
      `Updates/s    ${seconds ? Math.round(updates / seconds) : 0}`,
      `Download     ${seconds ? (bytes / seconds / 1000).toFixed(1) : 0} KB/s`,
    ].join("\n");
    started = now;
    bytes = updates = 0;
    if (sent === null && probe()) sent = now;
  }

  function toggle() {
    panel.hidden = !panel.hidden;
    status.setAttribute("aria-expanded", String(!panel.hidden));
    clearInterval(timer);
    if (panel.hidden) return;
    reset();
    refresh();
    timer = setInterval(refresh, 1000);
  }

  status.onclick = toggle;
  window.addEventListener("keydown", event => {
    if (event.key !== "F3") return;
    event.preventDefault();
    if (!event.repeat) toggle();
  });
  return { receive, reset };
}
