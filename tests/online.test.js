// Server-Code gegen eine echte SQLite-Datenbank, dazu die App mit wackeliger Verbindung.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../server/src/index.js';

// Unter localhost benutzt die App immer einen Server, siehe js/server.js.
globalThis.location = { hostname: 'localhost' };
const store = await import('../js/store.js');
const { sync, report } = await import('../js/online.js');

const schema = readFileSync(new URL('../server/migrations/0001_scores.sql', import.meta.url), 'utf8');
const ORIGIN = 'https://benjaminerl.github.io';

/** Der Teil von D1, den der Server benutzt. */
function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(schema);
  const prepare = (sql, args = []) => ({ bind: (...a) => prepare(sql, a), all: () => ({ results: db.prepare(sql).all(...args) }) });
  return { prepare, batch: async (list) => list.map((s) => s.all()) };
}

let env;
let limited;
let online;
let calls;
beforeEach(() => {
  limited = false;
  online = true;
  calls = [];
  env = { DB: d1(), LIMIT: { limit: async () => ({ success: !limited }) } };
  store.waiting().forEach((e) => store.dropWaiting(e));
  store.setBoard({ list: [], count: 0 });
});

const ask = (method, body, headers = { origin: ORIGIN }, path = '/scores') =>
  worker.fetch(new Request(`https://x.test${path}`, { method, body, headers }), env);
const post = async (name, points) => (await ask('POST', JSON.stringify({ name, points }))).json();

globalThis.fetch = async (url, { method = 'GET', body } = {}) => {
  calls.push(method);
  if (!online) throw new TypeError('Failed to fetch');
  return ask(method, body, { origin: ORIGIN }, new URL(url).pathname);
};

test('Server: gleicher Name behält einen Eintrag, nur mehr Punkte ersetzen ihn', async () => {
  let r = await post('Benny', 500);
  assert.deepEqual([r.better, r.old, r.mine.points, r.mine.rank, r.count], [true, null, 500, 1, 1]);
  const { at } = r.mine;

  r = await post('BENNY', 300);
  assert.deepEqual([r.better, r.old, r.count], [false, 500, 1]);
  assert.deepEqual(r.mine, { name: 'Benny', points: 500, at, rank: 1, look: null });

  r = await post('benny', 500);
  assert.deepEqual([r.better, r.mine.at], [false, at]);

  r = await post(' benny ', 501);
  assert.deepEqual([r.better, r.old, r.mine.name, r.mine.points, r.count], [true, 500, 'benny', 501, 1]);
});

test('Server: Rang, Reihenfolge und höchstens 100 Zeilen', async () => {
  for (let i = 1; i <= 130; i++) await post(`Spieler ${i}`, i * 10);
  const last = await post('Neu', 5);
  assert.deepEqual([last.mine.rank, last.count, last.list.length], [131, 131, 100]);
  assert.equal(last.list[0].name, 'Spieler 130');
  assert.ok(last.list.every((e, i) => i === 0 || e.points <= last.list[i - 1].points));
  // Gleichstand: der frühere Eintrag bleibt vorn
  await new Promise((r) => setTimeout(r, 3));
  assert.equal((await post('Gleich', 1300)).mine.rank, 2);
  assert.deepEqual(Object.keys(last.list[0]).sort(), ['at', 'look', 'name', 'points']);
});

test('Server: Ungültiges wird abgelehnt und nicht gespeichert', async () => {
  const bad = ['', '{', 'null', '[]', '{"name":"A"}', '{"name":"","points":5}', '{"name":5,"points":5}', '{"name":"A","points":"5"}',
    '{"name":"A","points":0}', '{"name":"A","points":1.5}', '{"name":"A","points":100001}', `{"name":"A","points":5,"x":"${'y'.repeat(600)}"}`];
  for (const body of bad) assert.equal((await ask('POST', body)).status, 400, body.slice(0, 40));
  assert.equal((await ask('POST', '{"name":"A","points":5}', { origin: 'https://example.com' })).status, 403);
  assert.equal((await ask('POST', '{"name":"A","points":5}', {})).status, 403);
  assert.equal((await ask('DELETE')).status, 405);
  assert.equal((await ask('GET', undefined, undefined, '/anderes')).status, 404);
  limited = true;
  assert.equal((await ask('POST', '{"name":"A","points":5}')).status, 429);
  limited = false;
  const res = await ask('GET');
  assert.equal(res.headers.get('access-control-allow-origin'), ORIGIN);
  assert.deepEqual(await res.json(), { list: [], count: 0 });
  assert.equal((await ask('GET', undefined, { origin: 'https://example.com' })).headers.get('access-control-allow-origin'), null);
});

