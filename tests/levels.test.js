import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVELS, STAGES, makeQuestions, simulateLeg, mixQuestions, askSkill, setupDart, askCheckout, askNext, askSetup, askValue,
} from '../js/levels.js';
import { FIELDS, FINISHES, value, total, isDouble, canFinish } from '../js/darts.js';
import { judge, dartsProblem, rate, Session } from '../js/session.js';
import { revive } from '../js/store.js';

const ctx = { rng: Math.random, strength: () => 0 };

/** Richtige Antwort, wie die Oberfläche sie liefern würde. */
function solution(q) {
  if (q.input === 'darts') return q.way;
  if (q.input === 'board') return q.match === 'wedge' ? { wedge: q.answer } : { id: q.answer };
  return q.answer;
}

for (const level of LEVELS) {
  test(`Level ${level.id} ${level.name}`, () => {
    for (let round = 0; round < 60; round++) {
      const qs = makeQuestions(level, ctx);
      if (level.leg) assert.ok(qs.length >= 3 && qs.length <= 20, `${qs.length} Aufnahmen`);
      else assert.equal(qs.length, level.n);
      for (const q of qs) {
        assert.ok(q.ask && q.key && (q.why || q.way), `${q.key}: Text fehlt`);
        assert.ok(!/undefined|NaN|null/.test(q.ask + q.why), `${q.key}: ${q.why}`);
        const verdict = judge(q, solution(q));
        assert.ok(verdict.ok, `${q.key}: Musterlösung wird abgelehnt`);
        assert.ok(!verdict.note, `${q.key}: Musterlösung bekommt Hinweis`);
        if (q.input === 'number') assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 501, q.key);
        if (q.input === 'pick') assert.ok(q.answer >= 1 && q.answer <= 20, q.key);
        if (q.input === 'darts') assert.ok(q.way.length <= q.max, q.key);
        if (q.input === 'yesno') assert.equal(typeof q.answer, 'boolean');
      }
    }
  });
}

test('Aufbau: sechs Stufen, eindeutige Kennungen, alle Texte da', () => {
  assert.equal(STAGES.length, 6);
  assert.equal(new Set(LEVELS.map((l) => l.id)).size, LEVELS.length);
  for (const l of LEVELS) assert.ok(l.name && l.text && l.trick && l.par, l.id);
});

/** Rechnet „a + b × c“ aus, Feldnamen wie T20 zählen als Zahl, Klammern sind nur Beschriftung. */
function evaluate(text) {
  const tokens = text.replace(/\([^)]*\)/g, '').trim().split(/\s+/);
  let result = 0;
  let op = '+';
  for (const t of tokens) {
    if (/^[+−×]$/.test(t)) {
      op = t;
      continue;
    }
    const n = /^[SDT]\d+$/.test(t) ? value(t) : t === 'Bullseye' ? 50 : Number(t);
    if (Number.isNaN(n)) continue; // Beschriftung wie „Rest“
    result = op === '+' ? result + n : op === '−' ? result - n : result * n;
  }
  return result;
}

test('Rechenwege stimmen', () => {
  // Alle Gleichungsketten „a + b = c, + d = e“ in den Erklärungen nachrechnen.
  let checked = 0;
  for (let i = 0; i < 40; i++) {
    for (const level of LEVELS) {
      for (const q of makeQuestions(level, ctx)) {
        for (const line of q.why.split('\n').filter((l) => l.includes(' = '))) {
          let last = 0;
          for (const part of line.split(/, (?:dann )?/)) {
            const sides = part.split(' = ');
            if (sides.length < 2) continue;
            const chained = /^[+−]/.test(sides[0]);
            const values = sides.map((side, k) => evaluate(chained && k === 0 ? `${last} ${side}` : side));
            assert.ok(values.every((v) => v === values[0]), `${q.key}: ${line}`);
            last = values[0];
            checked++;
          }
        }
      }
    }
  }
  assert.ok(checked > 5000, `nur ${checked} geprüft`);
});

test('Simuliertes Leg läuft lückenlos von 501 auf 0 und endet auf Doppel', () => {
  for (let i = 0; i < 500; i++) {
    const leg = simulateLeg(Math.random);
    let rest = 501;
    for (const v of leg) {
      assert.equal(v.rest, rest);
      rest -= total(v.ids);
      assert.ok(rest === 0 || rest >= 2, `Rest ${rest}`);
    }
    assert.equal(rest, 0);
    assert.ok(isDouble(leg.at(-1).ids.at(-1)));
  }
});

