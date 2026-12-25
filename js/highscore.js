// Highscore-Modus: Spielablauf, Punkte und Bestenliste. Ohne DOM.
import { levelById, makeQuestions, shuffle } from './levels.js';

export const LIVES = 3;
export const PER_ROUND = 5;
export const NAME_MAX = 16;

/** Aus welchen Leveln die Aufgaben einer Runde kommen. Unabhängig vom Lernstand, damit alle dasselbe Spiel haben. */
export const ROUNDS = [
  ['1-1', '1-3', '2-1'],
  ['1-2', '2-2', '3-1'],
  ['1-4', '2-3', '3-2'],
  ['1-5', '1-6', '2-4', '3-3'],
  ['2-5', '3-4', '4-1', '5-1'],
  ['2-7', '4-2', '5-2', '5-3'],
  ['3-5', '4-3', '5-4', '5-5'],
  ['3-6', '4-4', '6-1', '6-4'],
  ['4-5', '5-6', '6-2', '6-3'],
  ['4-5', '5-7', '5-8', '6-2'],
];

/** Sekunden für eine Aufgabe. Nach der letzten festen Runde wird es immer knapper. */
export function limitFor(level, round) {
  const extra = Math.max(0, round - ROUNDS.length);
  return (level.par * 2 + 3) * 0.93 ** extra;
}

/** Runde 1 gibt 10 bis 20 Punkte, Runde 2 gibt 20 bis 40 und so weiter, je nach Tempo. */
export function pointsFor(round, ms, limit) {
  const left = Math.min(1, Math.max(0, 1 - ms / 1000 / limit));
  return Math.round(round * 10 * (1 + left));
}

/** Ein Spiel: immer schwerer, bis drei Antworten danebengehen. */
export class Climb {
  constructor(rng = Math.random) {
    this.rng = rng;
    this.points = 0;
    this.lives = LIVES;
    this.right = 0;
    this.misses = [];
    this.asked = 0;
    this.seen = new Set();
    this.isRepeat = false;
    this.advance();
  }

  get round() {
    return Math.floor(this.asked / PER_ROUND) + 1;
  }

  get startsRound() {
    return this.asked % PER_ROUND === 0;
  }

  advance() {
    if (this.lives === 0) {
      this.current = null;
      return;
    }
    if (this.startsRound) this.order = shuffle(ROUNDS[Math.min(this.round, ROUNDS.length) - 1], this.rng);
    const level = levelById(this.order[(this.asked % PER_ROUND) % this.order.length]);
    this.limit = limitFor(level, this.round);
    this.current = this.draw(level);
    this.seen.add(this.current.key);
  }

  /** Möglichst etwas, das in diesem Spiel noch nicht dran war. */
  draw(level) {
    const ctx = { rng: this.rng, strength: () => 0 };
    const pool = makeQuestions(level, ctx);
    return pool.find((q) => !this.seen.has(q.key)) ?? pool[0];
  }

  /** Wertet die laufende Aufgabe und gibt die gewonnenen Punkte zurück. */
  answer(ok, ms) {
    const gain = ok ? pointsFor(this.round, ms, this.limit) : 0;
    this.points += gain;
    if (ok) this.right++;
    else {
      this.lives--;
      this.misses.push(this.current);
    }
    this.lastRound = this.round;
    this.asked++;
    this.advance();
    return gain;
  }

  summary() {
    return { points: this.points, right: this.right, round: this.lastRound ?? 1, misses: this.misses };
  }
}

/* ---------- Bestenliste ---------- */

/** Räumt eine Eingabe auf: keine Steuerzeichen, einfache Leerzeichen, höchstens 16 Zeichen. */
export function cleanName(raw) {
  const text = String(raw ?? '').normalize('NFC').replace(/[\p{Cc}\p{Bidi_Control}]/gu, ' ').replace(/\s+/g, ' ').trim();
  return [...text].slice(0, NAME_MAX).join('').trim();
}

const keyOf = (name) => cleanName(name).toLowerCase();

/** Groß- und Kleinschreibung zählt nicht: „benny“ und „Benny“ sind derselbe Eintrag. */
export const findScore = (list, name) => list.find((e) => keyOf(e.name) === keyOf(name)) ?? null;

/** Bei Gleichstand steht vorn, wer es zuerst geschafft hat. */
const ranked = (list) => [...list].sort((a, b) => b.points - a.points || a.at - b.at);

/**
 * Trägt ein Ergebnis ein. Pro Name gibt es genau einen Eintrag,
 * und den ersetzt nur eine höhere Punktzahl.
 */
export function submitScore(list, rawName, points, at = Date.now()) {
  const name = cleanName(rawName);
  const old = findScore(list, name);
  const better = Boolean(name) && points > (old?.points ?? 0);
  const next = better ? ranked([...list.filter((e) => e !== old), { name, points, at }]) : list;
  const rank = next.indexOf(findScore(next, name)) + 1;
  return { list: next, better, old: old?.points ?? null, rank: rank || null };
}

/** Prüft gespeicherte Einträge; Kaputtes fällt weg, doppelte Namen werden zusammengelegt. */
export function reviveScores(data) {
  if (!Array.isArray(data)) return [];
  return data.reduce((list, e) => {
    if (typeof e?.name !== 'string' || !Number.isSafeInteger(e.points)) return list;
    return submitScore(list, e.name, e.points, Number.isFinite(e.at) ? e.at : 0).list;
  }, []);
}
