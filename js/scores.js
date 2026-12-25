// Namen, Figuren und Bestenliste. Ohne DOM, läuft auch auf dem Server (server/src/index.js).

export const NAME_MAX = 16;
/** Mehr ist nicht zu schaffen: Ab Runde 40 bleiben für einen großen Checkout keine vier Sekunden. */
export const MAX_POINTS = 100_000;

/** Räumt eine Eingabe auf: keine unsichtbaren Zeichen, einfache Leerzeichen, höchstens 16 Zeichen. */
export function cleanName(raw) {
  const text = String(raw ?? '')
    .normalize('NFC')
    .replace(/\p{Cc}/gu, ' ')
    // Der Verbinder U+200D bleibt, er hält Emojis zusammen.
    .replace(/(?!\u200d)[\p{Cf}\p{Cs}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  const name = [...text].slice(0, NAME_MAX).join('').trim();
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(name) ? name : '';
}

/** Groß- und Kleinschreibung zählt nicht: „benny“ und „Benny“ sind derselbe Eintrag. */
export const keyOf = (name) => cleanName(name).toLowerCase();

/** Aussehen der Figur als „Frisur-Haarfarbe-Trikotfarbe“, etwa 2-5f3820-d3302c. Alles andere ist null. */
export const cleanLook = (raw) => (typeof raw === 'string' && /^[0-5]-[0-9a-f]{6}-[0-9a-f]{6}$/.test(raw) ? raw : null);

export const validPoints = (points) => Number.isInteger(points) && points > 0 && points <= MAX_POINTS;

export const findScore = (list, name) => list.find((e) => keyOf(e.name) === keyOf(name)) ?? null;

/** Bei Gleichstand steht vorn, wer es zuerst geschafft hat. */
const ranked = (list) => [...list].sort((a, b) => b.points - a.points || a.at - b.at);

/**
 * Trägt ein Ergebnis ein. Pro Name gibt es genau einen Eintrag,
 * und den ersetzt nur eine höhere Punktzahl. Die Figur wechselt mit.
 */
export function submitScore(list, { name: rawName, points, at = Date.now(), look }) {
  const name = cleanName(rawName);
  const old = findScore(list, name);
  if (!name || !validPoints(points) || points <= (old?.points ?? 0)) return list;
  return ranked([...list.filter((e) => e !== old), { name, points, at, look: cleanLook(look) }]);
}

/** Prüft gespeicherte Einträge; Kaputtes fällt weg, doppelte Namen werden zusammengelegt. */
export function reviveScores(data) {
  if (!Array.isArray(data)) return [];
  return data.reduce((list, e) => {
    if (typeof e?.name !== 'string') return list;
    return submitScore(list, { ...e, at: Number.isFinite(e.at) ? e.at : 0 });
  }, []);
}
