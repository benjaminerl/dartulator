import { levelById } from '../levels.js';
import { levelResult, prefs, setPref } from '../store.js';
import { el, topbar, pips, seconds, segmented, bindSegmented } from '../ui.js';

/** Auswahl, wie Checkouts eingegeben werden. */
export function checkoutOptions(onChange = () => {}) {
  const box = el('<div class="options"></div>');
  const row = (title, name, options, current, apply) => {
    const r = el(`<div class="option" data-name="${name}"><span>${title}</span>${segmented(title, options, current)}</div>`);
    bindSegmented(r.querySelector('.seg'), (v) => {
      apply(v);
      sync();
      onChange();
    });
    return r;
  };
  const yesNo = [['an', 'An'], ['aus', 'Aus']];
  const p = prefs();
  box.append(
    row('Eingabe', 'input', [['pick', 'Felder wählen'], ['board', 'Aufs Board tippen']], p.input, (v) => setPref('input', v)),
    row('Zahlenring', 'ring', yesNo, p.ring ? 'an' : 'aus', (v) => setPref('ring', v === 'an')),
    row('Zwischenrest zeigen', 'helper', yesNo, p.helper ? 'an' : 'aus', (v) => setPref('helper', v === 'an')),
  );
  const sync = () => {
    box.querySelector('[data-name="ring"]').hidden = prefs().input !== 'board';
  };
  sync();
  return box;
}

export function intro(root, id) {
  const level = levelById(id);
  if (!level) return void location.replace('#/');
  const best = levelResult(id);
  root.append(el(topbar(`Stufe ${level.stage.id}, Level ${level.no}`, `#/stufe/${level.stage.id}`)));

  const page = el(`
    <article class="intro">
      <h1>${level.name}</h1>
      <p class="intro-text">${level.text}</p>
      <section class="trick"><h2>So geht’s</h2><p>${level.trick}</p></section>
      <section class="goals">
        <h2>${level.leg ? 'Ein Leg' : `${level.n} Aufgaben`}</h2>
        <ul>
          <li>${pips(1)}<span>3 von 4 richtig</span></li>
          <li>${pips(2)}<span>9 von 10 richtig</span></li>
          <li>${pips(3)}<span>Alles richtig, im Schnitt unter ${seconds(level.par)}</span></li>
        </ul>
        ${best ? `<p class="best">Dein Bestes: ${best.right} von ${best.count}${best.right ? `, im Schnitt ${seconds(best.avg)}` : ''}</p>` : ''}
      </section>
    </article>`);
  if (level.checkout) page.querySelector('.trick').after(checkoutOptions());
  root.append(page);
  root.append(el(`<footer class="dock"><a class="btn btn-main" href="#/training/${level.id}"><span>Los</span></a></footer>`));
}
