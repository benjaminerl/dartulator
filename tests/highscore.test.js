import test from 'node:test';
import assert from 'node:assert/strict';
import {
  Climb, ROUNDS, PER_ROUND, LIVES, NAME_MAX, pointsFor, limitFor, cleanName, submitScore, findScore, reviveScores,
} from '../js/highscore.js';
import { levelById, makeQuestions } from '../js/levels.js';
import { revive } from '../js/store.js';

const add = (list, name, points, at) => submitScore(list, name, points, at);

test('Gleicher Name: nur mehr Punkte ersetzen den Highscore', () => {
  let r = add([], 'Benny', 500, 1);
  assert.deepEqual([r.better, r.old, r.rank], [true, null, 1]);

  const lower = add(r.list, 'Benny', 300, 2);
  assert.deepEqual([lower.better, lower.old, lower.rank], [false, 500, 1]);
  assert.deepEqual(lower.list, [{ name: 'Benny', points: 500, at: 1 }]);

  const same = add(r.list, 'Benny', 500, 3);
  assert.equal(same.better, false);
  assert.equal(same.list[0].at, 1);

  const higher = add(r.list, 'Benny', 501, 4);
  assert.deepEqual([higher.better, higher.old], [true, 500]);
  assert.deepEqual(higher.list, [{ name: 'Benny', points: 501, at: 4 }]);
});

test('Schreibweise und Leerzeichen machen keinen neuen Namen', () => {
  const { list } = add([], 'Benny K', 100, 1);
  for (const name of ['benny k', '  BENNY   K ', 'Benny\tK']) {
    const r = add(list, name, 200, 2);
    assert.equal(r.list.length, 1, name);
    assert.equal(r.old, 100, name);
  }
  assert.equal(add(list, 'Benny', 50, 2).list.length, 2);
  // ü als ein Zeichen oder als u mit Punkten
  assert.equal(add(add([], 'J\u00fcrgen', 1, 1).list, 'Ju\u0308rgen', 2, 2).list.length, 1);
});

test('Reihenfolge: beste zuerst, bei Gleichstand der frühere', () => {
  let list = [];
  for (const [n, p, at] of [['A', 100, 1], ['B', 300, 2], ['C', 200, 3], ['D', 300, 4]]) list = add(list, n, p, at).list;
  assert.deepEqual(list.map((e) => e.name), ['B', 'D', 'C', 'A']);
  assert.equal(add(list, 'A', 250, 5).rank, 3);
  assert.equal(add(list, 'A', 10, 5).rank, 4);
});

test('Ohne Namen oder ohne Punkte kein Eintrag', () => {
  assert.deepEqual(add([], '   ', 100), { list: [], better: false, old: null, rank: null });
  assert.deepEqual(add([], 'Benny', 0), { list: [], better: false, old: null, rank: null });
});

test('Namen werden aufgeräumt', () => {
  assert.equal(cleanName('  Lea \n Marie '), 'Lea Marie');
  assert.equal(cleanName('x'.repeat(50)).length, NAME_MAX);
  assert.equal(cleanName('\u202eabc'), 'abc');
  assert.equal(cleanName(undefined), '');
  // Emojis werden nicht in der Mitte zerschnitten
  assert.equal([...cleanName('🎯'.repeat(30))].length, NAME_MAX);
  for (const name of ['__proto__', 'constructor', '<b>x</b>']) {
    assert.equal(findScore(add([], name, 5, 1).list, name).points, 5);
  }
});

test('Gespeicherte Bestenliste: kaputte Einträge fallen weg', () => {
  assert.deepEqual(reviveScores({ a: 1 }), []);
  const list = reviveScores([
    { name: 'A', points: 10, at: 1 }, null, 'x', { name: 5, points: 5 }, { name: 'B', points: '9' }, { name: 'C', points: -3 },
    { name: 'a', points: 30, at: 2 }, { name: 'D', points: 20 },
  ]);
  assert.deepEqual(list, [{ name: 'a', points: 30, at: 2 }, { name: 'D', points: 20, at: 0 }]);
});

test('Alter Spielstand ohne Bestenliste bleibt erhalten', () => {
  const old = revive('{"blitz":12,"levels":{"1-1":{"darts":3}},"prefs":{"sound":true}}');
  assert.deepEqual([old.scores, old.player, old.blitz, old.levels['1-1'].darts], [[], '', 12, 3]);
  const now = revive('{"player":" Benny ","scores":[{"name":"Benny","points":7,"at":3}]}');
  assert.equal(now.player, 'Benny');
  assert.deepEqual(now.scores, [{ name: 'Benny', points: 7, at: 3 }]);
});

test('Punkte: schneller und später bringt mehr', () => {
  assert.equal(pointsFor(1, 0, 10), 20);
  assert.equal(pointsFor(1, 5000, 10), 15);
  assert.equal(pointsFor(1, 10000, 10), 10);
  assert.equal(pointsFor(1, 99999, 10), 10);
  assert.equal(pointsFor(7, 0, 10), 140);
});

test('Spiel endet nach drei Fehlern', () => {
  const c = new Climb();
  assert.equal(c.answer(true, 0), 20);
  for (let i = 0; i < LIVES; i++) {
    assert.ok(c.current);
    assert.equal(c.answer(false, 1000), 0);
  }
  assert.equal(c.current, null);
  const sum = c.summary();
  assert.deepEqual([sum.points, sum.right, sum.round, sum.misses.length], [20, 1, 1, 3]);
});

test('Runden: passende Level, alles spielbar, kaum Wiederholungen', () => {
  for (const id of ROUNDS.flat()) assert.ok(levelById(id) && !levelById(id).ordered, id);
  for (let game = 0; game < 40; game++) {
    const c = new Climb();
    const keys = [];
    while (c.asked < (ROUNDS.length + 4) * PER_ROUND) {
      assert.equal(c.round, Math.floor(c.asked / PER_ROUND) + 1);
      assert.equal(c.startsRound, c.asked % PER_ROUND === 0);
      assert.ok(c.limit > 3, `${c.limit}`);
      keys.push(c.current.key);
      c.answer(true, 2000);
    }
    assert.equal(new Set(keys).size, keys.length, 'Aufgabe doppelt');
  }
  const last = levelById('5-7');
  assert.ok(limitFor(last, 14) < limitFor(last, 10));
  assert.equal(limitFor(last, 10), 35);
});

test('Geht oder geht nicht: die Antworten wechseln sich nicht einfach ab', () => {
  const ctx = { rng: Math.random, strength: () => 0 };
  const first = new Set();
  let alternating = 0;
  for (let i = 0; i < 200; i++) {
    const a = makeQuestions(levelById('6-4'), ctx).map((q) => q.answer);
    first.add(a[0]);
    if (a.every((v, k) => k === 0 || v !== a[k - 1])) alternating++;
  }
  assert.equal(first.size, 2);
  assert.ok(alternating < 10, `${alternating} von 200`);
});
