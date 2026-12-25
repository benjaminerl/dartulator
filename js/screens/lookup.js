import { CHECKOUTS, FINISHES, BOGEYS, value, longLabel, neighbors, numOf, minDarts } from '../darts.js';
import { Board } from '../board.js';
import { wire } from '../wire.js';
import { strength } from '../store.js';
import { el, chip, segmented, bindSegmented } from '../ui.js';

export function lookup(root, tab = 'board') {
  root.append(el('<header class="page-head"><h1>Nachschlagen</h1></header>'));
  const seg = el(segmented('Bereich', [['board', 'Board'], ['checkouts', 'Checkouts']], tab === 'checkouts' ? 'checkouts' : 'board'));
  bindSegmented(seg, (v) => location.replace(v === 'board' ? '#/nachschlagen' : '#/nachschlagen/checkouts'));
  root.append(seg);
  if (tab === 'checkouts') checkouts(root);
  else explore(root);
}

function explore(root) {
  const info = el('<section class="explore-info" aria-live="polite"></section>');
  const show = (id) => {
    if (!id) return;
    const n = numOf(id);
    const text = n === 25
      ? id === 'D25' ? 'Rote Mitte, gilt als Doppel' : 'Grüner Ring um die Mitte'
      : `Nachbarn: ${neighbors(n).join(' und ')}`;
    info.innerHTML = `${wire(value(id), 'wire-l', `${value(id)} Punkte`)}<div><strong>${longLabel(id)}</strong><span>${text}</span></div>`;
  };
  const wrap = el('<div class="board-wrap"></div>');
  let shown = 'T20';
  const board = new Board({
    aim: 'exact',
    label: 'Dartscheibe zum Erkunden',
    onAim: (hit) => hit && show(hit.id),
    onThrow: (hit) => select(hit.id),
  });
  const select = (id) => {
    shown = id;
    board.unmark('ask');
    board.mark(id, 'ask');
    show(shown);
  };
  select(shown);
  wrap.append(board.el);
  root.append(info, wrap, el('<p class="foot-note">Tippe ein Feld an oder fahr mit dem Finger über das Board.</p>'));
}

const RANGES = [
  ['a', '2–40', 2, 40],
  ['b', '41–60', 41, 60],
  ['c', '61–98', 61, 98],
  ['d', '99–130', 99, 130],
  ['e', '131–170', 131, 170],
];
let lastRange = 'e';

function checkouts(root) {
  const seg = el(segmented('Restpunkte', RANGES.map(([v, t]) => [v, t]), lastRange));
  seg.classList.add('seg-small');
  const list = el('<ol class="outs"></ol>');
  const fill = (v) => {
    lastRange = v;
    const [, , min, max] = RANGES.find((r) => r[0] === v);
    list.innerHTML = '';
    for (let rest = max; rest >= min; rest--) {
      if (BOGEYS.includes(rest)) {
        list.append(el(`<li class="out is-bogey"><span class="out-rest">${rest}</span><span>geht nicht</span></li>`));
        continue;
      }
      const [way] = CHECKOUTS.get(rest);
      const known = strength(`C${rest}`) >= 3;
      list.append(el(`
        <li class="out"><button type="button" aria-expanded="false" data-rest="${rest}">
          <span class="out-rest">${rest}</span><span class="out-way">${way.map(chip).join('')}</span>
          ${known ? '<span class="out-known">sitzt</span>' : ''}
        </button></li>`));
    }
  };
  bindSegmented(seg, fill);
  list.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-rest]');
    if (!b) return;
    const open = b.getAttribute('aria-expanded') === 'true';
    list.querySelectorAll('[aria-expanded="true"]').forEach((x) => {
      x.setAttribute('aria-expanded', 'false');
      x.nextElementSibling?.remove();
    });
    if (open) return;
    b.setAttribute('aria-expanded', 'true');
    b.after(detail(Number(b.dataset.rest)));
  });
  fill(lastRange);
  root.append(seg, list);
}

function detail(rest) {
  const [way, ...more] = CHECKOUTS.get(rest);
  const box = el(`<div class="out-detail"><div class="out-alt">
    <p>${minDarts(rest) === 1 ? 'Ein Dart' : `${way.length} Darts`}</p>
    ${more.length ? `<p>Geht auch so:</p>${more.map((w) => `<div class="out-way">${w.map(chip).join('')}</div>`).join('')}` : ''}
  </div></div>`);
  const board = new Board({ label: `Weg für ${rest}` });
  board.mark([...new Set(way)], 'ask');
  box.append(board.el);
  return box;
}