test('Stellen: der Vorschlag lässt immer ein Doppel', () => {
  for (let r = 41; r <= 100; r++) {
    const id = setupDart(r);
    const possible = FIELDS.some((f) => canFinish(r - value(f), 1));
    if (id) assert.ok(canFinish(r - value(id), 1), `${r}: ${id}`);
    else assert.ok(!possible, `${r} wäre möglich`);
  }
});

test('Checkout-Wertung', () => {
  const q = askCheckout(100, 3);
  assert.deepEqual(judge(q, ['T20', 'D20']), { ok: true, note: null });
  assert.deepEqual(judge(q, ['S20', 'D20', 'D20']), { ok: true, note: 'way' });
  assert.equal(judge(q, ['T20', 'S20', 'S20']).ok, false);
  assert.match(dartsProblem(q, ['T20', 'S20', 'S20']), /Doppel/);
  assert.match(dartsProblem(q, ['T20', 'S20', 'S10']), /10 Rest/);
  assert.match(dartsProblem(q, ['T20', 'S20', 'S19']), /Rest 1/);
  assert.equal(judge(askNext(32, 'D16', 'S16', 1), ['D8']).ok, true);
  assert.equal(judge(askSetup(57), ['S17']).ok, true);
  assert.equal(judge(askSetup(57), ['S19']).note, 'Passt, 38 Rest. Bequemer wäre 40.');
  assert.equal(judge(askSetup(57), ['S20']).ok, false);
});

test('Wertung in Darts', () => {
  assert.equal(rate({ right: 12, count: 12, avg: 3, par: 4 }), 3);
  assert.equal(rate({ right: 12, count: 12, avg: 5, par: 4 }), 2);
  assert.equal(rate({ right: 11, count: 12, avg: 3, par: 4 }), 2);
  assert.equal(rate({ right: 9, count: 12, avg: 3, par: 4 }), 1);
  assert.equal(rate({ right: 8, count: 12, avg: 3, par: 4 }), 0);
});

test('Falsches kommt wieder, zählt aber nur einmal', () => {
  const s = new Session([askValue('T17'), askValue('D5')]);
  s.answer(false, 1000);
  s.answer(true, 2000);
  assert.equal(s.current.key, 'wert:T17');
  s.answer(false, 1000);
  s.answer(false, 1000);
  assert.equal(s.current, null);
  const sum = s.summary(4);
  assert.deepEqual([sum.right, sum.count, sum.avg, sum.misses.length], [1, 2, 2, 1]);
});

test('Mischungen und Schwachstellen', () => {
  assert.equal(mixQuestions([], 10, ctx).length, 10);
  assert.equal(mixQuestions(LEVELS, 12, ctx).length, 12);
  for (const id of FIELDS) assert.ok(judgeable(askSkill(id)));
  for (const r of FINISHES) assert.ok(judgeable(askSkill(`C${r}`)));
});
function judgeable(q) {
  return judge(q, solution(q)).ok;
}

test('Gespeicherte Daten: kaputt, alt oder unvollständig', () => {
  assert.equal(revive('kaputt{').blitz, 0);
  assert.equal(revive(null).prefs.auto, true);
  const s = revive('{"blitz":12,"prefs":{"sound":true},"levels":null}');
  assert.equal(s.blitz, 12);
  assert.equal(s.prefs.sound, true);
  assert.equal(s.prefs.auto, true);
  assert.equal(s.prefs.countdown, true);
  assert.deepEqual(s.levels, {});
});

test('Einmal rundherum verrät die nächste Zahl nicht', () => {
  const level = LEVELS.find((l) => l.name === 'Einmal rundherum');
  const questions = makeQuestions(level, { rng: Math.random, strength: () => 0 });
  assert.equal(questions.length, 19);
  questions.forEach((q, i) => {
    assert.equal(q.show.solved.length, i + 2);
    assert.equal(q.show.solved.at(-1), q.answer);
    assert.ok(!q.show.revealed.includes(q.answer));
    for (const later of questions.slice(i + 1)) {
      assert.ok(!q.show.solved.includes(later.answer));
      assert.doesNotMatch(q.why, new RegExp(`\\b${later.answer}\\b`));
    }
  });
});
