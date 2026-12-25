// Solange kein Server eingetragen ist, bleibt die Bestenliste auf dem Gerät.
import test from 'node:test';
import assert from 'node:assert/strict';
import { API } from '../js/server.js';
import * as store from '../js/store.js';
import { sync, report } from '../js/online.js';

test('Ohne Server: Bestenliste auf dem Gerät, keine Anfrage', { skip: API !== '' }, async () => {
  globalThis.fetch = () => assert.fail('keine Anfrage erwartet');
  await sync();
  store.savePlayer({ name: 'Benny', look: '3-e0479e-0a8450' });
  let r = await report('Benny', 500);
  assert.deepEqual([r.better, r.old, r.count, r.mine.rank, r.mine.look], [true, null, 1, 1, '3-e0479e-0a8450']);
  r = await report('benny', 300);
  assert.deepEqual([r.better, r.old, r.mine.points], [false, 500, 500]);
  r = await report('Lea', 700);
  assert.deepEqual([r.better, r.count, r.mine.rank], [true, 2, 1]);
  r = await report('BENNY', 800);
  assert.deepEqual([r.better, r.old, r.count, r.mine.rank], [true, 500, 2, 1]);
  assert.deepEqual([store.scores().length, store.waiting().length, store.localScores().length], [2, 0, 0]);
});
