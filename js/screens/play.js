import { label, longLabel, colorOf, numOf, playOut, NUMBERS } from '../darts.js';
import { levelById, makeQuestions, mixQuestions, askSkill, LEVELS } from '../levels.js';
import { Session, judge, dartsProblem } from '../session.js';
import { Climb, LIVES } from '../highscore.js';
import { report } from '../online.js';
import { Board, slice } from '../board.js';
import { wire } from '../wire.js';
import {
  prefs, strength, recordAnswer, recordLevel, recordBlitz, passedLevels, weakSkills, player,
} from '../store.js';
import { el, chip, wayMarkup, pips, thousands, ICONS, buzz, sound } from '../ui.js';
import { levelResultView, blitzResultView, roundResultView, scoreResultView } from './result.js';

const BLITZ_SECONDS = 60;
const COUNTDOWN = 3;

/** Stellt die Runde für einen Modus oder ein Level zusammen. */
function setup(id) {
  const ctx = { rng: Math.random, strength };
  if (id === 'tagesrunde') {
    return { name: 'Tagesrunde', back: '#/', questions: mixQuestions(passedLevels(), 12, ctx) };
  }
  if (id === 'schwach') {
    const skills = weakSkills().slice(0, 12);
    if (!skills.length) return null;
    return { name: 'Wackler', back: '#/', questions: skills.map((s) => askSkill(s)) };
  }
  if (id === 'highscore') {
    return player() ? { name: 'Highscore', back: '#/highscore', climb: true } : null;
  }
  if (id === 'blitz') {
    const quick = (l) => !l.checkout && !l.ordered && l.stage.id <= 4;
    const levels = passedLevels().filter(quick);
    return {
      name: 'Blitz', back: '#/', blitz: true, repeat: false,
      questions: mixQuestions(levels.length ? levels : [LEVELS[0], LEVELS[2]], 90, ctx),
    };
  }
  const level = levelById(id);
  if (!level) return null;
  return {
    name: level.name, back: `#/level/${id}`, level, limit: level.limit, repeat: !level.ordered,
    questions: makeQuestions(level, ctx),
  };
}

/** Zeitmessung, die pausiert, solange die Seite verdeckt ist. */
function stopwatch() {
  let start = performance.now();
  let hiddenAt = document.hidden ? start : null;
  let paused = 0;
  const onChange = () => {
    if (document.hidden) hiddenAt = performance.now();
    else if (hiddenAt !== null) {
      paused += performance.now() - hiddenAt;
      hiddenAt = null;
    }
  };
  document.addEventListener('visibilitychange', onChange);
  return {
    reset() {
      start = performance.now();
      paused = 0;
      if (hiddenAt !== null) hiddenAt = start;
    },
    ms: () => (hiddenAt ?? performance.now()) - start - paused,
    stop: () => document.removeEventListener('visibilitychange', onChange),
  };
}

