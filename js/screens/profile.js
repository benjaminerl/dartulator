// Popup für Name und Aussehen, beim ersten Aufruf und später zum Ändern.
import { cleanName, keyOf, NAME_MAX } from '../scores.js';
import { HAIRS, HAIR_COLORS, SHIRT_COLORS, COLOR_NAMES, avatar, lookFor, makeLook, splitLook, randomLook } from '../avatar.js';
import { players, savePlayer, scoreOf } from '../store.js';
import { el } from '../ui.js';

/** Eine Farbzeile: sechs Vorschläge und ein freies Feld. */
function colorRow(title, presets, get, set) {
  const row = el(`
    <fieldset class="colors">
      <legend>${title}</legend>
      ${presets.map((c) => `<button type="button" data-color="${c}" style="--farbe:#${c}" aria-label="${title}: ${COLOR_NAMES[c]}"></button>`).join('')}
      <label class="any-color"><input type="color" aria-label="${title}: eigene Farbe"></label>
    </fieldset>`);
  const free = row.querySelector('input');
  row.sync = () => {
    const now = get();
    let preset = false;
    row.querySelectorAll('button').forEach((b) => {
      const on = b.dataset.color === now;
      preset ||= on;
      b.setAttribute('aria-pressed', String(on));
    });
    free.value = `#${now}`;
    free.parentElement.classList.toggle('is-on', !preset);
    free.parentElement.style.setProperty('--farbe', `#${now}`);
  };
  row.onclick = (e) => {
    const b = e.target.closest('button');
    if (b) set(b.dataset.color);
  };
  free.oninput = () => set(free.value.slice(1).toLowerCase());
  return row;
}

/**
 * Öffnet das Popup. edit = vorhandener Spieler { name, look } oder null für einen neuen.
 * onDone(player | null) läuft beim Schließen, null heißt: nichts gespeichert.
 */
export function openProfile({ title, edit = null, skip = 'Abbrechen', onDone = () => {} }) {
  const look = splitLook(edit ? lookFor(edit.name, edit.look) : randomLook());
  const current = () => makeLook(look.hair, look.hairColor, look.shirt);
  const box = el(`
    <dialog class="profile" aria-labelledby="profile-title">
      <form novalidate>
        <h2 id="profile-title" tabindex="-1" autofocus>${title}</h2>
        <div class="profile-top">
          <span class="profile-look"></span>
          <div>
            <label for="profile-name">Name</label>
            <input id="profile-name" type="text" maxlength="${NAME_MAX}" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" aria-describedby="profile-note">
          </div>
        </div>
        <p id="profile-note" class="profile-note" aria-live="polite"></p>
        <fieldset class="hairs"><legend>Frisur</legend>
          ${HAIRS.map((h, i) => `<button type="button" data-hair="${i}" aria-label="${h.name}"></button>`).join('')}
        </fieldset>
        <div class="profile-buttons">
          <button type="button" class="btn btn-line"><span>${skip}</span></button>
          <button type="submit" class="btn btn-ink"><span>Speichern</span></button>
        </div>
      </form>
    </dialog>`);
  const $ = (s) => box.querySelector(s);
  const input = $('#profile-name');
  const note = $('.profile-note');
  const rows = [
    colorRow('Haare', HAIR_COLORS, () => look.hairColor, (c) => change({ hairColor: c })),
    colorRow('Trikot', SHIRT_COLORS, () => look.shirt, (c) => change({ shirt: c })),
  ];
  $('.hairs').after(...rows);

  const draw = () => {
    $('.profile-look').innerHTML = avatar(current());
    box.querySelectorAll('.hairs button').forEach((b, i) => {
      b.innerHTML = avatar(makeLook(i, look.hairColor, look.shirt));
      b.setAttribute('aria-pressed', String(i === look.hair));
    });
    rows.forEach((r) => r.sync());
  };
  const change = (part) => {
    Object.assign(look, part);
    draw();
    describe();
  };

  /** Hinweis unter dem Namen. Die Liste ist der letzte bekannte Stand, abgefragt wird hier nichts. */
  const describe = () => {
    const name = cleanName(input.value);
    const key = keyOf(name);
    let text = '';
    if (edit && name && key !== keyOf(edit.name) && scoreOf(edit.name)) {
      text = `Der Highscore von ${edit.name} bleibt unter dem alten Namen stehen.`;
    } else if (edit && key === keyOf(edit.name) && scoreOf(name) && current() !== lookFor(edit.name, edit.look)) {
      text = 'In der Bestenliste siehst du anders aus, sobald du deinen Highscore übertriffst.';
    } else if (!edit && players().some((p) => keyOf(p.name) === key)) {
      text = `${name} gibt es auf diesem Gerät schon und bekommt jetzt diese Figur.`;
    }
    note.textContent = text;
    note.classList.remove('is-wrong');
  };

  let saved = null;
  input.value = edit?.name ?? '';
  input.oninput = describe;
  $('.hairs').onclick = (e) => {
    const b = e.target.closest('button');
    if (b) change({ hair: Number(b.dataset.hair) });
  };
  $('.btn-line').onclick = () => box.close();
  $('form').onsubmit = (e) => {
    e.preventDefault();
    const name = cleanName(input.value);
    if (!name) {
      note.textContent = 'Gib noch einen Namen ein.';
      note.classList.add('is-wrong');
      return input.focus();
    }
    saved = savePlayer({ name, look: current() }, edit?.name);
    box.close();
  };
  box.onclose = () => {
    box.remove();
    onDone(saved);
  };
  document.body.append(box);
  draw();
  box.showModal();
}
