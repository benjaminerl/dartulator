import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RING, FIELDS, CHECKOUTS, FINISHES, BOGEYS, NUMBERS, value, total, isDouble, canFinish, minDarts,
  playOut, standardWay, isUsualWay, neighbors, colorOf, label, whereIs,
} from '../js/darts.js';
import { fieldAt, wedgeAt, pointIn, placeDarts } from '../js/geometry.js';

test('Zahlenring ist vollständig und liegt richtig', () => {
  assert.deepEqual([...RING].sort((a, b) => a - b), NUMBERS);
  assert.deepEqual([RING[0], RING[5], RING[10], RING[15]], [20, 6, 3, 11]);
  assert.deepEqual(neighbors(20), [5, 1]);
  assert.deepEqual(neighbors(19), [3, 7]);
});

test('Feldwerte', () => {
  assert.equal(FIELDS.length, 62);
  assert.equal(value('T17'), 51);
  assert.equal(value('D16'), 32);
  assert.equal(value('S25'), 25);
  assert.equal(value('D25'), 50);
  assert.equal(label('D25'), 'Bullseye');
  assert.equal(label('S25'), 'Single Bull');
});

test('Boardfarben: T20 rot, T19 grün, 20 schwarz, 1 hell', () => {
  assert.equal(colorOf('T20'), 'rot');
  assert.equal(colorOf('T19'), 'gruen');
  assert.equal(colorOf('S20'), 'schwarz');
  assert.equal(colorOf('S1'), 'sisal');
});

test('Jeder Checkout-Weg geht genau auf und endet auf Doppel', () => {
  for (const [rest, ways] of CHECKOUTS) {
    for (const way of ways) {
      assert.ok(way.every((id) => FIELDS.includes(id)), `${rest}: unbekanntes Feld in ${way}`);
      assert.equal(total(way), rest, `${rest}: ${way.join(' ')}`);
      assert.ok(isDouble(way.at(-1)), `${rest}: endet nicht auf Doppel`);
      assert.ok(way.length <= 3);
      assert.equal(playOut(rest, way, 3).state, 'aus', `${rest}: ${way.join(' ')}`);
    }
  }
});

test('Üblicher Weg braucht nie mehr Darts als nötig', () => {
  for (const rest of FINISHES) {
    assert.equal(CHECKOUTS.get(rest)[0].length, minDarts(rest), `Rest ${rest}`);
  }
});

test('Tabelle deckt alle möglichen Finishes ab, Bogeys stimmen', () => {
  const possible = Array.from({ length: 180 }, (_, i) => i + 1).filter((r) => canFinish(r, 3));
  assert.deepEqual([...FINISHES].sort((a, b) => a - b), possible);
  assert.equal(FINISHES.length, 162);
  const bogeys = Array.from({ length: 169 }, (_, i) => 170 - i).filter((r) => r > 1 && !canFinish(r, 3));
  assert.deepEqual(bogeys, BOGEYS);
});

test('Zwei-Dart-Grenze', () => {
  const no = Array.from({ length: 109 }, (_, i) => i + 2).filter((r) => !canFinish(r, 2));
  assert.deepEqual(no, [99, 102, 103, 105, 106, 108, 109]);
});

test('Ausspielen: Doppelpflicht, Rest 1 und Überwerfen', () => {
  assert.equal(playOut(40, ['D20'], 3).state, 'aus');
  assert.equal(playOut(20, ['S20'], 3).state, 'bust');
  assert.equal(playOut(21, ['S20'], 3).state, 'bust');
  assert.equal(playOut(20, ['T20'], 3).state, 'bust');
  assert.equal(playOut(100, ['T20'], 2).state, 'offen');
  assert.equal(playOut(100, ['S20', 'S20'], 2).state, 'fertig');
  assert.equal(playOut(50, ['D25'], 1).state, 'aus');
});

test('Übliche Wege, Reihenfolge der Aufbaudarts egal', () => {
  assert.deepEqual(standardWay(167), ['T20', 'T19', 'D25']);
  assert.ok(isUsualWay(167, ['T19', 'T20', 'D25']));
  assert.ok(!isUsualWay(100, ['S20', 'D20', 'D20']));
  assert.deepEqual(standardWay(110, 2), ['T20', 'D25']);
  assert.equal(standardWay(169), null);
});

test('Treffererkennung passt zu jedem Feld', () => {
  for (const id of FIELDS) {
    for (let i = 0; i < 40; i++) {
      const [x, y] = pointIn(id);
      assert.equal(fieldAt(x, y), id);
    }
  }
  assert.equal(fieldAt(0, -160), 'D20');
  assert.equal(fieldAt(98, 0), 'T6');
  assert.equal(fieldAt(0, 130), 'S3');
  assert.equal(fieldAt(-160, 0), 'D11');
  assert.equal(fieldAt(0, -185), null);
  assert.equal(wedgeAt(-1, -185), 20);
  assert.equal(placeDarts(['T20', 'T20', 'T20']).length, 3);
});

test('Lagebeschreibung nennt beide Nachbarn', () => {
  assert.equal(whereIs(20), 'Die 20 liegt ganz oben, zwischen 5 und 1.');
  assert.equal(whereIs(3), 'Die 3 liegt ganz unten, zwischen 17 und 19.');
});
