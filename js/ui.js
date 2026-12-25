// Kleine Bausteine, die mehrere Ansichten teilen.
import { numOf, label, longLabel, colorOf, value } from './darts.js';
import { prefs } from './store.js';

/** Baut ein Element aus HTML. Alle Texte stammen aus dem Code. Eingaben (Namen) nur über textContent einsetzen. */
export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export const chip = (id) => `<span class="chip k-${colorOf(id)}${numOf(id) === 25 ? ' chip-bull' : ''}" aria-label="${longLabel(id)}">${label(id)}</span>`;

/** Weg als Chips, darunter jeweils der Rest danach. */
export function wayMarkup(rest, way) {
  let left = rest;
  const steps = way.map((id) => {
    left -= value(id);
    return `<li>${chip(id)}<small>${left === 0 ? 'aus' : `${left} Rest`}</small></li>`;
  });
  return `<ol class="way">${steps.join('')}</ol>`;
}

const DART = '<svg class="pip" viewBox="0 0 12 28" aria-hidden="true"><path d="M6 27V17"/><path d="M4.6 9h2.8v9H4.6z"/><path d="M6 10L1 5.5V.8L6 3.6 11 .8v4.7z"/></svg>';

/** Drei Darts als Wertung. */
export function pips(n) {
  return `<span class="pips" role="img" aria-label="${n} von 3 Darts">${[1, 2, 3].map((i) => DART.replace('pip"', `pip${i <= n ? ' on' : ''}"`)).join('')}</span>`;
}

/** 3.5 -> „3,5 s“, 4 -> „4 s“ */
export const seconds = (s) => `${s.toFixed(1).replace('.0', '').replace('.', ',')} s`;

/** 1240 -> „1.240“ */
export const thousands = (n) => n.toLocaleString('de-DE', { useGrouping: 'always' });

/** „1 Punkt“, „20 Punkte“, im Dativ „20 Punkten“ */
export const pointWord = (n, many = 'Punkte') => `${thousands(n)} ${n === 1 ? 'Punkt' : many}`;

export const ICONS = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4.5L7.5 12l7.5 7.5"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 5.5l13 13M18.5 5.5l-13 13"/></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/></svg>',
  undo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5.5H20v13H9L3 12z"/><path d="M12 9.5l5 5M17 9.5l-5 5"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"/></svg>',
  train: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.6"/><circle cx="12" cy="12" r=".8"/></svg>',
  book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h4M11 6h9M4 12h4M11 12h9M4 18h4M11 18h9"/></svg>',
  chart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 20v-6M12 20V9M19 20V4"/></svg>',
};

/** Kopfzeile einer Unterseite. */
export function topbar(title, back) {
  return `<header class="topbar"><a class="icon-btn" href="${back}" aria-label="Zurück">${ICONS.back}</a><span class="topbar-title">${title}</span></header>`;
}

/** Umschalter mit zwei oder mehr Werten. */
export function segmented(name, options, current) {
  return `<div class="seg" role="group" aria-label="${name}">${options
    .map(([val, text]) => `<button type="button" data-val="${val}" aria-pressed="${val === current}">${text}</button>`)
    .join('')}</div>`;
}

export function bindSegmented(node, onChange) {
  node.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    node.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    onChange(b.dataset.val);
  });
}

/* ---------- Rückmeldung über Vibration und Ton ---------- */

export function buzz(pattern) {
  if (prefs().buzz) navigator.vibrate?.(pattern);
}

let audio;
function thud(at, gain = 0.5) {
  // Kurzes Rauschen plus fallender Ton: klingt wie ein Dart im Sisal.
  const len = Math.floor(audio.sampleRate * 0.05);
  const buffer = audio.createBuffer(1, len, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const noise = new AudioBufferSourceNode(audio, { buffer });
  const filter = new BiquadFilterNode(audio, { type: 'lowpass', frequency: 1400 });
  const osc = new OscillatorNode(audio, { frequency: 170 });
  osc.frequency.exponentialRampToValueAtTime(55, at + 0.09);
  const amp = new GainNode(audio, { gain: 0 });
  amp.gain.setValueAtTime(gain, at);
  amp.gain.exponentialRampToValueAtTime(0.001, at + 0.14);
  noise.connect(filter).connect(amp);
  osc.connect(amp).connect(audio.destination);
  noise.start(at);
  osc.start(at);
  osc.stop(at + 0.15);
}

export function sound(kind) {
  if (!prefs().sound) return;
  try {
    audio ??= new AudioContext();
    audio.resume();
    const t = audio.currentTime + 0.01;
    if (kind === 'hit') thud(t);
    if (kind === 'three') [0, 0.32, 0.64].forEach((d) => thud(t + d, 0.6));
    if (kind === 'miss') {
      const osc = new OscillatorNode(audio, { type: 'triangle', frequency: 150 });
      const amp = new GainNode(audio, { gain: 0.25 });
      amp.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(amp).connect(audio.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    }
  } catch {
    // Ohne Audio läuft das Training genauso.
  }
}
