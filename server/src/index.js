// Online-Bestenliste: GET /scores liefert die Liste, POST /scores trägt ein Ergebnis ein.
import { cleanName, cleanLook, keyOf, validPoints } from '../../js/scores.js';

const TOP = 100;
const ORIGINS = ['https://benjaminerl.github.io', 'http://localhost:4173'];

export default {
  async fetch(request, env) {
    const origin = request.headers.get('origin');
    const headers = { 'cache-control': 'no-store', vary: 'Origin' };
    if (ORIGINS.includes(origin)) headers['access-control-allow-origin'] = origin;
    const reply = (body, status = 200) => Response.json(body, { status, headers });

    if (new URL(request.url).pathname !== '/scores') return reply({ error: 'not found' }, 404);
    if (!['GET', 'POST'].includes(request.method)) return reply({ error: 'method' }, 405);
    if (request.method === 'POST' && !ORIGINS.includes(origin)) return reply({ error: 'origin' }, 403);

    try {
      const ip = request.headers.get('cf-connecting-ip') ?? '';
      const { success } = await env.LIMIT.limit({ key: `${request.method} ${ip}` });
      if (!success) return reply({ error: 'too many requests' }, 429);

      if (request.method === 'GET') return reply(await board(env.DB));
      const entry = parse(await request.text());
      if (!entry) return reply({ error: 'invalid' }, 400);
      return reply(await submit(env.DB, entry));
    } catch (err) {
      console.error(err);
      return reply({ error: 'server' }, 500);
    }
  },
};

/** Gültiger Eintrag oder null. */
function parse(text) {
  if (text.length > 500) return null;
  try {
    const data = JSON.parse(text);
    const name = typeof data?.name === 'string' ? cleanName(data.name) : '';
    return name && validPoints(data.points) ? { name, points: data.points, look: cleanLook(data.look) } : null;
  } catch {
    return null;
  }
}

async function board(db) {
  const [list, count] = await db.batch([
    db.prepare('SELECT name, points, at, look FROM scores ORDER BY points DESC, at LIMIT ?').bind(TOP),
    db.prepare('SELECT count(*) AS n FROM scores'),
  ]);
  return { list: list.results, count: count.results[0].n };
}

/** Trägt ein, wenn es mehr Punkte sind. best und rank gelten danach für diesen Namen. */
async function submit(db, { name, points, look }) {
  const key = keyOf(name);
  const [before, saved, mine] = await db.batch([
    db.prepare('SELECT points FROM scores WHERE key = ?').bind(key),
    db.prepare(`
      INSERT INTO scores (key, name, points, at, look) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (key) DO UPDATE SET name = excluded.name, points = excluded.points, at = excluded.at, look = excluded.look
      WHERE excluded.points > scores.points
      RETURNING points`).bind(key, name, points, Date.now(), look),
    db.prepare(`
      SELECT me.name, me.points, me.at, me.look, (
        SELECT count(*) FROM scores o WHERE o.points > me.points OR (o.points = me.points AND o.at < me.at)
      ) + 1 AS rank
      FROM scores me WHERE me.key = ?`).bind(key),
  ]);
  return {
    better: saved.results.length > 0,
    old: before.results[0]?.points ?? null,
    mine: mine.results[0],
    ...(await board(db)),
  };
}