export function play(root, id) {
  const run = setup(id);
  if (!run) return void location.replace(id === 'highscore' ? '#/highscore' : '#/');

  const session = run.climb ? new Climb() : new Session(run.questions, { repeat: run.repeat !== false });
  const clock = stopwatch();
  const total = stopwatch();
  let timer = null;
  let countdown = null;
  let wait = null;
  let onKey = null;
  let busy = false;
  let view = null;

  const page = el(`
    <div class="play">
      <header class="run-top">
        <a class="icon-btn" href="${run.back}" aria-label="Training beenden">${ICONS.close}</a>
        ${run.climb ? `<div class="time"><i></i></div><span class="lives">${lives(LIVES)}</span><strong class="run-count run-points" aria-live="off">0</strong>` : ''}
        ${run.blitz ? '<div class="time"><i></i></div><strong class="run-count" aria-live="off">0</strong>' : ''}
        ${run.blitz || run.climb
          ? ''
          : `<div class="ticks" role="img" aria-label="Verlauf">${run.questions.map(() => '<i></i>').join('')}</div>`}
      </header>
      ${run.limit ? '<div class="time time-slim"><i></i></div>' : ''}
      <p class="ask" aria-live="polite"></p>
      <div class="show"></div>
      <div class="input"></div>
      <section class="sheet" hidden aria-live="assertive"></section>
    </div>`);
  root.append(page);
  const $ = (s) => page.querySelector(s);
  const bar = $('.time i');

  const lead = () => {
    if (session.isRepeat) return '<b>Noch einmal:</b> ';
    return run.climb && session.startsRound && session.round > 1 ? `<b>Runde ${session.round}:</b> ` : '';
  };

  /* ---------- Aufgabe zeigen ---------- */

  function next() {
    clearTimeout(wait);
    const q = session.current;
    if (!q) return finish();
    busy = false;
    onKey = null;
    $('.sheet').hidden = true;
    page.className = `play in-${q.input}${q.input === 'darts' && prefs().input === 'board' ? ' on-board' : ''} show-${q.show.kind}`;
    $('.ask').innerHTML = `${lead()}${q.ask}`;
    const show = $('.show');
    const input = $('.input');
    show.innerHTML = '';
    input.innerHTML = '';
    view = { q, show, input, helper: prefs().helper && !run.climb, submit: (given, extra) => submit(q, given, extra) };
    SHOW[q.show.kind](view);
    INPUT[q.input](view, (fn) => (onKey = fn));
    show.classList.remove('enter');
    void show.offsetWidth;
    show.classList.add('enter');
    clock.reset();
  }

  /* ---------- Antwort werten ---------- */

  function submit(q, given, extra = {}) {
    if (busy) return;
    busy = true;
    view.done = true;
    onKey = null;
    const ms = clock.ms();
    const late = extra.late === true;
    const verdict = late ? { ok: false } : judge(q, given);
    const first = !session.isRepeat;
    const tick = first && page.querySelectorAll('.ticks i')[session.index];
    const gain = session.answer(verdict.ok, ms);
    // Am Highscore spielen auch andere mit, darum bleibt der Lernstand außen vor.
    if (run.climb) showPoints(gain);
    else recordAnswer(q.skill, verdict.ok);
    if (tick) tick.className = verdict.ok ? 'ok' : 'no';
    view.reveal?.(verdict.ok, given);
    page.classList.add(verdict.ok ? 'is-right' : 'is-wrong');
    buzz(verdict.ok ? 14 : [40, 50, 40]);
    sound(verdict.ok ? 'hit' : 'miss');

    if (run.blitz) {
      $('.run-count').textContent = session.right;
      if (!verdict.ok) sheet(q, given, verdict, late, false);
      wait = setTimeout(next, verdict.ok ? 260 : 1500);
    } else if (verdict.ok && (run.climb || !verdict.note)) {
      wait = setTimeout(next, q.input === 'board' || q.input === 'darts' ? 650 : 420);
    } else {
      sheet(q, given, verdict, late, true);
    }
  }

  function showPoints(gain) {
    $('.run-count').textContent = thousands(session.points);
    if (gain) $('.run-count').append(el(`<small class="gain">+${gain}</small>`));
    else $('.lives').innerHTML = lives(session.lives);
  }

  function sheet(q, given, verdict, late, button) {
    const s = $('.sheet');
    const { title, body } = explain(q, given, verdict, late);
    s.className = `sheet ${verdict.ok ? 'sheet-good' : 'sheet-bad'}`;
    s.innerHTML = `<h2>${title}</h2>${body}${button ? `<button type="button" class="btn btn-ink"><span>${session.current ? 'Weiter' : 'Zum Ergebnis'}</span></button>` : ''}`;
    s.hidden = false;
    if (!button) return;
    const go = s.querySelector('.btn');
    go.onclick = next;
    // Kurz warten, damit ein schneller Tipp auf die Tastatur nicht gleich weiterblättert.
    go.disabled = true;
    wait = setTimeout(() => {
      go.disabled = false;
      go.focus({ preventScroll: true });
    }, 350);
  }

  function finish() {
    cleanup();
    stopCurrent = null;
    const sum = session.summary(run.level?.par ?? 0);
    root.innerHTML = '';
    scrollTo(0, 0);
    const again = () => {
      root.innerHTML = '';
      stopCurrent = play(root, id);
    };
    if (run.climb) scoreResultView(root, player().name, sum, sum.points ? report(player().name, sum.points) : null, again);
    else if (run.blitz) blitzResultView(root, sum, recordBlitz(sum.right), again);
    else if (run.level) levelResultView(root, run.level, sum, recordLevel(run.level.id, sum), again);
    else roundResultView(root, run.name, sum, again);
  }

  /* ---------- Uhr und Tastatur ---------- */

  /** Zählt herunter und startet dann. Ist die Seite verdeckt, hält der Countdown an. */
  function countIn(start) {
    let shown = 0;
    page.classList.add('in-countdown');
    $('.ask').textContent = run.name;
    clock.reset();
    const tick = () => {
      const left = COUNTDOWN - Math.floor(clock.ms() / 1000);
      if (left <= 0) {
        clearInterval(countdown);
        return start();
      }
      if (left === shown) return;
      shown = left;
      $('.show').innerHTML = `<div class="countdown">${wire(left)}</div>`;
    };
    tick();
    countdown = setInterval(tick, 50);
  }

  function begin() {
    total.reset();
    next();
    if (run.limit || run.blitz || run.climb) startTimer();
  }

  function startTimer() {
    timer = setInterval(() => {
      if (run.blitz) {
        const left = 1 - total.ms() / (BLITZ_SECONDS * 1000);
        bar.style.transform = `scaleX(${Math.max(0, left)})`;
        bar.classList.toggle('low', left < 0.17);
        if (left <= 0) finish();
      } else if (!busy) {
        const left = 1 - clock.ms() / ((run.limit ?? session.limit) * 1000);
        bar.style.transform = `scaleX(${Math.max(0, left)})`;
        bar.classList.toggle('low', left < 0.35);
        if (left <= 0) submit(session.current, null, { late: true });
      }
    }, 80);
  }
  const keydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    onKey?.(e);
  };
  addEventListener('keydown', keydown);

  function cleanup() {
    clearInterval(timer);
    clearInterval(countdown);
    clearTimeout(wait);
    clock.stop();
    total.stop();
    removeEventListener('keydown', keydown);
  }

  let stopCurrent = () => {
    cleanup();
    // Wer mittendrin aufhört, behält seine Punkte.
    if (run.climb && session.points) report(player().name, session.points);
  };
  if (prefs().countdown && (run.climb || run.blitz)) countIn(begin);
  else begin();
  return () => stopCurrent?.();
}

