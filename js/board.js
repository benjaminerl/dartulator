// Dartscheibe als SVG: zeichnen, Felder hervorheben, Darts stecken, zielen und werfen.
import { NUMBERS, FIELDS, colorOf, numOf } from './darts.js';
import { R, polar, angleOf, sector, fieldAt, wedgeAt } from './geometry.js';
import { wirePath } from './wire.js';

const NS = 'http://www.w3.org/2000/svg';
const DIGIT = 1.12; // Größe der Ziffern im Zahlenring

function fieldMarkup(id, cls) {
  if (id === 'D25') return `<circle class="${cls}" data-f="D25" r="${R.bull}"/>`;
  if (id === 'S25') {
    return `<path class="${cls}" data-f="S25" fill-rule="evenodd" d="M0 ${-R.outer}A${R.outer} ${R.outer} 0 1 1 0 ${R.outer}A${R.outer} ${R.outer} 0 1 1 0 ${-R.outer}ZM0 ${-R.bull}A${R.bull} ${R.bull} 0 1 0 0 ${R.bull}A${R.bull} ${R.bull} 0 1 0 0 ${-R.bull}Z"/>`;
  }
  const a = angleOf(numOf(id));
  const bands = {
    S: [[R.outer, R.tripleIn], [R.tripleOut, R.doubleIn]],
    T: [[R.tripleIn, R.tripleOut]],
    D: [[R.doubleIn, R.doubleOut]],
  }[id[0]];
  return bands.map(([i, o]) => `<path class="${cls}" data-f="${id}" d="${sector(a - 9, a + 9, i, o)}"/>`).join('');
}

function numberMarkup(n) {
  const { width, markup } = wirePath(n);
  const [x, y] = polar(angleOf(n), R.numbers);
  return `<g class="ring-num" data-n="${n}" transform="translate(${(x - (width * DIGIT) / 2).toFixed(2)} ${(y - 8 * DIGIT).toFixed(2)}) scale(${DIGIT})">${markup}</g>`;
}

// Spitze im Treffpunkt, Schaft und Flight laufen nach rechts unten weg.
const DART_BODY = '<path class="dart-shaft" d="M0 0L13 17"/><path class="dart-flight" d="M12 13L20 16.5L25 26.5L15.5 24.5L9.6 18Z"/>';
const DART_TIP = '<circle class="dart-tip" r="4.6"/>';
const dartPart = (x, y, tone, inner) =>
  `<g class="dart ${tone}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><g class="dart-in">${inner}</g></g>`;

/**
 * options.numbers: 'all' | 'none' | Array sichtbarer Zahlen
 * options.level: (id) => 0…3, färbt nur gelernte Felder (Lernstand)
 * options.aim: 'exact' | 'wedge', macht das Board bedienbar
 * options.onAim / options.onThrow: ({ id, wedge, x, y })
 */
