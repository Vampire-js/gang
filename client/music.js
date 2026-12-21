import music from "./art/music/gang.mp3";

export const phrase = 12.8;
export const musicVolume = 0.15;
let songBuffer;

export async function loadTrack(output, url = music) {
  const audio = output.context;
  const source = audio.createBufferSource();
  if (url === music && songBuffer) {
    source.buffer = songBuffer;
  } else {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Could not load ${url}`);
    source.buffer = await audio.decodeAudioData(await response.arrayBuffer());
    if (url === music) songBuffer = source.buffer;
  }
  const gain = audio.createGain();
  source.connect(gain).connect(output);
  return { source, volume: gain.gain };
}

export function bindMute(output, muted = false) {
  const button = document.querySelector("#mute");
  button.hidden = false;
  function update() {
    output.gain.setTargetAtTime(muted ? 0 : 1, output.context.currentTime, 0.01);
    button.setAttribute("aria-pressed", String(muted));
    button.title = muted ? "Unmute music" : "Mute music";
    button.setAttribute("aria-label", button.title);
  }
  button.onclick = () => {
    muted = !muted;
    update();
  };
  update();
}

export async function startMusic(muted = false) {
  if (!window.AudioContext) return;
  const audio = new AudioContext();
  const output = audio.createGain();
  output.connect(audio.destination);
  const unlock = new AbortController();
  function resume() {
    audio.resume().then(() => unlock.abort());
  }
  if (audio.state !== "running") {
    for (const event of ["pointerdown", "click", "keydown"]) {
      window.addEventListener(event, resume, { signal: unlock.signal });
    }
    resume();
  }

  try {
    const song = await loadTrack(output);
    bindMute(output, muted);
    song.source.loop = true;
    song.source.loopEnd = phrase;
    song.volume.value = musicVolume;
    song.source.start();
  } catch (error) {
    unlock.abort();
    audio.close();
    console.warn("Music unavailable", error);
  }
}
