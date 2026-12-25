// Fortschritt und Einstellungen im Browser speichern.
import { FIELDS, FINISHES } from './darts.js';
import { LEVELS } from './levels.js';
import { cleanName, cleanLook, keyOf, submitScore, findScore, reviveScores } from './scores.js';
import { API } from './server.js';

const KEY = 'dartulator.v1';

const fresh = () => ({
  skills: {}, // Kennung -> { s: Serie 0–3 (−1 = zuletzt falsch), r: richtig, w: falsch }
  levels: {}, // Level -> { darts, right, count, avg, plays }
  days: { last: null, streak: 0, best: 0 },
  answers: { right: 0, wrong: 0 },
  blitz: 0,
  greeted: false, // Popup beim ersten Aufruf schon gezeigt
  players: [], // aktueller zuerst: { name, look, played }
  board: { list: [], count: 0 }, // Online-Bestenliste vom letzten Abruf: { name, points, at, look }
  waiting: [], // Ergebnisse, die noch eingetragen werden
  scores: [], // Bestenliste dieses Geräts, solange es keinen Server gibt
  prefs: { input: 'pick', ring: true, helper: false, auto: true, countdown: true, buzz: true, sound: false },
});

const PLAYERS_MAX = 5;

/** Setzt einen Spieler an die erste Stelle, { name, look, played } */
const putFirst = (list, entry) => [entry, ...list.filter((p) => keyOf(p.name) !== keyOf(entry.name))].slice(0, PLAYERS_MAX);

function revivePlayers(data) {
  // Vor der Spielerfigur gab es nur den zuletzt benutzten Namen und die Bestenliste.
  const list = Array.isArray(data.players) ? data.players : [{ name: data.player }, ...reviveScores(data.scores)].map((p) => ({ ...p, played: true }));
  return list
    .map((p) => ({ name: cleanName(p?.name), look: cleanLook(p?.look), played: p?.played === true }))
    .filter((p) => p.name)
    .reduceRight(putFirst, []);
}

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
    if (Array.isArray(base[key]) || typeof data[key] !== typeof base[key] || data[key] === null) continue;
    base[key] = typeof base[key] === 'object' ? { ...base[key], ...data[key] } : data[key];
  }
  base.board = { list: reviveScores(base.board.list), count: Number(base.board.count) || 0 };
  base.waiting = reviveScores(data.waiting);
  base.scores = reviveScores(data.scores);
  base.players = revivePlayers(data);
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

/* ---------- Spieler ---------- */

/** Wer gerade spielt, { name, look, played } oder null. */
export const player = () => state.players[0] ?? null;
/** Alle Spieler dieses Geräts, der aktuelle zuerst. */
export const players = () => state.players;
const knownPlayer = (name) => state.players.find((p) => keyOf(p.name) === keyOf(name));

/** Speichert Name und Figur und macht den Spieler zum aktuellen. replaces ist der alte Name beim Umbenennen. */
export function savePlayer({ name, look }, replaces = name) {
  const entry = { name: cleanName(name), look: cleanLook(look), played: knownPlayer(name)?.played ?? false };
  state.players = putFirst(state.players.filter((p) => keyOf(p.name) !== keyOf(replaces)), entry);
  save();
  return entry;
}

export function choosePlayer(name) {
  const entry = knownPlayer(name);
  if (entry) state.players = putFirst(state.players, entry);
  save();
}

/** Das Popup beim ersten Aufruf kommt genau einmal. */
export const isGreeted = () => state.greeted;
export function setGreeted() {
  state.greeted = true;
  save();
}

/* ---------- Highscore ---------- */

/** Mit Server: letzter Abruf und eigene Ergebnisse, die noch warten. Ohne: die Liste dieses Geräts. */
export const scores = () => (API ? state.waiting.reduce(submitScore, state.board.list) : state.scores);
export const scoreCount = () => Math.max(API ? state.board.count : 0, scores().length);
export const scoreOf = (name) => findScore(scores(), name);

export function setBoard({ list, count }) {
  state.board = { list: reviveScores(list), count };
  save();
}

const markPlayed = (name) => {
  const entry = knownPlayer(name);
  if (entry) entry.played = true;
};

export const waiting = () => state.waiting;
/** Merkt ein Ergebnis vor. Die Figur kommt vom Spieler dieses Geräts. */
export function addWaiting({ name, points, at, look }) {
  markPlayed(name);
  state.waiting = submitScore(state.waiting, { name, points, at, look: look ?? knownPlayer(name)?.look });
  save();
}
export function dropWaiting(entry) {
  state.waiting = state.waiting.filter((e) => e !== entry);
  save();
}

/** Einträge aus der Zeit ohne Server. Online gehen sie erst auf Wunsch. */
export const localScores = () => (API ? state.scores : []);
export function clearLocalScores() {
  state.scores = [];
  save();
}

/** Trägt ein Ergebnis nur auf diesem Gerät ein, Antwort wie vom Server. */
export function addLocal({ name, points }) {
  const old = findScore(state.scores, name)?.points ?? null;
  markPlayed(name);
  state.scores = submitScore(state.scores, { name, points, look: knownPlayer(name)?.look });
  save();
  const mine = findScore(state.scores, name);
  return { better: points > (old ?? 0), old, count: state.scores.length, mine: { ...mine, rank: state.scores.indexOf(mine) + 1 } };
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

/** Löscht den Lernstand. Einstellungen und alles zum Highscore bleiben. */
export function resetAll() {
  const { skills, levels, days, answers: a, blitz } = fresh();
  Object.assign(state, { skills, levels, days, answers: a, blitz });
  save();
}
