// Fortschritt und Einstellungen im Browser speichern.
import { FIELDS, FINISHES } from './darts.js';
import { LEVELS } from './levels.js';
import { cleanName, submitScore, findScore, reviveScores } from './highscore.js';

const KEY = 'dartulator.v1';

const fresh = () => ({
  skills: {}, // Kennung -> { s: Serie 0–3 (−1 = zuletzt falsch), r: richtig, w: falsch }
  levels: {}, // Level -> { darts, right, count, avg, plays }
  days: { last: null, streak: 0, best: 0 },
  answers: { right: 0, wrong: 0 },
  blitz: 0,
  scores: [], // Bestenliste, beste zuerst: { name, points, at }
  player: '', // zuletzt benutzter Name
  prefs: { input: 'pick', ring: true, helper: false, auto: true, buzz: true, sound: false },
});

/** Führt gespeicherte Daten mit den Vorgaben zusammen; Kaputtes wird verworfen. */
export function revive(raw) {
  const base = fresh();
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return base;
  }
  if (!data || typeof data !== 'object') return base;
  for (const key of Object.keys(base)) {
    if (key === 'scores' || typeof data[key] !== typeof base[key] || data[key] === null) continue;
    base[key] = typeof base[key] === 'object' ? { ...base[key], ...data[key] } : data[key];
  }
  base.scores = reviveScores(data.scores);
  base.player = cleanName(base.player);
  return base;
}

let state;
try {
  state = revive(localStorage.getItem(KEY));
} catch {
  state = fresh();
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Privater Modus oder voller Speicher: weiter ohne Sichern.
  }
}

const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export const prefs = () => state.prefs;
export function setPref(name, val) {
  state.prefs[name] = val;
  save();
}

export const strength = (skill) => state.skills[skill]?.s ?? 0;

export function recordAnswer(skill, ok) {
  state.answers[ok ? 'right' : 'wrong']++;
  if (skill) {
    const e = (state.skills[skill] ??= { s: 0, r: 0, w: 0 });
    e[ok ? 'r' : 'w']++;
    // Ein Fehler wirft gelernte Felder zurück, löscht sie aber nicht ganz.
    e.s = ok ? Math.min(3, Math.max(0, e.s) + 1) : e.s >= 3 ? 1 : -1;
  }
  const today = dayKey();
  if (state.days.last !== today) {
    const y = new Date();
    y.setDate(y.getDate() - 1);
    state.days.streak = state.days.last === dayKey(y) ? state.days.streak + 1 : 1;
    state.days.best = Math.max(state.days.best, state.days.streak);
    state.days.last = today;
  }
  save();
}

/** Speichert die Runde, behält das beste Ergebnis. Gibt true bei neuer Bestleistung zurück. */
export function recordLevel(id, sum) {
  const old = state.levels[id];
  const better = !old || sum.darts > old.darts || (sum.darts === old.darts && sum.right > old.right);
  state.levels[id] = {
    ...(better ? { darts: sum.darts, right: sum.right, count: sum.count, avg: sum.avg } : old),
    plays: (old?.plays ?? 0) + 1,
  };
  save();
  return Boolean(old) && better;
}

export function recordBlitz(points) {
  const best = points > state.blitz;
  if (best) state.blitz = points;
  save();
  return best;
}

export const scores = () => state.scores;
export const scoreOf = (name) => findScore(state.scores, name);
export const player = () => state.player;

export function setPlayer(name) {
  state.player = cleanName(name);
  save();
}

/** Trägt ein Spiel in die Bestenliste ein: { better, old, rank } */
export function recordScore(name, points) {
  const { list, ...outcome } = submitScore(state.scores, name, points);
  state.scores = list;
  save();
  return outcome;
}

export function removeScore(name) {
  const entry = scoreOf(name);
  state.scores = state.scores.filter((e) => e !== entry);
  save();
}

export const blitzBest = () => state.blitz;
export const levelResult = (id) => state.levels[id] ?? null;
export const levelDarts = (id) => state.levels[id]?.darts ?? 0;
export const upNext = () => LEVELS.find((l) => levelDarts(l.id) === 0) ?? LEVELS.find((l) => levelDarts(l.id) < 3) ?? null;
export const passedLevels = () => LEVELS.filter((l) => levelDarts(l.id) > 0);

export function streak() {
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const alive = [dayKey(), dayKey(y)].includes(state.days.last);
  return { now: alive ? state.days.streak : 0, best: state.days.best };
}

export const answers = () => state.answers;
export const learnedFields = () => FIELDS.filter((id) => strength(id) >= 3).length;
export const learnedFinishes = () => FINISHES.filter((r) => strength(`C${r}`) >= 3).length;

/** Was zuletzt oder oft danebenging, schlimmste zuerst. */
export function weakSkills() {
  return Object.entries(state.skills)
    .filter(([, e]) => e.w > 0 && e.s < 3)
    .sort(([, a], [, b]) => a.s - b.s || b.w - a.w)
    .map(([id]) => id);
}

/** Löscht den Lernstand. Einstellungen und Bestenliste bleiben. */
export function resetAll() {
  const { prefs: p, scores: s, player: n } = state;
  state = { ...fresh(), prefs: p, scores: s, player: n };
  save();
}
