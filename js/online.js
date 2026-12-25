// Verbindung zur Online-Bestenliste. Ohne Netz warten Ergebnisse auf dem Gerät und werden später nachgetragen.
import { keyOf } from './scores.js';
import { waiting, addWaiting, dropWaiting, setBoard, addLocal } from './store.js';
import { API } from './server.js';

async function call(options) {
  const res = await fetch(`${API}/scores`, { credentials: 'omit', signal: AbortSignal.timeout(7000), ...options });
  if (!res.ok) throw Object.assign(new Error(`Bestenliste: ${res.status}`), { status: res.status });
  return res.json();
}

const send = ({ name, points, look }) => call({ method: 'POST', body: JSON.stringify({ name, points, look }) });

/** Letzte Antwort des Servers je Name. */
const replies = new Map();
let running = null;

/** Trägt Wartendes nach und holt die aktuelle Liste. Wirft, wenn der Server nicht erreichbar ist. */
export function sync() {
  if (!API) return Promise.resolve();
  running ??= run().finally(() => (running = null));
  return running;
}

async function run() {
  let reply = null;
  for (let entry = waiting()[0]; entry; entry = waiting()[0]) {
    try {
      reply = await send(entry);
      replies.set(keyOf(entry.name), reply);
    } catch (err) {
      // 400 heißt: Dieser Eintrag wird nie angenommen. Alles andere später noch einmal.
      if (err.status !== 400) throw err;
    }
    dropWaiting(entry);
  }
  setBoard(reply ?? (await call()));
}

/**
 * Meldet ein Ergebnis. Liefert { better, old, rank, count, mine }
 * oder null, wenn es auf Verbindung wartet.
 */
export async function report(name, points) {
  if (!API) return addLocal({ name, points });
  const key = keyOf(name);
  replies.delete(key);
  addWaiting({ name, points });
  try {
    do await sync();
    while (waiting().some((e) => keyOf(e.name) === key));
  } catch {
    return null;
  }
  const reply = replies.get(key);
  if (!reply) return null;
  // Wartete noch ein besseres Ergebnis desselben Namens, war dieses Spiel nicht der neue Highscore.
  return { ...reply, better: reply.better && reply.mine.points === points };
}

/** Schickt Liegengebliebenes, sobald es geht. */
export function sendLater() {
  if (waiting().length) sync().catch(() => {});
}
