import { cleanName, NAME_MAX } from '../highscore.js';
import { scores, scoreOf, player, setPlayer, removeScore, prefs, setPref } from '../store.js';
import { wire } from '../wire.js';
import { el, topbar, segmented, bindSegmented, thousands, pointWord } from '../ui.js';

const day = (at) => {
  const date = new Date(at);
  if (date.toDateString() === new Date().toDateString()) return 'heute';
  return date.toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: '2-digit' });
};

/** Bestenliste. onPick macht die Zeilen antippbar, onRemove zeigt stattdessen Löschknöpfe. */
export function ranking(list, { current = '', onPick, onRemove } = {}) {
  const mine = current && scoreOf(current);
  const ol = el('<ol class="ranking"></ol>');
  list.forEach((entry, i) => {
    const tag = onPick && !onRemove ? 'button type="button"' : 'div';
    const row = el(`
      <li><${tag} class="score-row">
        <span class="level-no">${i + 1}</span>
        <span class="score-who"><strong></strong><small>${day(entry.at)}</small></span>
        <span class="score-points">${i === 0 && !onRemove ? wire(entry.points, 'wire-m', thousands(entry.points)) : thousands(entry.points)}</span>
      </${tag.split(' ')[0]}></li>`);
    const line = row.firstElementChild;
    // Namen sind Eingaben und kommen deshalb nur als Text ins Dokument.
    row.querySelector('.score-who strong').textContent = entry.name;
    line.classList.toggle('is-first', i === 0);
    line.classList.toggle('is-next', entry === mine);
    if (onRemove) {
      const button = el('<button type="button" class="score-del">Löschen</button>');
      button.setAttribute('aria-label', `${entry.name} löschen`);
      button.onclick = () => {
        if (button.classList.contains('is-armed')) return onRemove(entry.name);
        button.classList.add('is-armed');
        button.textContent = 'Wirklich?';
        button.setAttribute('aria-label', `${entry.name} wirklich löschen`);
      };
      line.append(button);
    } else if (onPick) line.onclick = () => onPick(entry.name);
    ol.append(row);
  });
  return ol;
}

export function highscore(root) {
  root.append(el(topbar('Highscore', '#/')));
  const page = el(`
    <article class="scores">
      <h1>Drei Fehler, dann ist Schluss</h1>
      <p class="intro-text">Die Aufgaben werden immer schwerer. Je schneller du antwortest, desto mehr Punkte gibt es.</p>
      <form class="player" novalidate>
        <label for="player-name">Dein Name</label>
        <input id="player-name" type="text" maxlength="${NAME_MAX}" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="go" aria-describedby="player-note">
        <p id="player-note" class="player-note" aria-live="polite"></p>
        <button type="submit" class="btn btn-main"><span>Los</span></button>
      </form>
      <section class="ranking-box"></section>
      <div class="option" data-name="input"><span>Checkouts eingeben</span>${segmented('Checkouts eingeben', [['pick', 'Felder wählen'], ['board', 'Aufs Board tippen']], prefs().input)}</div>
      <p class="foot-note">Die Bestenliste liegt nur auf diesem Gerät. Highscore-Spiele ändern deinen Lernstand nicht.</p>
    </article>`);
  root.append(page);
  bindSegmented(page.querySelector('.seg'), (v) => setPref('input', v));

  const form = page.querySelector('form');
  const input = form.querySelector('input');
  const note = form.querySelector('.player-note');
  const box = page.querySelector('.ranking-box');
  let editing = false;

  const describe = () => {
    const name = cleanName(input.value);
    const known = name && scoreOf(name);
    form.classList.remove('is-wrong');
    if (known) note.textContent = `${known.name} steht bei ${pointWord(known.points, 'Punkten')}. Schaffst du mehr, zählt der neue Wert.`;
    else note.textContent = name ? 'Neuer Name, neuer Eintrag.' : 'Unter diesem Namen steht dein Highscore in der Liste.';
  };

  const drawList = () => {
    const list = scores();
    if (!list.length) editing = false;
    box.innerHTML = '';
    const head = el('<header><h2>Bestenliste</h2></header>');
    if (list.length) {
      const edit = el(`<button type="button">${editing ? 'Fertig' : 'Bearbeiten'}</button>`);
      edit.onclick = () => {
        editing = !editing;
        drawList();
        box.querySelector('header button')?.focus();
      };
      head.append(edit);
    }
    box.append(head);
    if (!list.length) return void box.append(el('<p class="best">Noch leer. Platz 1 ist frei.</p>'));
    box.append(ranking(list, {
      current: input.value,
      onPick: (name) => {
        input.value = name;
        update();
        scrollTo({ top: 0, behavior: 'smooth' });
      },
      onRemove: editing && ((name) => {
        removeScore(name);
        update();
      }),
    }));
  };
  const update = () => {
    describe();
    drawList();
  };

  input.value = player();
  input.oninput = update;
  form.onsubmit = (e) => {
    e.preventDefault();
    const name = cleanName(input.value);
    if (!name) {
      note.textContent = 'Gib erst einen Namen ein.';
      form.classList.add('is-wrong');
      return input.focus();
    }
    setPlayer(scoreOf(name)?.name ?? name);
    location.hash = '#/training/highscore';
  };
  update();
}
