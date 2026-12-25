import { keyOf } from '../scores.js';
import {
  scores, scoreCount, scoreOf, waiting, addWaiting, localScores, clearLocalScores, player, players, choosePlayer, prefs, setPref,
} from '../store.js';
import { sync } from '../online.js';
import { API } from '../server.js';
import { avatar, lookFor } from '../avatar.js';
import { openProfile } from './profile.js';
import { wire } from '../wire.js';
import { el, topbar, segmented, bindSegmented, thousands, pointWord } from '../ui.js';

const FIRST_ROWS = 10;

const day = (at) => {
  const date = new Date(at);
  if (date.toDateString() === new Date().toDateString()) return 'heute';
  return date.toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: '2-digit' });
};

/**
 * Bestenliste. current wird hervorgehoben und erscheint auch dann,
 * wenn der Platz hinter den gezeigten Zeilen liegt. mine = { name, points, at, rank } kennt nur der Server.
 */
export function ranking(list, { current = '', mine = null, rows = FIRST_ROWS } = {}) {
  const ol = el('<ol class="ranking"></ol>');
  const key = keyOf(current);
  const add = (entry, rank) => {
    const row = el(`
      <li class="score-row">
        <span class="level-no">${thousands(rank)}</span>
        ${avatar(lookFor(entry.name, entry.look))}
        <span class="score-who"><strong></strong><small>${day(entry.at)}</small></span>
        <span class="score-points">${rank === 1 ? wire(entry.points, 'wire-m', thousands(entry.points)) : thousands(entry.points)}</span>
      </li>`);
    // Namen sind Eingaben und kommen deshalb nur als Text ins Dokument.
    row.querySelector('.score-who strong').textContent = entry.name;
    row.classList.toggle('is-first', rank === 1);
    row.classList.toggle('is-next', key !== '' && keyOf(entry.name) === key);
    ol.append(row);
  };
  list.slice(0, rows).forEach((e, i) => add(e, i + 1));
  const at = key ? list.findIndex((e) => keyOf(e.name) === key) : -1;
  const own = at >= 0 ? { ...list[at], rank: at + 1 } : mine;
  if (own && own.rank > rows) {
    if (own.rank > rows + 1) ol.append(el('<li class="score-gap" aria-hidden="true">⋮</li>'));
    add(own, own.rank);
  }
  return ol;
}

