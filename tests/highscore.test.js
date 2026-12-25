import test from 'node:test';
import assert from 'node:assert/strict';
import { Climb, ROUNDS, PER_ROUND, LIVES, pointsFor, limitFor } from '../js/highscore.js';
import { cleanName, cleanLook, submitScore as submit, findScore, reviveScores, NAME_MAX, MAX_POINTS } from '../js/scores.js';
import { avatar, lookFor, makeLook, randomLook, splitLook, HAIRS, HAIR_COLORS, SHIRT_COLORS } from '../js/avatar.js';
import { levelById, makeQuestions } from '../js/levels.js';
import { revive } from '../js/store.js';

/** Kurzform ohne Figur. */
const submitScore = (list, name, points, at) => submit(list, { name, points, at }).map(({ look, ...e }) => e);

test('Gleicher Name: nur mehr Punkte ersetzen den Highscore', () => {
  const list = submitScore([], 'Benny', 500, 1);
  assert.deepEqual(submitScore(list, 'Benny', 300, 2), [{ name: 'Benny', points: 500, at: 1 }]);
  assert.deepEqual(submitScore(list, 'Benny', 500, 3), [{ name: 'Benny', points: 500, at: 1 }]);
  assert.deepEqual(submitScore(list, 'Benny', 501, 4), [{ name: 'Benny', points: 501, at: 4 }]);
});

test('Schreibweise, Leerzeichen und Unsichtbares machen keinen neuen Namen', () => {
  const list = submitScore([], 'Benny K', 100, 1);
  for (const name of ['benny k', '  BENNY   K ', 'Benny\tK', 'Ben\u200bny K', '\ufeffBenny K\u00ad']) {
    assert.deepEqual(submitScore(list, name, 200, 2).map((e) => e.points), [200], JSON.stringify(name));
  }
  assert.equal(submitScore(list, 'Benny', 50, 2).length, 2);
  // ü als ein Zeichen oder als u mit Punkten
  assert.equal(submitScore(submitScore([], 'J\u00fcrgen', 1, 1), 'Ju\u0308rgen', 2, 2).length, 1);
});

test('Reihenfolge: beste zuerst, bei Gleichstand der frühere', () => {
  let list = [];
  for (const [n, p, at] of [['A', 100, 1], ['B', 300, 2], ['C', 200, 3], ['D', 300, 4]]) list = submitScore(list, n, p, at);
  assert.deepEqual(list.map((e) => e.name), ['B', 'D', 'C', 'A']);
});

test('Ohne Namen oder mit unmöglichen Punkten kein Eintrag', () => {
  for (const [name, points] of [['   ', 100], ['\u200d', 5], ['Benny', 0], ['Benny', -5], ['Benny', 1.5], ['Benny', '7'], ['Benny', MAX_POINTS + 1]]) {
    assert.deepEqual(submitScore([], name, points), [], `${name} ${points}`);
  }
});

test('Namen werden aufgeräumt', () => {
  assert.equal(cleanName('  Lea \n Marie '), 'Lea Marie');
  assert.equal(cleanName('x'.repeat(50)).length, NAME_MAX);
  assert.equal(cleanName('\u202eabc'), 'abc');
  assert.equal(cleanName('a\ud800b'), 'ab');
  assert.equal(cleanName(undefined), '');
  // Emojis werden nicht in der Mitte zerschnitten
  assert.equal([...cleanName('🎯'.repeat(30))].length, NAME_MAX);
  for (const name of ['__proto__', 'constructor', '<b>x</b>']) {
    assert.equal(findScore(submitScore([], name, 5, 1), name).points, 5);
  }
});

test('Gespeicherte Bestenliste: kaputte Einträge fallen weg', () => {
  assert.deepEqual(reviveScores({ a: 1 }), []);
  const list = reviveScores([
    { name: 'A', points: 10, at: 1 }, null, 'x', { name: 5, points: 5 }, { name: 'B', points: '9' }, { name: 'C', points: -3 },
    { name: 'a', points: 30, at: 2 }, { name: 'D', points: 20 },
  ]);
  assert.deepEqual(list, [{ name: 'a', points: 30, at: 2, look: null }, { name: 'D', points: 20, at: 0, look: null }]);
});

