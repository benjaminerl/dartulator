import { nextLevel } from '../levels.js';
import { Board } from '../board.js';
import { wire } from '../wire.js';
import { scores } from '../store.js';
import { el, chip, seconds, thousands, pointWord, buzz, sound } from '../ui.js';
import { ranking } from './highscore.js';

/** Eine verpasste Aufgabe in einer Zeile. */
function recap(q) {
  const s = q.show;
  const way = () => q.way.map(chip).join('');
  if (q.input === 'darts') {
    if (s.kind === 'story') return `<b>${s.from}</b> nach ${chip(s.hit)}: ${way()}`;
    return `<b>${q.rest}</b> ${way()}`;
  }
  if (q.input === 'yesno') return `<b>${s.rest}</b> ${q.answer ? 'geht' : 'geht nicht'}`;
  if (s.kind === 'field') return `${chip(s.id)} zählt <b>${q.answer}</b>`;
  if (s.kind === 'reverse') return `<b>${s.value}</b> ist ${chip(s.ring + q.answer)}`;
  if (s.kind === 'minus') return `${s.rest} − ${s.score} = <b>${q.answer}</b>`;
  if (s.kind === 'darts' || s.kind === 'board') {
    const ids = s.ids ?? s.darts.map((d) => d.id);
    return `${s.rest ? `${s.rest} nach ` : ''}${ids.map(chip).join('')} = <b>${q.answer}</b>`;
  }
  const where = q.why.split('. ')[0].replace(/\.$/, '');
  return s.kind === 'target' && !s.wedge ? `${chip(s.id)} ${where}` : where;
}

function missList(misses) {
  if (!misses.length) return '';
  return `<section class="misses"><h2>Noch mal anschauen</h2><ul>${misses.map((q) => `<li>${recap(q)}</li>`).join('')}</ul></section>`;
}

function dock(root, buttons) {
  const bar = el('<footer class="dock"></footer>');
  for (const [text, small, action, main] of buttons) {
    const b = el(`<button type="button" class="btn ${main ? 'btn-main' : ''}"><span>${text}</span>${small ? `<small>${small}</small>` : ''}</button>`);
    b.onclick = action;
    bar.append(b);
  }
  root.append(bar);
}

const TITLES = ['Noch nicht', 'Geschafft', 'Stark', 'Alle drei!'];

/** Drei Stellen im Triple 20, dicht wie bei einer 180. */
const SPOTS = [[-6, -99], [4, -95], [-1, -103]];

export function levelResultView(root, level, sum, better, again) {
  const next = nextLevel(level.id);
  const page = el(`
    <article class="result">
      <div class="result-board"></div>
      <h1>${TITLES[sum.darts]}</h1>
      <p class="result-sum"><strong>${sum.right} von ${sum.count}</strong> richtig${sum.right ? `, im Schnitt ${seconds(sum.avg)}` : ''}</p>
      <p class="result-hint">${hint(level, sum, better)}</p>
      ${missList(sum.misses)}
    </article>`);
  // Blick auf den Bereich rund um die Triple 20: Jeder verdiente Dart fliegt dort hinein.
  const board = new Board({ crop: '-92 -201 184 150', label: `${sum.darts} von 3 Darts` });
  page.querySelector('.result-board').append(board.el);
  for (let i = 0; i < sum.darts; i++) {
    board.addDart(...SPOTS[i], 'fly', i);
  }
  if (sum.darts === 3) {
    sound('three');
    buzz([20, 280, 20, 280, 60]);
  }
  root.append(page);
  const buttons = [['Nochmal', '', again, sum.darts === 0]];
  if (next) {
    buttons.push(['Nächstes Level', next.name, () => location.replace(`#/level/${next.id}`), sum.darts > 0]);
  } else buttons.push(['Zur Übersicht', '', () => (location.hash = '#/'), sum.darts > 0]);
  dock(root, buttons);
}

