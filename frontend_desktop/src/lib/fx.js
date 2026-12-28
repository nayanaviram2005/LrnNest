// Optional arcade effects: square-wave bleeps and a burst of pixel confetti.
// Off until the person turns them on; nothing is downloaded or loaded up front.
const KEY = 'fx';

export const fxEnabled = () => localStorage.getItem(KEY) === 'on';
export const setFxEnabled = (on) => localStorage.setItem(KEY, on ? 'on' : 'off');

// [frequency in Hz, length in seconds]
const TUNES = {
  click: [[660, 0.05]],
  coin: [[988, 0.07], [1319, 0.18]],
  correct: [[523, 0.08], [659, 0.08], [784, 0.14]],
  wrong: [[196, 0.12], [147, 0.22]],
  fanfare: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.28]]
};

let audio;
export function play(name) {
  if (!fxEnabled()) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio = audio || new Ctx();
  if (audio.state === 'suspended') audio.resume();
  let at = audio.currentTime;
  TUNES[name].forEach(([frequency, length]) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'square';
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.04, at); // square waves are loud
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + length);
    at += length;
  });
}

const CONFETTI = ['#ffc145', '#ff6f61', '#39c98a', '#62c6f2', '#8a74f5'];

/** Show "+N" and throw pixels, then clean up. */
export function celebrate(points) {
  if (!fxEnabled() || !(points > 0)) return;
  play('coin');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'fx-layer';
  layer.setAttribute('aria-hidden', 'true');
  const label = document.createElement('b');
  label.textContent = `+${points}`;
  layer.append(label);
  for (let i = 0; i < 28; i += 1) {
    const bit = document.createElement('i');
    const angle = (i / 28) * Math.PI * 2;
    const reach = 90 + (i % 4) * 40;
    bit.style.background = CONFETTI[i % CONFETTI.length];
    bit.style.setProperty('--x', `${Math.round(Math.cos(angle) * reach)}px`);
    bit.style.setProperty('--y', `${Math.round(Math.sin(angle) * reach + 60)}px`);
    layer.append(bit);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 1300);
}
