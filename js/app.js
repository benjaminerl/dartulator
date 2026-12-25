// Einstieg: Hash-Navigation, damit die Zurück-Geste von Android überall funktioniert.
import { home, stage } from './screens/home.js';
import { intro } from './screens/intro.js';
import { play } from './screens/play.js';
import { highscore } from './screens/highscore.js';
import { lookup } from './screens/lookup.js';
import { progress, settings } from './screens/progress.js';
import { ICONS } from './ui.js';
import { sendLater } from './online.js';
import { isGreeted, setGreeted, player } from './store.js';
import { openProfile } from './screens/profile.js';

const ROUTES = {
  '': { view: home, tab: 'train', title: 'Dartulator' },
  stufe: { view: stage, tab: 'train', title: 'Stufe' },
  level: { view: intro, title: 'Level' },
  training: { view: play, title: 'Training' },
  highscore: { view: highscore, tab: 'train', title: 'Highscore' },
  nachschlagen: { view: lookup, tab: 'look', title: 'Nachschlagen' },
  fortschritt: { view: progress, tab: 'prog', title: 'Fortschritt' },
  einstellungen: { view: settings, title: 'Einstellungen' },
};

const main = document.querySelector('main');
const tabs = document.querySelector('.tabs');
tabs.innerHTML = `
  <a href="#/" data-tab="train">${ICONS.train}<span>Training</span></a>
  <a href="#/nachschlagen" data-tab="look">${ICONS.book}<span>Nachschlagen</span></a>
  <a href="#/fortschritt" data-tab="prog">${ICONS.chart}<span>Fortschritt</span></a>`;

let leave = null;
const scrolls = new Map();
let current = null;

function render() {
  const [name = '', param] = location.hash.replace(/^#\/?/, '').split('/');
  const route = ROUTES[name] ?? ROUTES[''];
  leave?.();
  leave = null;
  if (current !== null) scrolls.set(current, scrollY);
  current = location.hash;
  main.innerHTML = '';
  main.className = `view-${name || 'home'}`;
  document.title = name ? `${route.title} · Dartulator` : 'Dartulator: Darts-Rechentrainer';
  tabs.hidden = !route.tab;
  tabs.querySelectorAll('a').forEach((a) => {
    if (a.dataset.tab === route.tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  leave = route.view(main, param) ?? null;
  // Übersicht merkt sich die Position, alles andere startet oben.
  scrollTo(0, name === '' ? scrolls.get(location.hash) ?? 0 : 0);
}

addEventListener('hashchange', render);
addEventListener('online', sendLater);
history.scrollRestoration = 'manual';
render();
sendLater();

// Beim ersten Aufruf stellt man sich vor. Mitten in ein Training platzt das Popup nicht.
if (!isGreeted() && !location.hash.startsWith('#/training')) {
  openProfile({
    title: 'Wer spielt?',
    edit: player(),
    skip: 'Später',
    onDone: (saved) => {
      setGreeted();
      if (saved) render();
    },
  });
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // Manche Browser sperren das. Dann läuft die Seite eben nur mit Netz.
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