function hint(level, sum, better) {
  const record = better ? 'Neue Bestleistung. ' : '';
  if (sum.darts === 3) return `${record}Fehlerfrei und schneller als ${seconds(level.par)}.`;
  if (sum.right === sum.count) return `${record}Fehlerfrei. Unter ${seconds(level.par)} im Schnitt gibt es den dritten Dart.`;
  if (sum.darts === 2) return `${record}Für den dritten Dart muss alles stimmen.`;
  if (sum.darts === 1) return `${record}Den zweiten Dart gibt es ab 9 von 10 richtigen.`;
  return 'Ab drei Vierteln richtig steckt der erste Dart. Die Aufgaben mischen sich jedes Mal neu.';
}

export function roundResultView(root, name, sum, again) {
  root.append(el(`
    <article class="result">
      <div class="result-num">${wire(sum.right, 'wire-xl')}<span>von ${sum.count}</span></div>
      <h1>${sum.right === sum.count ? 'Alles richtig' : name + ' fertig'}</h1>
      <p class="result-sum">${sum.right ? `Im Schnitt ${seconds(sum.avg)} pro Aufgabe` : 'Morgen läuft es besser.'}</p>
      ${missList(sum.misses)}
    </article>`));
  dock(root, [['Nochmal', '', again], ['Zur Übersicht', '', () => (location.hash = '#/'), true]]);
}

export function blitzResultView(root, sum, best, again) {
  root.append(el(`
    <article class="result">
      <div class="result-num">${wire(sum.right, 'wire-xl')}<span>in 60 Sekunden</span></div>
      <h1>${best ? 'Neuer Bestwert' : 'Zeit um'}</h1>
      <p class="result-sum">${sum.count - sum.right ? `${sum.count - sum.right} daneben` : 'Ohne Fehler'}</p>
      ${missList(sum.misses)}
    </article>`));
  dock(root, [['Zur Übersicht', '', () => (location.hash = '#/')], ['Nochmal', '', again, true]]);
}

/** pending liefert das Ergebnis der Bestenliste, null heißt: wartet auf Verbindung. */
export function scoreResultView(root, name, sum, pending, again) {
  const page = el(`
    <article class="result">
      <div class="result-num">${wire(sum.points, 'wire-xl', thousands(sum.points))}<span>${sum.points === 1 ? 'Punkt' : 'Punkte'}</span></div>
      <h1>Runde vorbei</h1>
      <p class="result-sum" aria-live="polite"></p>
      <p class="result-hint">${sum.right} richtig, bis Runde ${sum.round} gekommen.</p>
      <section class="ranking-box"></section>
      ${missList(sum.misses)}
    </article>`);
  const say = (text) => (page.querySelector('.result-sum').textContent = text);
  const drawList = (mine) => {
    const box = page.querySelector('.ranking-box');
    box.innerHTML = '';
    if (scores().length) box.append(el('<header><h2>Bestenliste</h2></header>'), ranking(scores(), { current: name, mine }));
  };

  drawList();
  if (!pending) say('Für einen Eintrag brauchst du mindestens eine richtige Antwort.');
  else {
    say('Wird in die Bestenliste eingetragen …');
    pending.then((outcome) => {
      if (!page.isConnected) return;
      drawList(outcome?.mine);
      if (!outcome) return say('Keine Verbindung zur Bestenliste. Dein Ergebnis wird eingetragen, sobald es wieder geht.');
      const { better, old, count, mine } = outcome;
      if (better) {
        page.querySelector('h1').textContent = old === null ? 'Neu in der Liste' : 'Neuer Highscore';
        sound('three');
        buzz([20, 280, 20, 280, 60]);
        return say(`${name}, Platz ${thousands(mine.rank)} von ${thousands(count)}.${old === null ? '' : ` Vorher waren es ${thousands(old)}.`}`);
      }
      if (mine.points === sum.points) return say(`Genau dein Highscore, ${name}. Er bleibt bei ${pointWord(mine.points, 'Punkten')}.`);
      say(`${name}, dein Highscore bleibt bei ${pointWord(mine.points, 'Punkten')}. Es fehlten ${thousands(mine.points - sum.points)}.`);
    });
  }
  root.append(page);
  dock(root, [['Bestenliste', '', () => (location.hash = '#/highscore')], ['Nochmal', '', again, true]]);
}