test('Alte Spielstände bleiben erhalten', () => {
  const old = revive('{"blitz":12,"levels":{"1-1":{"darts":3}},"prefs":{"sound":true}}');
  assert.deepEqual([old.scores, old.waiting, old.board, old.players, old.greeted], [[], [], { list: [], count: 0 }, [], false]);
  assert.deepEqual([old.blitz, old.levels['1-1'].darts], [12, 3]);
  // Stand mit Namen, aber noch ohne Figur
  const local = revive('{"player":" Benny ","scores":[{"name":"Lea","points":9,"at":3},{"name":"Benny","points":7,"at":3}]}');
  assert.deepEqual(local.scores.map((e) => e.name), ['Lea', 'Benny']);
  assert.deepEqual(local.players, [{ name: 'Benny', look: null, played: true }, { name: 'Lea', look: null, played: true }]);
  assert.equal(local.greeted, false);
  assert.deepEqual(revive('{"board":7,"waiting":{},"players":"x"}').board, { list: [], count: 0 });
  const now = revive('{"greeted":true,"players":[{"name":"A","look":"1-000000-ffffff"},{"name":"B","look":"kaputt","played":true},{"name":""},null,{"name":"a"}]}');
  assert.deepEqual(now.players, [{ name: 'A', look: '1-000000-ffffff', played: false }, { name: 'B', look: null, played: true }]);
});

test('Figur: sechs Frisuren, freie Farben, nichts Fremdes im SVG', () => {
  assert.equal(HAIRS.length, 6);
  assert.equal(new Set(HAIRS.map((h) => h.name)).size, 6);
  for (let hair = 0; hair < 6; hair++) {
    const look = makeLook(hair, 'a1b2c3', '00ff7f');
    assert.equal(cleanLook(look), look);
    assert.deepEqual(splitLook(look), { hair, hairColor: 'a1b2c3', shirt: '00ff7f' });
    const svg = avatar(look);
    assert.ok(svg.includes('--haar:#a1b2c3') && svg.includes('--trikot:#00ff7f'));
    assert.doesNotMatch(svg, /undefined|NaN/);
  }
  for (const bad of ['6-a1b2c3-00ff7f', '1-A1B2C3-00ff7f', '1-red-blue', '1-a1b2c3-00ff7f"><script>', '', null, 5, {}, ['1-a1b2c3-00ff7f']]) {
    assert.equal(cleanLook(bad), null, String(bad));
    assert.doesNotMatch(avatar(bad), /script/);
  }
  for (const c of [...HAIR_COLORS, ...SHIRT_COLORS]) assert.match(c, /^[0-9a-f]{6}$/);
  for (let i = 0; i < 200; i++) assert.ok(cleanLook(randomLook()));
  assert.ok(cleanLook(makeLook(5, HAIR_COLORS[0], SHIRT_COLORS[5])) && cleanLook(randomLook(() => 0.999999)));
});

test('Figur: ohne Auswahl ergibt sie sich fest aus dem Namen', () => {
  assert.equal(lookFor('Benny'), lookFor(' benny '));
  assert.equal(lookFor('Benny', '2-111111-222222'), '2-111111-222222');
  const seen = new Set(Array.from({ length: 200 }, (_, i) => lookFor(`Spieler ${i}`)));
  assert.ok([...seen].every(cleanLook));
  assert.ok(seen.size > 60, `${seen.size} verschiedene`);
});

test('Figur wechselt nur mit einem neuen Highscore', () => {
  const list = submit([], { name: 'Benny', points: 50, at: 1, look: '1-111111-222222' });
  assert.equal(submit(list, { name: 'Benny', points: 40, look: '2-111111-222222' })[0].look, '1-111111-222222');
  assert.equal(submit(list, { name: 'Benny', points: 60, look: '2-111111-222222' })[0].look, '2-111111-222222');
  assert.equal(submit([], { name: 'Benny', points: 50, look: 'quatsch' })[0].look, null);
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