const lives = (n) => pips(n).replace(/aria-label="[^"]*"/, `aria-label="Noch ${n} von ${LIVES} Darts"`);

/* ---------- Darstellung der Aufgabe ---------- */

const BULL_PLACE = { S25: 'Ring um die Mitte', D25: 'Genau in der Mitte' };

/** Feldname groß: Zahlen aus Draht, die beiden Bulls als Wort. */
function fieldName(id, size) {
  if (numOf(id) === 25) return `<strong class="bull-name">${longLabel(id)}</strong>`;
  return wire(id[0] === 'S' ? numOf(id) : id, size, longLabel(id));
}

const SHOW = {
  field({ q, show }) {
    const { id } = q.show;
    show.innerHTML = `<div class="q-field">${slice(id)}<div>${fieldName(id, 'wire-xl')}<p>${BULL_PLACE[id] ?? longLabel(id)}</p></div></div>`;
  },
  reverse({ q, show }) {
    const { value: v, ring } = q.show;
    show.innerHTML = `<div class="q-field">${slice(`${ring}20`)}<div>${wire(v, 'wire-xl')}<p>Punkte im ${ring === 'D' ? 'Doppelring' : 'Triplering'}</p></div></div>`;
  },
  target({ q, show }) {
    const { id, wedge } = q.show;
    show.innerHTML = `<div class="q-target">${fieldName(id, 'wire-l')}<p>${
      wedge ? 'irgendwo im Segment' : BULL_PLACE[id] ?? longLabel(id)
    }</p></div>`;
  },
  wedge(view) {
    const { num, revealed, solved = 'all' } = view.q.show;
    const board = new Board({ numbers: revealed, label: 'Dartscheibe ohne Zahlen, ein Segment leuchtet' });
    board.markWedge(num, 'ask');
    view.show.append(wrapBoard(board));
    view.reveal = () => {
      board.unmark('ask');
      board.markWedge(num, 'good', false);
      board.setNumbers(solved);
    };
  },
  darts({ q, show }) {
    const { ids, rest } = q.show;
    show.innerHTML = `
      ${rest ? `<div class="q-rest"><small>Rest</small>${wire(rest, 'wire-l')}</div>` : ''}
      <div class="q-darts n${ids.length}">${ids.map((id) => `<figure>${slice(id)}<figcaption>${chip(id)}</figcaption></figure>`).join('')}</div>`;
  },
  board(view) {
    const { darts, rest } = view.q.show;
    const board = new Board({ numbers: 'none', label: 'Dartscheibe ohne Zahlen mit drei Darts' });
    darts.forEach((d) => board.addDart(d.x, d.y));
    // Rest und Antwort teilen sich eine Zeile, damit das Board groß bleibt.
    view.answerRow = el(`<div class="answer-row">${rest ? wire(rest, 'wire-m', `Rest ${rest}`) : ''}</div>`);
    view.show.append(wrapBoard(board), view.answerRow);
    view.reveal = () => board.setNumbers('all');
  },
  minus({ q, show }) {
    show.innerHTML = `<div class="q-minus">${wire(q.show.rest, 'wire-xl')}<div class="minus-line">${wire(`−${q.show.score}`, 'wire-l soft', `minus ${q.show.score}`)}</div></div>`;
  },
  checkout({ q, show }) {
    show.innerHTML = `<div class="q-out"><small>Rest</small>${wire(q.show.rest, 'wire-xl')}</div>`;
  },
  story({ q, show }) {
    const { from, aim, hit } = q.show;
    const text = aim === hit ? `${chip(hit)} getroffen` : `Auf ${chip(aim)} gezielt, ${chip(hit)} getroffen`;
    show.innerHTML = `<div class="q-out"><small>Rest vor dem Wurf</small>${wire(from, 'wire-xl')}<p class="story">${text}</p></div>`;
  },
};

