import { STAGES } from '../levels.js';
import { Board, stageIcon } from '../board.js';
import { strength, learnedFields, upNext, levelDarts, weakSkills, blitzBest, streak, scores, player } from '../store.js';
import { avatar, lookFor } from '../avatar.js';
import { openProfile } from './profile.js';
import { el, pips, thousands, ICONS } from '../ui.js';

export function home(root) {
  const next = upNext();
  const learned = learnedFields();
  const days = streak().now;
  const weak = weakSkills().length;
  const fresh = !STAGES.some((s) => s.levels.some((l) => levelDarts(l.id) > 0));

  const me = player();
  const top = el(`
    <header class="home-top">
      <h1 class="word">Dartulator</h1>
      <button type="button" class="me">${me ? avatar(lookFor(me.name, me.look)) : 'Name festlegen'}</button>
      <a class="icon-btn" href="#/einstellungen" aria-label="Einstellungen">${ICONS.gear}</a>
    </header>`);
  const meButton = top.querySelector('.me');
  if (me) meButton.setAttribute('aria-label', `Spieler ${me.name} ändern`);
  meButton.onclick = () =>
    openProfile({
      title: me ? 'Dein Spieler' : 'Wer spielt?',
      edit: me,
      onDone: (saved) => {
        if (!saved || !top.isConnected) return;
        root.innerHTML = '';
        home(root);
      },
    });
  root.append(top);

  const horizon = el('<a class="horizon" href="#/fortschritt" aria-label="Zum Fortschritt"></a>');
  horizon.append(new Board({ level: strength, label: `${learned} von 62 Feldern sitzen` }).el);
  root.append(horizon);

  root.append(el(`
    <section class="next">
      <p class="next-count"><strong>${learned}</strong> von 62 Feldern sitzen${days > 1 ? ` <span>${days} Tage in Folge</span>` : ''}</p>
      ${next
        ? `<a class="btn btn-main" href="#/level/${next.id}">
            <span>${fresh ? 'Mit Stufe 1 anfangen' : 'Weiter trainieren'}</span>
            <small>Stufe ${next.stage.id}, Level ${next.no}: ${next.name}</small>
          </a>`
        : '<p class="next-done">Alle Level mit drei Darts geschafft. Halte es mit der Tagesrunde frisch.</p>'}
      ${learned === 0 ? '<p class="next-hint">Jede richtige Antwort färbt ein Stück deines Boards. Nach drei Treffern in Folge sitzt ein Feld.</p>' : ''}
    </section>`));

  const [best] = scores();
  const quick = el(`
    <nav class="quick" aria-label="Zwischendurch">
      <a class="quick-lead" href="#/highscore"><strong>Highscore</strong><small></small>${best ? `<b>${thousands(best.points)}</b>` : ''}</a>
      <a href="#/training/tagesrunde"><strong>Tagesrunde</strong><small>12 Aufgaben gemischt</small></a>
      <a href="#/training/blitz"><strong>Blitz</strong><small>${blitzBest() ? `Bestwert ${blitzBest()}` : '60 Sekunden'}</small></a>
      ${weak
        ? `<a href="#/training/schwach"><strong>Wackler</strong><small>${weak} offen</small></a>`
        : '<span class="is-off"><strong>Wackler</strong><small>nichts offen</small></span>'}
    </nav>`);
  quick.querySelector('.quick-lead small').textContent = best ? `Platz 1: ${best.name}` : 'Spiel um Platz 1 der Bestenliste';
  root.append(quick);

  const list = el('<ol class="stages" aria-label="Stufen"></ol>');
  for (const stage of STAGES) {
    const got = stage.levels.reduce((s, l) => s + levelDarts(l.id), 0);
    const li = el(`
      <li><a class="stage-row" href="#/stufe/${stage.id}">
        <span class="stage-text">
          <small>Stufe ${stage.id}</small>
          <strong>${stage.name}</strong>
          <span>${stage.text}</span>
          <span class="meter" role="img" aria-label="${got} von ${stage.levels.length * 3} Darts">${stage.levels
            .map((l) => `<i class="m${levelDarts(l.id)}"></i>`)
            .join('')}</span>
        </span>
      </a></li>`);
    li.firstElementChild.prepend(stageIcon(stage.id));
    list.append(li);
  }
  root.append(list);
}

export function stage(root, id) {
  const st = STAGES.find((s) => s.id === Number(id));
  if (!st) return void location.replace('#/');
  const next = upNext();
  root.append(el(`<header class="topbar"><a class="icon-btn" href="#/" aria-label="Zurück">${ICONS.back}</a><span class="topbar-title">Stufe ${st.id}</span></header>`));
  const head = el(`<section class="stage-head"><div><h1>${st.name}</h1><p>${st.text}</p></div></section>`);
  head.append(stageIcon(st.id));
  root.append(head);
  root.append(el(`
    <ol class="levels">
      ${st.levels
        .map(
          (l) => `<li><a class="level-row${next?.id === l.id ? ' is-next' : ''}" href="#/level/${l.id}">
            <span class="level-no">${l.no}</span>
            <span class="level-text"><strong>${l.name}</strong><span>${l.text}</span></span>
            ${pips(levelDarts(l.id))}
          </a></li>`,
        )
        .join('')}
    </ol>`));
}
