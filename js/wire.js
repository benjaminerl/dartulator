// Ziffern wie aus Draht gebogen, nach dem Zahlenring echter Dartscheiben.
// Jede Glyphe ist 16 Einheiten hoch: [Breite, Pfad].
const GLYPHS = {
  0: [10, 'M0 5a5 5 0 0 1 10 0v6a5 5 0 0 1-10 0z'],
  1: [4.4, 'M0 3.4L4.4 0V16'],
  2: [10, 'M.2 4.6A4.9 4.8 0 0 1 9.9 5C9.9 7.4 8.6 8.9 6.9 10.4L.2 16H10'],
  3: [9.8, 'M.6 0H9.4L4.8 6.2A4.9 4.9 0 1 1 .2 12.6'],
  4: [10.4, 'M8 16V0L0 11.6H10.4'],
  5: [9.8, 'M8.9 0H1.5L.8 7.2C2 6.3 3.3 5.9 4.7 5.9A5 5.05 0 1 1 .2 12.9'],
  6: [10, 'M8.2 0C4 2.4 0 6.6 0 11A5 5 0 1 0 5 6C2.8 6 1 7.3 .3 9.2'],
  7: [9.4, 'M0 0H9.4L3.4 16'],
  8: [10, 'M5 7.3A3.75 3.65 0 1 1 5 0A3.75 3.65 0 1 1 5 7.3A5 4.35 0 1 0 5 16A5 4.35 0 1 0 5 7.3'],
  9: [10, 'M1.8 16C6 13.6 10 9.4 10 5A5 5 0 1 0 5 10C7.2 10 9 8.7 9.7 6.8'],
  D: [9.6, 'M0 0V16H2.6A7 8 0 0 0 2.6 0Z'],
  T: [9.6, 'M0 0H9.6M4.8 0V16'],
  B: [9, 'M0 7.4H4.8A3.7 3.7 0 0 0 4.8 0H0V16H5A4.3 4.3 0 0 0 5 7.4'],
  U: [9.4, 'M0 0V11.3A4.7 4.7 0 0 0 9.4 11.3V0'],
  L: [7, 'M0 0V16H7'],
  '−': [8, 'M0 8.6H8'],
  '+': [8, 'M0 8.6H8M4 4.6V12.6'],
  '?': [9, 'M.2 4.4A4.4 4.4 0 1 1 6.6 8.2C5.2 9 4.6 9.8 4.6 11.4M4.6 15.7V16'],
  ' ': [5, ''],
};
const GAP = 3.6;

/** Pfad für einen Text samt Breite, linksbündig ab 0/0. */
export function wirePath(text) {
  let x = 0;
  const parts = [];
  for (const ch of String(text)) {
    const [w, d] = GLYPHS[ch] ?? GLYPHS['?'];
    if (d) parts.push(`<path transform="translate(${x.toFixed(2)} 0)" d="${d}"/>`);
    x += w + GAP;
  }
  return { width: Math.max(0, x - GAP), markup: parts.join('') };
}

/** Text als eigenständiges SVG. Höhe kommt aus dem CSS (.wire). */
export function wire(text, cls = '', name = String(text)) {
  const { width, markup } = wirePath(text);
  const pad = 1.6;
  const w = width + pad * 2;
  const h = 16 + pad * 2;
  return `<svg class="wire ${cls}" viewBox="${-pad} ${-pad} ${w.toFixed(2)} ${h}" style="aspect-ratio:${(w / h).toFixed(3)}" role="img" aria-label="${name}"><g class="wire-shade" transform="translate(.35 .7)">${markup}</g><g class="wire-line">${markup}</g></svg>`;
}
