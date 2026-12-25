import { Board } from '../board.js';
import { strength, learnedFields, learnedFinishes, streak, answers, blitzBest, weakSkills, levelDarts, prefs, setPref, resetAll } from '../store.js';
import { LEVELS, skillName } from '../levels.js';
import { API } from '../server.js';
import { el, topbar, segmented, bindSegmented, sound, buzz } from '../ui.js';

export function progress(root) {
  const a = answers();
  const all = a.right + a.wrong;
  const days = streak();
  const weak = weakSkills();
  const darts = LEVELS.reduce((s, l) => s + levelDarts(l.id), 0);

  root.append(el('<header class="page-head"><h1>Fortschritt</h1></header>'));
  const wrap = el('<div class="board-wrap"></div>');
  wrap.append(new Board({ level: strength, label: `${learnedFields()} von 62 Feldern sitzen` }).el);
  root.append(wrap);
  root.append(el('<p class="foot-note">Doppel und Triple färben sich, wenn du ihren Wert weißt. Die großen Felder, wenn du die Zahl auf dem Board findest.</p>'));
  root.append(el(`
    <dl class="facts">
      <div><dt>Felder sitzen</dt><dd>${learnedFields()}<small> von 62</small></dd></div>
      <div><dt>Finishes sitzen</dt><dd>${learnedFinishes()}<small> von 162</small></dd></div>
      <div><dt>Darts gesammelt</dt><dd>${darts}<small> von ${LEVELS.length * 3}</small></dd></div>
      <div><dt>Richtige Antworten</dt><dd>${all ? Math.round((a.right / all) * 100) : 0}<small> % von ${all}</small></dd></div>
      <div><dt>Tage in Folge</dt><dd>${days.now}<small> Rekord ${days.best}</small></dd></div>
      <div><dt>Blitz</dt><dd>${blitzBest()}<small> Bestwert</small></dd></div>
    </dl>`));
  if (weak.length) {
    root.append(el(`
      <section class="weak">
        <h2>Daran hakt es noch</h2>
        <ul>${weak.slice(0, 6).map((s) => `<li>${skillName(s)}</li>`).join('')}</ul>
        <a class="btn" href="#/training/schwach"><span>Wackler üben</span></a>
      </section>`));
  }
}

let installEvent = null;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
});

export function settings(root) {
  root.append(el(topbar('Einstellungen', '#/')));
  const list = el('<div class="options options-page"></div>');
  const toggle = (title, text, name, after) => {
    const row = el(`<div class="option"><span>${title}<small>${text}</small></span>${segmented(title, [['an', 'An'], ['aus', 'Aus']], prefs()[name] ? 'an' : 'aus')}</div>`);
    bindSegmented(row.querySelector('.seg'), (v) => {
      setPref(name, v === 'an');
      if (v === 'an') after?.();
    });
    list.append(row);
  };
  toggle('Sofort prüfen', 'Die Antwort gilt, sobald genug Ziffern da sind. Sonst mit OK bestätigen.', 'auto');
  toggle('Countdown', 'Drei Sekunden Vorlauf bei Highscore und Blitz.', 'countdown');
  toggle('Vibration', 'Kurz bei richtig, länger bei falsch.', 'buzz', () => buzz(20));
  toggle('Ton', 'Dumpfer Einschlag bei jedem Treffer.', 'sound', () => sound('hit'));
  root.append(list);

  if (installEvent) {
    const b = el('<button type="button" class="btn"><span>Als App installieren</span></button>');
    b.onclick = async () => {
      installEvent.prompt();
      await installEvent.userChoice;
      installEvent = null;
      b.remove();
    };
    root.append(b);
  } else if (!matchMedia('(display-mode: standalone)').matches) {
    root.append(el('<p class="foot-note">Tipp: Im Browser-Menü auf „Zum Startbildschirm hinzufügen“ tippen. Dann startet Dartulator wie eine App, auch ohne Netz.</p>'));
  }

  const reset = el('<button type="button" class="btn btn-quiet"><span>Fortschritt löschen</span></button>');
  let armed = false;
  reset.onclick = () => {
    if (!armed) {
      armed = true;
      reset.firstElementChild.textContent = 'Lernstand wirklich löschen?';
      reset.classList.add('is-armed');
      return;
    }
    resetAll();
    reset.replaceWith(el('<p class="foot-note" role="status">Fortschritt gelöscht. Dein Board ist wieder leer, die Bestenliste bleibt.</p>'));
  };
  root.append(reset);
  root.append(el(`<p class="foot-note">${API
    ? 'Dein Lernstand bleibt auf diesem Gerät. Nur im Highscore-Modus gehen Name, Figur und Punkte an die Online-Bestenliste.'
    : 'Alles bleibt auf diesem Gerät. Es gibt kein Konto und keine Datenübertragung.'}</p>`));
}