test('Server: SQL und HTML im Namen sind nur Text', async () => {
  const name = "'); DROP TABLE--";
  assert.equal((await post(name, 5)).mine.name, name);
  assert.equal((await post('<img src=x>', 6)).count, 2);
});

test('Server: Datenbankfehler ergibt 500 ohne Einzelheiten', async (t) => {
  t.mock.method(console, 'error', () => {});
  env.DB = { prepare: () => { throw new Error('geheim'); } };
  const res = await ask('GET');
  assert.equal(res.status, 500);
  assert.doesNotMatch(await res.text(), /geheim/);
});

test('App: Ergebnis melden', async () => {
  await post('Lea', 900);
  const r = await report('Benny', 400);
  assert.deepEqual([r.better, r.old, r.mine.rank, r.count], [true, null, 2, 2]);
  assert.deepEqual(store.scores().map((e) => e.name), ['Lea', 'Benny']);
  assert.equal((await report('benny', 100)).better, false);
  assert.equal(store.waiting().length, 0);
});

test('App: ohne Netz wartet das beste Ergebnis und kommt später an', async () => {
  await post('Lea', 900);
  await sync();
  online = false;
  assert.equal(await report('Benny', 400), null);
  assert.equal(await report('Benny', 700), null);
  assert.equal(await report('Benny', 300), null);
  assert.deepEqual(store.waiting().map((e) => e.points), [700]);
  // Die Liste zeigt den letzten Stand samt eigenem Ergebnis.
  assert.deepEqual(store.scores().map((e) => e.points), [900, 700]);
  assert.equal(store.scoreCount(), 2);
  await assert.rejects(sync());

  online = true;
  // Wieder online, aber schlechter gespielt: Das wartende Ergebnis zählt, nicht dieses.
  const r = await report('Benny', 200);
  assert.deepEqual([r.better, r.mine.points], [false, 700]);
  assert.equal(store.waiting().length, 0);
});

test('App: Überlastung heißt warten, Ablehnung heißt verwerfen', async () => {
  limited = true;
  assert.equal(await report('Benny', 400), null);
  assert.equal(store.waiting().length, 1);
  limited = false;
  await sync();
  assert.equal(store.waiting().length, 0);
  // Ein Eintrag, den der Server nie annimmt, blockiert die anderen nicht.
  store.addWaiting({ name: 'Kaputt', points: 50 });
  store.waiting()[0].points = 0.5;
  store.addWaiting({ name: 'Lea', points: 30 });
  await sync();
  assert.deepEqual([store.waiting().length, store.scores().map((e) => e.name)], [0, ['Benny', 'Lea']]);
});

test('App: gleichzeitige Meldungen gehen nicht verloren', async () => {
  const all = await Promise.all([sync(), report('A', 10), report('B', 20), report('A', 30)]);
  assert.equal(store.waiting().length, 0);
  assert.deepEqual(store.scores().map((e) => [e.name, e.points]), [['A', 30], ['B', 20]]);
  assert.equal(all[3].mine.points, 30);
});

test('Figur geht mit und kommt mit der Liste zurück', async () => {
  store.savePlayer({ name: 'Benny', look: '3-e0479e-0a8450' });
  assert.equal(store.player().played, false);
  assert.equal((await report('Benny', 400)).mine.look, '3-e0479e-0a8450');
  assert.equal(store.player().played, true);
  assert.equal(store.scores()[0].look, '3-e0479e-0a8450');
  // Neue Figur, weniger Punkte: Der Eintrag bleibt, wie er war.
  store.savePlayer({ name: 'Benny', look: '4-e0479e-0a8450' }, 'Benny');
  assert.equal((await report('Benny', 300)).mine.look, '3-e0479e-0a8450');
  assert.equal((await report('Benny', 500)).mine.look, '4-e0479e-0a8450');
  const bad = await (await ask('POST', JSON.stringify({ name: 'X', points: 5, look: '<svg onload=x>' }))).json();
  assert.deepEqual([bad.better, bad.mine.look], [true, null]);
});

test('Spieler auf dem Gerät: anlegen, wechseln, umbenennen', () => {
  for (const name of ['A', 'B', 'C', 'D', 'E', 'F']) store.savePlayer({ name, look: '1-111111-222222' });
  assert.deepEqual(store.players().map((p) => p.name), ['F', 'E', 'D', 'C', 'B']);
  store.choosePlayer('d');
  assert.equal(store.player().name, 'D');
  store.savePlayer({ name: 'Dora', look: '2-111111-222222' }, 'D');
  assert.deepEqual(store.players().map((p) => p.name), ['Dora', 'F', 'E', 'C', 'B']);
  assert.equal(store.savePlayer({ name: ' DORA ', look: 'x' }).look, null);
  assert.equal(store.players().length, 5);
});