function wrapBoard(board) {
  const w = el('<div class="board-wrap"></div>');
  w.append(board.el);
  return w;
}

/* ---------- Eingabearten ---------- */

const INPUT = {
  number(view, keys) {
    const { q, show, input } = view;
    const need = String(q.answer).length;
    let typed = '';
    const out = el('<output class="typed" aria-label="Deine Antwort"></output>');
    (view.answerRow ?? show).append(out);
    const draw = () => {
      out.innerHTML = typed ? wire(typed, 'wire-m') : '<i class="caret"></i>';
    };
    const send = () => typed && view.submit(Number(typed));
    const press = (k) => {
      if (k === 'del') typed = typed.slice(0, -1);
      else if (k === 'ok') return send();
      else if (typed.length < 3) typed += k;
      draw();
      if (k !== 'del' && prefs().auto && typed.length >= need) send();
    };
    const pad = el(`<div class="keypad" role="group" aria-label="Ziffern">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-k="${n}">${n}</button>`).join('')}
      <button type="button" data-k="del" aria-label="Löschen">${ICONS.undo}</button>
      <button type="button" data-k="0">0</button>
      <button type="button" data-k="ok" class="key-ok">OK</button>
    </div>`);
    onPress(pad, (b) => press(b.dataset.k));
    input.append(pad);
    keys((e) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') press('del');
      else if (e.key === 'Enter') {
        e.preventDefault();
        press('ok');
      }
    });
    draw();
  },

  pick(view) {
    const grid = el(`<div class="grid20" role="group" aria-label="Zahlen">${NUMBERS.map((n) => `<button type="button" data-n="${n}">${n}</button>`).join('')}</div>`);
    onPress(grid, (b) => {
      if (view.done) return;
      const n = Number(b.dataset.n);
      b.classList.add(n === view.q.answer ? 'hit' : 'miss');
      if (n !== view.q.answer) grid.querySelector(`[data-n="${view.q.answer}"]`).classList.add('hit');
      view.submit(n);
    });
    view.input.append(grid);
  },

  yesno(view) {
    const box = el('<div class="yesno"><button type="button" data-v="1">Geht</button><button type="button" data-v="">Geht nicht</button></div>');
    onPress(box, (b) => view.submit(Boolean(b.dataset.v)));
    view.input.append(box);
  },

  board(view) {
    const { q } = view;
    const wedge = q.match === 'wedge';
    const board = new Board({
      numbers: 'none', aim: wedge ? 'wedge' : 'exact', label: 'Dartscheibe ohne Zahlen, tippe auf das gesuchte Feld',
      onThrow: (hit) => {
        if (view.done) return;
        board.lock();
        board.addDart(hit.x, hit.y);
        view.submit(hit);
      },
    });
    const mark = (target, kind) => (wedge ? target !== 25 && board.markWedge(target, kind, false) : board.mark(target, kind));
    view.reveal = (ok, given) => {
      if (!ok && given) mark(wedge ? given.wedge : given.id, 'bad');
      mark(q.answer, 'good');
      if (!ok) board.setNumbers('all');
    };
    view.input.append(wrapBoard(board));
  },

  darts(view, keys) {
    const { q, show, input } = view;
    const onBoard = prefs().input === 'board';
    const thrown = [];
    let board;
    const row = el(`<div class="slots"><ol>${Array.from({ length: q.max }, () => '<li></li>').join('')}</ol>
      <button type="button" class="slot-undo" aria-label="Letzten Dart zurücknehmen">${ICONS.undo}</button></div>`);
    show.append(row);
    if (view.helper && q.goal !== 'stellen' && q.max > 1) show.append(el('<p class="helper" aria-live="polite"></p>'));

    const draw = (preview = '') => {
      row.querySelectorAll('li').forEach((li, i) => {
        li.className = i === thrown.length ? 'now' : '';
        li.innerHTML = thrown[i] ? chip(thrown[i]) : i === thrown.length && preview ? `<span class="preview">${preview}</span>` : '';
      });
      row.querySelector('.slot-undo').disabled = !thrown.length;
      const helper = show.querySelector('.helper');
      if (helper) helper.textContent = thrown.length ? `Zwischenrest ${playOut(q.rest, thrown, q.max).left}` : `Rest ${q.rest}`;
    };
    const undo = () => {
      if (view.done || !thrown.pop()) return;
      board?.popDart();
      draw();
    };
    const add = (id) => {
      if (view.done || thrown.length >= q.max) return;
      thrown.push(id);
      draw();
      if (q.goal === 'stellen' || playOut(q.rest, thrown, q.max).state !== 'offen') {
        board?.lock();
        row.querySelector('.slot-undo').disabled = true;
        view.submit(thrown);
      } else sound('hit');
    };
    row.querySelector('.slot-undo').onclick = undo;
    keys((e) => e.key === 'Backspace' && undo());

    if (onBoard) {
      const ring = prefs().ring;
      board = new Board({
        numbers: ring ? 'all' : 'none', aim: 'exact', label: 'Dartscheibe, tippe auf deine Ziele',
        onAim: (hit) => draw(!hit ? '' : ring || numOf(hit.id) === 25 ? label(hit.id) : longLabel(hit.id).split(' ')[0]),
        onThrow: (hit) => {
          if (view.done) return;
          board.addDart(hit.x, hit.y);
          add(hit.id);
        },
      });
      view.reveal = (ok) => {
        if (ok) return;
        board.setNumbers('all');
        board.mark([...new Set(q.way)], 'good');
      };
      input.append(wrapBoard(board));
    } else {
      input.append(fieldPicker(q.max === 1 && !q.goal ? 'D' : 'T', q.rest, add));
    }
    draw();
  },
};

/** Ringwahl oben, Zahlen darunter. Die Tasten tragen die echten Boardfarben. */
function fieldPicker(start, rest, onPick) {
  let ring = rest <= 60 && start === 'T' ? 'S' : start;
  const box = el(`<div class="picker">
    <div class="rings" role="group" aria-label="Ring">${[['S', 'Single'], ['D', 'Doppel'], ['T', 'Triple']]
      .map(([r, t]) => `<button type="button" data-r="${r}">${t}</button>`)
      .join('')}</div>
    <div class="grid20 in-color" role="group" aria-label="Felder">${NUMBERS.map((n) => `<button type="button" data-n="${n}"></button>`).join('')}</div>
    <div class="bulls"><button type="button" class="k-gruen" data-id="S25">Single Bull</button><button type="button" class="k-rot" data-id="D25">Bullseye</button></div>
  </div>`);
  const draw = () => {
    box.querySelectorAll('.rings button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.r === ring)));
    box.querySelectorAll('.grid20 button').forEach((b) => {
      const id = ring + b.dataset.n;
      b.className = `k-${colorOf(id)}`;
      b.textContent = label(id);
      b.setAttribute('aria-label', longLabel(id));
    });
  };
  onPress(box, (b) => {
    if (b.dataset.r) {
      ring = b.dataset.r;
      draw();
    } else onPick(b.dataset.id ?? ring + b.dataset.n);
  });
  draw();
  return box;
}

/** Reagiert schon beim Aufsetzen des Fingers, bleibt aber per Tastatur bedienbar. */
function onPress(box, handler) {
  box.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button');
    if (!b || e.button > 0) return;
    e.preventDefault();
    b.classList.add('down');
    setTimeout(() => b.classList.remove('down'), 120);
    handler(b);
  });
  box.addEventListener('click', (e) => {
    // Nur Tastatur und Screenreader, Zeigergeräte sind oben schon behandelt.
    const b = e.target.closest('button');
    if (b && e.detail === 0) handler(b);
  });
}

/* ---------- Auflösung ---------- */

const lines = (text) => (text ? text.split('\n').map((l) => `<p class="why">${l}</p>`).join('') : '');

function explain(q, given, verdict, late) {
  const title = late ? 'Zeit abgelaufen' : verdict.ok ? 'Passt!' : 'Daneben';
  if (q.input === 'darts') {
    if (verdict.ok) {
      return {
        title,
        body: verdict.note === 'way' ? `<p class="why">Üblicher ist dieser Weg:</p>${wayMarkup(q.rest, q.way)}` : `<p class="why">${verdict.note}</p>`,
      };
    }
    const problem = given ? `<p class="why">${dartsProblem(q, given)}</p>` : '';
    return { title, body: `${problem}${lines(q.why)}${q.goal === 'stellen' ? '' : wayMarkup(q.rest, q.way)}` };
  }
  if (q.input === 'yesno') {
    return { title: q.answer ? 'Geht doch' : 'Geht nicht', body: lines(q.why) };
  }
  if (q.input === 'board') return { title, body: lines(q.why) };
  return { title, body: `<div class="sheet-answer">${wire(q.answer, 'wire-l')}<div>${lines(q.why)}</div></div>` };
}