export class Board {
  constructor({ numbers = 'all', level = null, aim = null, onAim, onThrow, label = 'Dartscheibe', crop = null } = {}) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', crop ?? '-201 -201 402 402');
    svg.setAttribute('class', `board${level ? ' board-learn' : ''}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
    const cls = (id) => `f c-${colorOf(id)}${level ? ` lvl-${level(id)}` : ''}`;
    svg.innerHTML = `<circle class="surround" r="${R.board}"/><g class="fields">${FIELDS.map((id) => fieldMarkup(id, cls(id))).join('')}</g><g class="marks"></g><g class="nums">${NUMBERS.map(numberMarkup).join('')}</g><g class="darts"></g><g class="tips"></g>`;
    this.el = svg;
    this.setNumbers(numbers);
    if (aim) this.#enableAim(aim, onAim, onThrow);
  }

  setNumbers(numbers) {
    for (const g of this.el.querySelectorAll('.ring-num')) {
      const show = numbers === 'all' || (Array.isArray(numbers) && numbers.includes(Number(g.dataset.n)));
      g.classList.toggle('off', !show);
    }
  }

  /** Umrandet und füllt Felder. kind: 'ask' | 'aim' | 'good' | 'bad' */
  mark(ids, kind) {
    const marks = this.el.querySelector('.marks');
    marks.insertAdjacentHTML('beforeend', [ids].flat().map((id) => fieldMarkup(id, `m m-${kind}`)).join(''));
  }

  /** Hebt ein ganzes Segment hervor, auf Wunsch samt Platz im Zahlenring. */
  markWedge(n, kind, withRing = true) {
    const a = angleOf(n);
    const marks = this.el.querySelector('.marks');
    marks.insertAdjacentHTML(
      'beforeend',
      `<path class="m m-${kind}" d="${sector(a - 9, a + 9, R.outer, withRing ? R.board - 1 : R.doubleOut)}"/>`,
    );
  }

  unmark(kind) {
    this.el.querySelectorAll(kind ? `.m-${kind}` : '.m').forEach((m) => m.remove());
  }

  /** Spitzen liegen in einer eigenen Ebene, damit kein Flight einen Treffer verdeckt. */
  addDart(x, y, tone = '', order = 0) {
    for (const [layer, inner] of [['.darts', DART_BODY], ['.tips', DART_TIP]]) {
      const g = this.el.querySelector(layer);
      g.insertAdjacentHTML('beforeend', dartPart(x, y, tone, inner));
      g.lastElementChild.style.setProperty('--i', order);
    }
  }

  popDart() {
    this.el.querySelectorAll('.darts, .tips').forEach((g) => g.lastElementChild?.remove());
  }

  lock(on = true) {
    this.locked = on;
  }

  #enableAim(mode, onAim, onThrow) {
    const svg = this.el;
    svg.classList.add('aimable');
    let active = null;

    const read = (e) => {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      const r = Math.hypot(p.x, p.y);
      const inside = mode === 'wedge' ? r <= R.board + 14 && r > R.outer : r <= R.doubleOut + 5;
      if (!inside) return null;
      // Knapp außerhalb zählt noch als Doppel, der Finger ist breiter als der Draht.
      const k = r > R.doubleOut ? (R.doubleOut - 1) / r : 1;
      return { id: fieldAt(p.x * k, p.y * k), wedge: r > R.outer ? wedgeAt(p.x, p.y) : 25, x: p.x * k, y: p.y * k };
    };
    const show = (hit) => {
      this.unmark('aim');
      if (hit && mode === 'wedge') this.markWedge(hit.wedge, 'aim');
      else if (hit) this.mark(hit.id, 'aim');
      onAim?.(hit);
    };
    const key = (hit) => hit && (mode === 'wedge' ? hit.wedge : hit.id);

    svg.addEventListener('pointerdown', (e) => {
      if (this.locked || active || e.button > 0) return;
      active = { pointer: e.pointerId, hit: read(e) };
      svg.setPointerCapture(e.pointerId);
      show(active.hit);
    });
    svg.addEventListener('pointermove', (e) => {
      if (active?.pointer !== e.pointerId) return;
      const hit = read(e);
      if (key(hit) !== key(active.hit)) show(hit);
      active.hit = hit;
    });
    const end = (thrown) => (e) => {
      if (active?.pointer !== e.pointerId) return;
      const { hit } = active;
      active = null;
      show(null);
      if (thrown && hit && !this.locked) onThrow?.(hit);
    };
    svg.addEventListener('pointerup', end(true));
    svg.addEventListener('pointercancel', end(false));
  }
}

/** Ein Tortenstück des Boards mit hervorgehobenem Feld, für die Aufgaben. */
export function slice(id) {
  const n = numOf(id);
  if (n === 25) {
    const parts = ['S25', 'D25'].map((f) => fieldMarkup(f, `f c-${colorOf(f)}`)).join('');
    return `<svg class="slice slice-bull" viewBox="-31 -31 62 62" aria-hidden="true"><circle class="surround" r="30"/>${parts}${fieldMarkup(id, 'm m-ask')}</svg>`;
  }
  const a = angleOf(n);
  const parts = ['S', 'D', 'T'].map((r) => fieldMarkup(r + n, `f c-${colorOf(r + n)}`)).join('');
  const bull = `<path class="f c-gruen" d="${sector(a - 9, a + 9, 0, R.outer)}"/>`;
  return `<svg class="slice" viewBox="-30 -174 60 176" aria-hidden="true"><g transform="rotate(${-a})">${parts}${bull}${fieldMarkup(id, 'm m-ask')}</g></svg>`;
}

/** Kleines Vorschaubild je Stufe. */
export function stageIcon(stage) {
  const board = new Board({ numbers: 'none', label: '' });
  const svg = board.el;
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('mini', `mini-${stage}`);
  if (stage === 2) svg.insertAdjacentHTML('beforeend', `<circle class="mini-ring" r="${R.numbers}"/>`);
  if (stage === 3) [['T20', -8, -98], ['S20', 9, -128], ['S5', -40, -122]].forEach(([, x, y]) => board.addDart(x, y));
  if (stage === 4) svg.insertAdjacentHTML('beforeend', bigText('501'));
  if (stage === 5) board.mark(['T20', 'T19', 'D25'], 'ask');
  if (stage === 6) [[-3, -96], [4, 3], [66, 118]].forEach(([x, y]) => board.addDart(x, y));
  return svg;
}

function bigText(text) {
  const { width, markup } = wirePath(text);
  const s = 7;
  return `<g class="mini-text" transform="translate(${(-width * s) / 2} ${-8 * s}) scale(${s})">${markup}</g>`;
}
