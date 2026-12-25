// Ablauf und Wertung einer Trainingsrunde, ohne DOM.
import { value, isDouble, playOut, isUsualWay } from './darts.js';

/** Prüft eine Antwort. note ist ein Hinweis trotz richtiger Antwort. */
export function judge(q, given) {
  if (q.input === 'board') {
    if (!given) return { ok: false };
    return { ok: q.match === 'wedge' ? given.wedge === q.answer : given.id === q.answer };
  }
  if (q.input !== 'darts') return { ok: given === q.answer };

  if (q.goal === 'stellen') {
    const left = q.rest - value(given[0]);
    const ok = left === 50 || (left >= 2 && left <= 40 && left % 2 === 0);
    if (!ok) return { ok };
    const best = q.rest - value(q.way[0]);
    const strong = left === best || [40, 36, 32, 24, 20, 16].includes(left);
    return { ok, note: strong ? null : `Passt, ${left} Rest. Bequemer wäre ${best}.` };
  }
  const { state } = playOut(q.rest, given, q.max);
  if (state !== 'aus') return { ok: false };
  const usual = isUsualWay(q.rest, given) || given.length < q.way.length;
  return { ok: true, note: usual ? null : 'way' };
}

/** Warum eine Dart-Folge nicht aufgegangen ist. */
export function dartsProblem(q, given) {
  if (q.goal === 'stellen') {
    const left = q.rest - value(given[0]);
    if (left < 2) return 'Überworfen.';
    return `Es bleiben ${left}, das ist kein Doppel.`;
  }
  const { state, left } = playOut(q.rest, given, q.max);
  if (left === 0 && !isDouble(given.at(-1))) return 'Der letzte Dart muss ein Doppel sein.';
  if (left === 1) return 'Rest 1 geht nicht mehr aus: überworfen.';
  if (state === 'bust') return 'Überworfen.';
  return `Es bleiben ${left} Rest.`;
}

/** 0 bis 3 Darts für eine Runde. */
export function rate({ right, count, avg, par }) {
  const share = count ? right / count : 0;
  if (share === 1) return avg <= par ? 3 : 2;
  if (share >= 0.9) return 2;
  return share >= 0.75 ? 1 : 0;
}

/**
 * Runde aus festen Aufgaben. Falsches kommt am Ende noch einmal,
 * zählt aber nur beim ersten Versuch.
 */
export class Session {
  constructor(questions, { repeat = true } = {}) {
    this.first = questions;
    this.queue = [...questions];
    this.repeat = repeat;
    this.index = 0;
    this.results = [];
  }

  get current() {
    return this.queue[this.index] ?? null;
  }

  get isRepeat() {
    return this.index >= this.first.length;
  }

  get right() {
    return this.results.filter((r) => r.ok).length;
  }

  answer(ok, ms) {
    const q = this.current;
    if (!this.isRepeat) this.results.push({ q, ok, ms });
    // Höchstens zweimal nachlegen, damit niemand festhängt.
    const seen = this.queue.filter((x) => x === q).length;
    if (!ok && this.repeat && seen < 3) this.queue.push(q);
    this.index++;
  }

  summary(par) {
    const hits = this.results.filter((r) => r.ok);
    const avg = hits.length ? hits.reduce((s, r) => s + r.ms, 0) / hits.length / 1000 : 0;
    const count = this.results.length;
    return {
      right: hits.length,
      count,
      avg,
      darts: rate({ right: hits.length, count, avg, par }),
      misses: this.results.filter((r) => !r.ok).map((r) => r.q),
    };
  }
}
