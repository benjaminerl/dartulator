// Spielerfigur: Brustbild mit Trikot, sechs Frisuren, zwei freie Farben.
// Gespeichert als kurzer Text „Frisur-Haarfarbe-Trikotfarbe“, siehe cleanLook in scores.js.
import { cleanLook, keyOf } from './scores.js';

export const HAIR_COLORS = ['1e1d1c', '5f3820', 'c2491d', 'e8b93c', 'b9bec9', 'e0479e'];
export const SHIRT_COLORS = ['d3302c', '0a8450', '1e1d1c', 'f4f1e8', 'f08a24', '7b3fc4'];
/** Für Vorleseprogramme. */
export const COLOR_NAMES = {
  '1e1d1c': 'Schwarz', '5f3820': 'Braun', c2491d: 'Rot', e8b93c: 'Blond', b9bec9: 'Grau', e0479e: 'Pink',
  d3302c: 'Rot', '0a8450': 'Grün', f4f1e8: 'Weiß', f08a24: 'Orange', '7b3fc4': 'Lila',
};

/** Jede Frisur: name, davor (über dem Kopf) und dahinter (hinter Kopf und Trikot). */
export const HAIRS = [
  {
    name: 'Kurz',
    front: '<path d="M18.6 27C16.4 14.6 22 9 32 9s15.6 5.6 13.4 18c-1.8-1.6-2.9-4-3.4-6.6-6 1.7-13.6 1.2-18.4-1.6-.7 3.6-2.2 6.6-5 8.2z"/>',
  },
  {
    name: 'Locken',
    back: '<path d="M17 33a6 6 0 0 1-2.6-9.5A6.5 6.5 0 0 1 17.5 13.5 7 7 0 0 1 27 7.5a7.5 7.5 0 0 1 10 0 7 7 0 0 1 9.5 6 6.5 6.5 0 0 1 3.1 10A6 6 0 0 1 47 33z"/>',
    front: '<path d="M20 25.5a4.2 4.2 0 0 1 3.4-6.7 4.6 4.6 0 0 1 8.6-1.4 4.6 4.6 0 0 1 8.6 1.4 4.2 4.2 0 0 1 3.4 6.7c1-7.5-2.6-13.5-12-13.5s-13 6-12 13.5z"/>',
  },
  {
    name: 'Lang',
    back: '<path d="M16.5 27C14.5 13.5 21.5 7.5 32 7.5s17.5 6 15.5 19.5c.3 9.5 1.7 16 4.5 22-5.5 3.6-11 3.6-14 1H26c-3 2.6-8.5 2.6-14-1 2.8-6 4.2-12.5 4.5-22z"/>',
    front: '<path d="M19 28c-1.4-9.5 2.5-16 13-18 10.5 2 14.4 8.5 13 18-5.5-2.6-10.5-6.8-13-12.5-2.5 5.7-7.5 9.9-13 12.5z"/>',
  },
  {
    name: 'Irokese',
    front: '<path class="av-soft" d="M20.7 24.5c0-5.2 1.7-8.8 5.1-10.7l.9 4.6c-2.3 1.2-3.9 3.2-4.5 6.1zM43.3 24.5c0-5.2-1.7-8.8-5.1-10.7l-.9 4.6c2.3 1.2 3.9 3.2 4.5 6.1z"/><path d="M26 19.5C25.6 14 24.3 9 21.8 4.3l5.4 2.5L29 .8l3 4.7 3-4.7 1.8 6 5.4-2.5C39.7 9 38.4 14 38 19.5c-3.6-2-8.4-2-12 0z"/>',
  },
  {
    name: 'Dutt',
    back: '<circle cx="32" cy="6.8" r="5.8"/>',
    front: '<path d="M18.8 28C16.5 16.5 22 10.5 32 10.5S47.5 16.5 45.2 28c-2-5.5-6.2-10-13.2-10s-11.2 4.5-13.2 10z"/>',
  },
  {
    name: 'Glatze mit Bart',
    front: '<path d="M19.6 28.5c1.2 2.6 2.9 4 5.2 4.5 2-1.9 4.4-2.5 7.2-2.5s5.2.6 7.2 2.5c2.3-.5 4-1.9 5.2-4.5.6 11.5-4.4 19-12.4 19s-13-7.5-12.4-19z"/>',
    mouth: '<path class="av-lip" d="M28.3 36.2h7.4c-.5 2.3-1.9 3.4-3.7 3.4s-3.2-1.1-3.7-3.4z"/>',
  },
];

const SMILE = '<path class="av-smile" d="M27.3 34.8c2.5 2.7 6.9 2.7 9.4 0"/>';
const SHIRT = '<path d="M6.5 66C6.5 54.5 14.5 49.5 25.5 47.5h13C49.5 49.5 57.5 54.5 57.5 66z"/>';
const PANELS = '<path d="M6.5 66c0-7.5 3.4-12.2 8.8-15C17 55 17.6 60 17.6 66zM57.5 66c0-7.5-3.4-12.2-8.8-15-1.7 4-2.3 9-2.3 15z"/>';
const COLLAR = '<path d="M25.3 45.5L32 53.5l-5.2 5.2-5.6-9.8zM38.7 45.5L32 53.5l5.2 5.2 5.6-9.8z"/>';

export const makeLook = (hair, hairColor, shirt) => `${hair}-${hairColor}-${shirt}`;

export function splitLook(look) {
  const [hair, hairColor, shirt] = look.split('-');
  return { hair: Number(hair), hairColor, shirt };
}

export function randomLook(rng = Math.random) {
  const pick = (list) => list[Math.floor(rng() * list.length)];
  return makeLook(Math.floor(rng() * HAIRS.length), pick(HAIR_COLORS), pick(SHIRT_COLORS));
}

/** Wer keine Figur gewählt hat, bekommt eine feste, die sich aus dem Namen ergibt. */
export function lookFor(name, look) {
  if (cleanLook(look)) return look;
  let h = 7;
  for (const ch of keyOf(name)) h = (h * 31 + ch.codePointAt(0)) % 1_000_003;
  return makeLook(h % 6, HAIR_COLORS[(h >> 3) % 6], SHIRT_COLORS[(h >> 7) % 6]);
}

/** Zeichnet die Figur. Die Farben gehen ungeprüft ins SVG, deshalb hier noch einmal cleanLook. */
export function avatar(rawLook, cls = '') {
  const { hair, hairColor, shirt } = splitLook(cleanLook(rawLook) ?? lookFor(''));
  const { back = '', front = '', mouth = SMILE } = HAIRS[hair];
  return `<svg class="avatar ${cls}" viewBox="4 -1 56 65" style="--haar:#${hairColor};--trikot:#${shirt}" aria-hidden="true">
    <g class="av-hair">${back}</g>
    <g class="av-shirt">${SHIRT}</g><g class="av-panel">${PANELS}</g>
    <path class="av-skin av-neck" d="M26.3 38h11.4v9.5L32 53l-5.7-5.5z"/>
    <g class="av-panel">${COLLAR}</g>
    <g class="av-skin"><circle cx="19.3" cy="29" r="3.3"/><circle cx="44.7" cy="29" r="3.3"/><path d="M19.5 26c0-9 4.8-14 12.5-14s12.5 5 12.5 14c0 11-5 18-12.5 18s-12.5-7-12.5-18z"/></g>
    <circle class="av-eye" cx="27.4" cy="27.8" r="1.7"/><circle class="av-eye" cx="36.6" cy="27.8" r="1.7"/>
    <g class="av-hair">${front}</g>${mouth}
  </svg>`;
}