export function highscore(root) {
  root.append(el(topbar('Highscore', '#/')));
  const page = el(`
    <article class="scores">
      <h1>Drei Fehler, dann ist Schluss</h1>
      <p class="intro-text">Die Aufgaben werden immer schwerer. Je schneller du antwortest, desto mehr Punkte gibt es.</p>
      <section class="player" aria-label="Spieler"></section>
      <section class="leftover" hidden></section>
      <section class="ranking-box"></section>
      <div class="option" data-name="input"><span>Checkouts eingeben</span>${segmented('Checkouts eingeben', [['pick', 'Felder wählen'], ['board', 'Aufs Board tippen']], prefs().input)}</div>
      <p class="foot-note">${API
        ? 'Name, Figur und Punkte sind für alle sichtbar, die Dartulator öffnen. Ein Spitzname reicht. Dein Lernstand bleibt auf dem Gerät und ändert sich hier nicht.'
        : 'Die Bestenliste liegt nur auf diesem Gerät. Highscore-Spiele ändern deinen Lernstand nicht.'}</p>
    </article>`);
  root.append(page);
  bindSegmented(page.querySelector('.seg'), (v) => setPref('input', v));

  const $ = (s) => page.querySelector(s);
  let status = API ? 'laden' : 'da';
  let rows = FIRST_ROWS;

  const create = () => openProfile({ title: players().length ? 'Neuer Spieler' : 'Wer spielt?', onDone: (saved) => saved && update() });

  const drawPlayer = () => {
    const box = $('.player');
    const [me, ...others] = players();
    if (!me) {
      const start = el('<button type="button" class="btn btn-main"><span>Spieler anlegen</span></button>');
      start.onclick = create;
      return box.replaceChildren(start);
    }
    const now = el(`
      <div class="player-now">
        ${avatar(lookFor(me.name, me.look))}
        <p><strong></strong><span></span></p>
        <button type="button" class="player-edit">Ändern</button>
      </div>`);
    const known = scoreOf(me.name);
    const taken = known && !me.played;
    now.querySelector('strong').textContent = me.name;
    now.querySelector('span').textContent = taken ? 'Name schon vergeben' : known ? `Highscore ${thousands(known.points)}` : 'Noch kein Highscore';
    const note = el('<p class="ranking-note"></p>');
    if (taken) note.textContent = `${known.name} steht schon mit ${pointWord(known.points, 'Punkten')} in der Liste. Bist du das nicht, nimm einen anderen Namen.`;
    now.querySelector('.player-edit').onclick = () => openProfile({ title: 'Dein Spieler', edit: me, onDone: (saved) => saved && update() });

    const names = el('<div class="names" role="group" aria-label="Spieler wechseln"></div>');
    for (const p of others) {
      const b = el(`<button type="button">${avatar(lookFor(p.name, p.look))}<span></span></button>`);
      b.querySelector('span').textContent = p.name;
      b.onclick = () => {
        choosePlayer(p.name);
        update();
      };
      names.append(b);
    }
    const add = el('<button type="button"><span>Neuer Spieler</span></button>');
    add.onclick = create;
    names.append(add);
    box.replaceChildren(now, ...(taken ? [note] : []), el('<a class="btn btn-main" href="#/training/highscore"><span>Los</span></a>'), names);
  };

  const drawList = () => {
    const list = scores();
    const box = $('.ranking-box');
    const count = scoreCount();
    box.replaceChildren(el(`<header><h2>Bestenliste</h2>${count > 1 ? `<span class="ranking-note">${thousands(count)} Spieler</span>` : ''}</header>`));
    if (list.length) box.append(ranking(list, { current: player()?.name, rows }));
    if (list.length > rows) {
      const more = el(`<button type="button" class="ranking-more">Die besten ${list.length} zeigen</button>`);
      more.onclick = () => {
        rows = list.length;
        drawList();
      };
      box.append(more);
    }
    let text = '';
    if (status === 'laden' && !list.length) text = 'Wird geladen …';
    if (status === 'da' && !list.length) text = 'Noch leer. Platz 1 ist frei.';
    if (status === 'offline') {
      text = `Keine Verbindung.${list.length ? ' Das ist der letzte bekannte Stand.' : ''}${waiting().length ? ' Dein Ergebnis wird eingetragen, sobald es wieder geht.' : ''}`;
    }
    if (text) box.append(el(`<p class="ranking-note">${text}</p>`));
  };

  /** Highscores von vor der Online-Liste: Veröffentlichen entscheidet, wer hier spielt. */
  const drawLeftover = () => {
    const old = localScores();
    const box = $('.leftover');
    box.hidden = !old.length;
    if (!old.length) return;
    box.replaceChildren(
      el('<p></p>'),
      el('<div><button type="button" class="btn"><span>Online eintragen</span></button><button type="button" class="btn btn-quiet"><span>Verwerfen</span></button></div>'),
    );
    box.firstElementChild.textContent = `Bisher nur auf diesem Gerät: ${old.map((e) => `${e.name} ${thousands(e.points)}`).join(', ')}.`;
    const [publish, discard] = box.querySelectorAll('button');
    publish.onclick = () => {
      old.forEach(addWaiting);
      clearLocalScores();
      update();
      load();
    };
    discard.onclick = () => {
      if (!discard.classList.contains('is-armed')) {
        discard.classList.add('is-armed');
        discard.firstElementChild.textContent = 'Wirklich?';
        return;
      }
      clearLocalScores();
      update();
    };
  };

  const update = () => {
    drawPlayer();
    drawLeftover();
    drawList();
  };
  const load = async () => {
    status = await sync().then(() => 'da', () => 'offline');
    // Während der Abfrage kann schon ein Spiel laufen.
    if (page.isConnected) update();
  };
  update();
  if (API) load();
}
