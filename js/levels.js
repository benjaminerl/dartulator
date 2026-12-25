// Stufen, Level und die Generatoren für ihre Aufgaben. Ohne DOM, mit einspeisbarem Zufall.
import {
  RING, NUMBERS, FINISHES, BOGEYS, value, numOf, total, label, longLabel, neighbors, whereIs,
  canFinish, minDarts, standardWay,
} from './darts.js';
import { placeDarts } from './geometry.js';
import { whyField, whySum, whyMinus, whyVisit } from './explain.js';

/* ---------- Zufall ---------- */

const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const int = (min, max, rng) => min + Math.floor(rng() * (max - min + 1));

export function shuffle(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Zieht n Einträge ohne Zurücklegen; was wackelt, kommt häufiger dran. */
export function draw(items, n, { rng, strength }, skillOf = (x) => x) {
  const out = [];
  while (out.length < n) {
    const pool = items.map((item) => ({ item, w: 4.5 - strength(skillOf(item)) }));
    while (pool.length && out.length < n) {
      let r = rng() * pool.reduce((s, p) => s + p.w, 0);
      let i = 0;
      while (i < pool.length - 1 && (r -= pool[i].w) > 0) i++;
      const [{ item }] = pool.splice(i, 1);
      out.push(item);
    }
  }
  return shuffle(out, rng);
}

/** Erzeugt n Aufgaben und vermeidet doppelte Schlüssel, solange es geht. */
function unique(n, make) {
  const out = new Map();
  for (let tries = 0; out.size < n && tries < n * 30; tries++) {
    const q = make(out.size);
    if (q && !out.has(q.key)) out.set(q.key, q);
  }
  return [...out.values()];
}

/* ---------- Aufgaben ---------- */

export function askValue(id) {
  return {
    key: `wert:${id}`, skill: id, ask: 'Wie viele Punkte?',
    show: { kind: 'field', id }, input: 'number', answer: value(id), why: whyField(id),
  };
}

export function askReverse(id) {
  const ring = id[0] === 'D' ? 'Doppel' : 'Triple';
  return {
    key: `rueck:${id}`, skill: id, ask: `Welches ${ring} ist das?`,
    show: { kind: 'reverse', value: value(id), ring: id[0] }, input: 'pick', answer: numOf(id), why: whyField(id),
  };
}

export function askFind(n) {
  return {
    key: `finde:${n}`, skill: `S${n}`, ask: 'Tippe auf das Segment',
    show: { kind: 'target', id: `S${n}`, wedge: true }, input: 'board', match: 'wedge', answer: n, why: whereIs(n),
  };
}

export function askHit(id) {
  const n = numOf(id);
  return {
    key: `treffe:${id}`, skill: n === 25 ? id : `S${n}`, ask: 'Tippe genau auf das Feld',
    show: { kind: 'target', id }, input: 'board', match: 'exact', answer: id,
    why: n === 25 ? whyField(id) : `${whereIs(n)} Der äußere schmale Ring ist Doppel, der innere Triple.`,
  };
}

export function askName(n) {
  return {
    key: `name:${n}`, skill: `S${n}`, ask: 'Welche Zahl gehört hierhin?',
    show: { kind: 'wedge', num: n, revealed: [] }, input: 'pick', answer: n, why: whereIs(n),
  };
}

/** Die i-te Zahl im Ring. Auch nach der Antwort bleibt verdeckt, was als Nächstes kommt. */
function askAround(i) {
  const solved = RING.slice(0, i + 1);
  const q = askName(RING[i]);
  return {
    ...q,
    show: { ...q.show, revealed: RING.slice(0, i), solved },
    why: `Im Uhrzeigersinn kommt nach der ${RING[i - 1]} die ${RING[i]}.`,
  };
}

export function askNeighbor(n, side) {
  const answer = neighbors(n)[side];
  return {
    key: `nachbar:${n}:${side}`, skill: `S${answer}`, ask: `Welcher Nachbar der ${n} ist das?`,
    show: { kind: 'wedge', num: answer, revealed: [n] }, input: 'pick', answer,
    why: `Die ${n} liegt zwischen ${neighbors(n)[0]} und ${neighbors(n)[1]}.`,
  };
}

export function askSum(ids) {
  return {
    key: `summe:${[...ids].sort()}`, ask: 'Wie viel ist das zusammen?',
    show: { kind: 'darts', ids }, input: 'number', answer: total(ids), why: whySum(ids),
  };
}

export function askRead(ids, rng) {
  return {
    key: `lesen:${[...ids].sort()}`, ask: 'Wie viel steckt im Board?',
    show: { kind: 'board', darts: placeDarts(ids, rng) }, input: 'number', answer: total(ids),
    why: `${ids.map(label).join(' · ')}\n${whySum(ids)}`,
  };
}

export function askMinus(rest, score) {
  return {
    key: `rest:${rest}:${score}`, ask: 'Neuer Rest?',
    show: { kind: 'minus', rest, score }, input: 'number', answer: rest - score, why: whyMinus(rest, score),
  };
}

export function askRest(rest, ids) {
  return {
    key: `aufnahme:${rest}:${ids}`, ask: 'Neuer Rest?',
    show: { kind: 'darts', rest, ids }, input: 'number', answer: rest - total(ids), why: whyVisit(rest, ids),
  };
}

export function askScorer(rest, ids, rng) {
  return {
    ...askRest(rest, ids),
    show: { kind: 'board', rest, darts: placeDarts(ids, rng) },
    why: `${ids.map(label).join(' · ')}\n${whyVisit(rest, ids)}`,
  };
}

const DARTS_WORD = { 1: 'einem Dart', 2: 'zwei Darts', 3: 'drei Darts' };

export function askCheckout(rest, max = 3) {
  const way = standardWay(rest, max);
  return {
    key: `finish:${rest}:${max}`, skill: `C${rest}`, ask: `Mach es aus mit ${DARTS_WORD[max]}`,
    show: { kind: 'checkout', rest }, input: 'darts', rest, max, way, why: '',
  };
}

/** Nach einem Wurf weiterdenken: from war der Rest, aim das Ziel, hit der Treffer. */
export function askNext(from, aim, hit, max) {
  const rest = from - value(hit);
  const way = standardWay(rest, max);
  return {
    key: `weiter:${from}:${hit}`, skill: `C${rest}`,
    ask: max === 1 ? 'Welches Doppel jetzt?' : `Wie weiter mit ${DARTS_WORD[max]}?`,
    show: { kind: 'story', from, aim, hit }, input: 'darts', rest, max, way,
    why: `${from} − ${value(hit)} = ${rest} Rest`,
  };
}

const GOOD_LEAVES = [40, 32, 36, 24, 16, 20, 28, 38, 12, 8];

/** Bestes Feld, um mit einem Dart ein Doppel zu stellen. */
export function setupDart(rest) {
  for (const leave of GOOD_LEAVES) {
    const need = rest - leave;
    if (need < 1) continue;
    if (need <= 20) return `S${need}`;
    if (need % 3 === 0 && need <= 60) return `T${need / 3}`;
  }
  return null;
}

export function askSetup(rest) {
  const id = setupDart(rest);
  return {
    key: `stellen:${rest}`, ask: 'Ein Dart: Stell dir ein Doppel',
    show: { kind: 'checkout', rest }, input: 'darts', goal: 'stellen', rest, max: 1, way: [id],
    why: `${label(id)} lässt ${rest - value(id)}, also D${(rest - value(id)) / 2}.`,
  };
}

export function askPossible(rest, n = 3) {
  const yes = canFinish(rest, n);
  const way = yes ? standardWay(rest, n) : null;
  let why;
  if (yes) why = way.map(label).join(' · ');
  else if (n === 3 && rest > 170) why = 'Über 170 geht nichts. T20 T20 Bullseye ist das Maximum.';
  else if (n === 3) why = `${rest} ist eine Bogey-Zahl. Alle: ${BOGEYS.join(', ')}.`;
  else if (n === 1) why = 'Mit einem Dart gehen nur gerade Reste bis 40 und die 50.';
  else why = `Für ${rest} brauchst du ${canFinish(rest, 3) ? 'drei Darts' : 'mehr als drei Darts'}.`;
  return {
    key: `geht:${rest}:${n}`, ask: `Geht das mit ${DARTS_WORD[n]}?`,
    show: { kind: 'checkout', rest }, input: 'yesno', answer: yes, why,
  };
}

/* ---------- Würfe simulieren ---------- */

/** Ein Wurf auf ein Triple mit realistischer Streuung. */
function throwAt(num, rng) {
  const r = rng();
  if (r < 0.28) return `T${num}`;
  if (r < 0.72) return `S${num}`;
  const side = pick(neighbors(num), rng);
  return r < 0.94 ? `S${side}` : `T${side}`;
}

function visit(rng) {
  const num = rng() < 0.65 ? 20 : rng() < 0.7 ? 19 : 18;
  return [0, 1, 2].map(() => throwAt(num, rng));
}

/** Ein ganzes Leg von start bis 0: [{rest, ids}, …] */
export function simulateLeg(rng, start = 501) {
  const visits = [];
  let rest = start;
  while (rest > 0) {
    const finish = minDarts(rest) > 0 && (visits.length > 8 || rng() < 0.45);
    let ids = finish ? standardWay(rest, 3) : visit(rng);
    for (let i = 0; !finish && rest - total(ids) < 2 && i < 40; i++) ids = visit(rng);
    // Sehr kleiner Rest: lieber ausmachen als überwerfen.
    if (rest - total(ids) < 2 && !finish) ids = standardWay(rest, 3) ?? ['S1', 'S1', 'S1'];
    visits.push({ rest, ids });
    rest -= total(ids);
  }
  return visits;
}

/* ---------- Pools ---------- */

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const doubles = (a, b) => range(a, b).map((n) => `D${n}`);
const triples = (a, b) => range(a, b).map((n) => `T${n}`);
const ALL_VALUES = [...doubles(1, 20), ...triples(1, 20), 'S25', 'D25'];
const byDarts = (n, min, max) => FINISHES.filter((r) => r >= min && r <= max && minDarts(r) === n);

const checkouts = (pool, max) => (ctx, n) => draw(pool, n, ctx, (r) => `C${r}`).map((r) => askCheckout(r, max));

const TWENTIES = ['T20', 'S20', 'S20', 'S5', 'S1', 'T5', 'T1', 'T20'];
const NINETEENS = ['T19', 'S19', 'S19', 'S7', 'S3', 'T7', 'T3', 'T19'];
const TYPICAL = [26, 41, 43, 45, 55, 57, 59, 60, 78, 81, 83, 85, 95, 97, 99, 100, 121, 123, 125, 133, 135, 137, 140];

/* ---------- Stufen ---------- */

export const STAGES = [
  {
    id: 1,
    name: 'Feldwerte',
    text: 'Was zählt jedes Feld? Bis Doppel und Triple ohne Nachdenken sitzen.',
    levels: [
      {
        name: 'Kleine Doppel', text: 'D1 bis D10', par: 3, n: 10,
        trick: 'Der schmale Ring ganz außen zählt doppelt. D8 heißt: 8 + 8 = 16.',
        make: (ctx, n) => draw(doubles(1, 10), n, ctx).map(askValue),
      },
      {
        name: 'Große Doppel', text: 'D11 bis D20', par: 3.5, n: 10,
        trick: 'Zerlege in Zehner und Rest. D17 = 20 + 14 = 34.',
        make: (ctx, n) => draw(doubles(11, 20), n, ctx).map(askValue),
      },
      {
        name: 'Kleine Triple', text: 'T1 bis T10', par: 3.5, n: 10,
        trick: 'Der schmale Ring in der Mitte zählt dreifach. Rechne doppelt plus einmal: T7 = 14 + 7 = 21.',
        make: (ctx, n) => draw(triples(1, 10), n, ctx).map(askValue),
      },
      {
        name: 'Große Triple', text: 'T11 bis T20', par: 4, n: 10,
        trick: 'Zerlege wieder: T17 = 30 + 21 = 51. Oder zähle von oben herunter: T20 ist 60, jede Zahl darunter kostet 3. T19 = 57, T18 = 54.',
        make: (ctx, n) => draw(triples(11, 20), n, ctx).map(askValue),
      },
      {
        name: 'Alles gemischt', text: 'Doppel, Triple und Bull', par: 4, n: 15,
        trick: 'Neu dabei: Single Bull, der grüne Ring um die Mitte, zählt 25. Bullseye, die rote Mitte, zählt 50.',
        make: (ctx, n) => draw(ALL_VALUES, n, ctx).map(askValue),
      },
      {
        name: 'Rückwärts', text: 'Von 51 zurück auf T17', par: 5, n: 12,
        trick: 'Bei Triple teilst du durch 3, bei Doppel halbierst du. Merkhilfe: 60, 57, 54, 51 sind T20 bis T17.',
        make: (ctx, n) => draw([...doubles(6, 20), ...triples(4, 20)], n, ctx).map(askReverse),
      },
      {
        name: 'Tempo', text: '4 Sekunden pro Feld', par: 2.5, n: 20, limit: 4,
        trick: 'Jetzt nicht mehr rechnen, sondern abrufen. Wer nach 4 Sekunden nicht geantwortet hat, verliert die Aufgabe.',
        make: (ctx, n) => draw([...doubles(5, 20), ...triples(5, 20), 'D25'], n, ctx).map(askValue),
      },
    ],
  },
  {
    id: 2,
    name: 'Zahlenring',
    text: 'Wo liegt welche Zahl? Der Ring außen ist leer.',
    levels: [
      {
        name: 'Das Kreuz', text: '20, 6, 3 und 11', par: 2.5, n: 8,
        trick: 'Vier Zahlen als Anker: oben 20, rechts 6, unten 3, links 11. Alles andere hängst du daran auf.',
        make: (ctx, n) => draw([20, 6, 3, 11], n, ctx, (x) => `S${x}`).map(askFind),
      },
      {
        name: 'Kreuz und Nachbarn', text: '12 Zahlen rund um die Anker', par: 3, n: 12,
        trick: 'Jeder Anker hat zwei Nachbarn: 5-20-1 oben, 13-6-10 rechts, 17-3-19 unten, 8-11-14 links.',
        make: (ctx, n) => draw([5, 20, 1, 13, 6, 10, 17, 3, 19, 8, 11, 14], n, ctx, (x) => `S${x}`).map(askFind),
      },
      {
        name: 'Alle 20', text: 'Jede Zahl auf dem leeren Board', par: 3, n: 20,
        trick: 'Es fehlen noch 18-4 oben rechts, 15-2 unten rechts, 7-16 unten links und 9-12 oben links.',
        make: (ctx, n) => draw(NUMBERS, n, ctx, (x) => `S${x}`).map(askFind),
      },
      {
        name: 'Nachbarn', text: 'Wer sitzt neben wem?', par: 4, n: 12,
        trick: 'Neben hohen Zahlen liegen fast immer kleine. Die 20 sitzt zwischen 5 und 1, die 19 zwischen 3 und 7.',
        make: (ctx, n) =>
          unique(n, () => askNeighbor(pick(NUMBERS, ctx.rng), int(0, 1, ctx.rng))),
      },
      {
        name: 'Welche Zahl?', text: 'Ein Segment leuchtet, du nennst die Zahl', par: 4, n: 12,
        trick: 'Such den nächsten Anker und zähle von dort ab. Die Farbe hilft: 20 und 3 sind schwarz, 6 und 11 hell.',
        make: (ctx, n) => draw(NUMBERS, n, ctx, (x) => `S${x}`).map((x) => askName(x)),
      },
      {
        name: 'Einmal rundherum', text: 'Den ganzen Ring der Reihe nach', par: 3, n: 19, ordered: true,
        trick: 'Im Uhrzeigersinn ab der 20: 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5.',
        make: () => RING.slice(1).map((_, i) => askAround(i + 1)),
      },
      {
        name: 'Punktgenau', text: 'Triple, Doppel und Bull treffen', par: 4, n: 14,
        trick: 'Halte den Finger auf dem Board und schieb ihn, bis das richtige Feld leuchtet. Erst beim Loslassen zählt es.',
        make: (ctx, n) =>
          draw([...NUMBERS.flatMap((x) => [`T${x}`, `D${x}`]), 'S25', 'D25'], n, ctx, (id) =>
            numOf(id) === 25 ? id : `S${numOf(id)}`).map(askHit),
      },
    ],
  },
  {
    id: 3,
    name: 'Aufnahme zählen',
    text: 'Drei Darts stecken. Wie viel ist das zusammen?',
    levels: [
      {
        name: 'Zwei Darts', text: 'Singles addieren', par: 4, n: 10,
        trick: 'Auf den nächsten Zehner auffüllen: 18 + 7 = 18 + 2 + 5 = 25.',
        make: ({ rng }, n) => unique(n, () => askSum([`S${int(5, 20, rng)}`, `S${int(2, 20, rng)}`])),
      },
      {
        name: 'Drei Singles', text: 'Ohne Doppel und Triple', par: 6, n: 10,
        trick: 'Fang mit dem Paar an, das glatt aufgeht. 13 + 6 + 7: erst 13 + 7 = 20, dann + 6 = 26.',
        make: ({ rng }, n) => unique(n, () => askSum([1, 2, 3].map(() => `S${int(1, 20, rng)}`))),
      },
      {
        name: 'Rund um die 20', text: 'T20, 20, 5 und 1', par: 5, n: 12,
        trick: 'Diese Aufnahmen kommen ständig, lern sie als Bild. 20 + 5 + 1 = 26, 60 + 20 + 5 = 85, 60 + 60 + 20 = 140.',
        make: ({ rng }, n) => unique(n, () => askSum([1, 2, 3].map(() => pick(TWENTIES, rng)))),
      },
      {
        name: 'Rund um die 19', text: 'T19, 19, 7 und 3', par: 6, n: 12,
        trick: 'Rechne mit 20 und zieh wieder ab. 57 + 19 = 60 + 20 − 4 = 76.',
        make: ({ rng }, n) => unique(n, () => askSum([1, 2, 3].map(() => pick(NINETEENS, rng)))),
      },
      {
        name: 'Quer übers Board', text: 'Alle Felder, drei Darts', par: 8, n: 12,
        trick: 'Größtes Feld zuerst, dann Zehner auffüllen, Kleinkram zum Schluss.',
        make: ({ rng }, n) =>
          unique(n, () =>
            askSum([1, 2, 3].map(() => `${pick(['S', 'S', 'D', 'T'], rng)}${int(3, 20, rng)}`))),
      },
      {
        name: 'Board lesen', text: 'Darts stecken, Zahlen fehlen', par: 9, n: 10,
        trick: 'Erst die drei Felder erkennen, dann rechnen. Der Dart zählt dort, wo der helle Punkt an der Spitze sitzt.',
        make: ({ rng }, n) => unique(n, () => askRead(visit(rng), rng)),
      },
    ],
  },
  {
    id: 4,
    name: 'Rest rechnen',
    text: 'Von 501 herunter. Nach jeder Aufnahme den neuen Rest wissen.',
    levels: [
      {
        name: 'Glatte Abzüge', text: '60, 100, 140, 180', par: 4, n: 10,
        trick: 'Bei 180: erst 200 abziehen, dann 20 zurückgeben.',
        make: ({ rng }, n) =>
          unique(n, () => askMinus(int(201, 501, rng), pick([20, 40, 60, 80, 100, 120, 140, 180], rng))),
      },
      {
        name: 'Typische Aufnahmen', text: '26, 45, 85, 95 und Co.', par: 5, n: 12,
        trick: 'Knapp unter dem Hunderter lohnt der Umweg: − 95 heißt − 100 und + 5.',
        make: ({ rng }, n) => unique(n, () => askMinus(int(181, 501, rng), pick(TYPICAL, rng))),
      },
      {
        name: 'Krumme Abzüge', text: 'Jede mögliche Aufnahme', par: 6, n: 12,
        trick: 'Erst die Zehner, dann die Einer. 347 − 68: 347 − 70 = 277, + 2 = 279.',
        make: ({ rng }, n) => unique(n, () => askMinus(int(161, 501, rng), int(21, 139, rng))),
      },
      {
        name: 'Nach jedem Dart', text: 'Ein Treffer im Finish-Bereich', par: 5, n: 12,
        trick: 'Im Finish rechnest du Dart für Dart. 121, T20 getroffen: 61 Rest.',
        make: ({ rng }, n) =>
          unique(n, () => {
            const id = pick(['T20', 'T19', 'T18', 'T17', 'T16', 'T15', 'S20', 'S19', 'S18', 'D20', 'D16', 'S25'], rng);
            return askRest(int(value(id) + 2, 170, rng), [id]);
          }),
      },
      {
        name: 'Darts und Rest', text: 'Zusammenzählen, dann abziehen', par: 10, n: 10,
        trick: 'Zwei Schritte sauber trennen: erst die Aufnahme, dann der Rest.',
        make: ({ rng }, n) => unique(n, () => askRest(int(182, 501, rng), visit(rng))),
      },
      {
        name: 'Ein ganzes Leg', text: 'Von 501 bis 0 mitschreiben', par: 10, ordered: true, leg: true,
        trick: 'Du schreibst ein komplettes Leg mit. Der Rest läuft von Aufnahme zu Aufnahme weiter.',
        make: ({ rng }) => simulateLeg(rng).map((v) => askRest(v.rest, v.ids)),
      },
    ],
  },
  {
    id: 5,
    name: 'Checkouts',
    text: 'Vom ersten Doppel bis zur 170. Felder wählen oder aufs Board tippen.',
    levels: [
      {
        name: 'Das richtige Doppel', text: '2 bis 40 und 50', par: 4, n: 12, checkout: true,
        trick: 'Rest halbieren, fertig. Die 50 ist die Ausnahme: Bullseye.',
        make: checkouts([...range(1, 20).map((n) => 2 * n), 50], 1),
      },
      {
        name: 'Ungerade Reste', text: '3 bis 39: erst gerade machen', par: 7, n: 12, checkout: true,
        trick: 'Ein ungerades Single macht den Rest gerade. Ziel sind 32, 16 oder 8, die lassen sich immer weiter halbieren.',
        make: checkouts(range(1, 19).map((n) => 2 * n + 1), 2),
      },
      {
        name: '41 bis 60', text: 'Single, dann Doppel', par: 7, n: 12, checkout: true,
        trick: 'Zieh 40 ab, und du hast dein Single: 57 − 40 = 17, also 17 und D20. Oder zieh 32 ab für D16.',
        make: checkouts(range(41, 60), 2),
      },
      {
        name: '61 bis 110', text: 'Triple, dann Doppel', par: 10, n: 12, checkout: true,
        trick: 'Such das Triple, das 40, 36 oder 32 übrig lässt. 97 − 57 = 40: T19, D20.',
        make: checkouts(byDarts(2, 61, 110), 2),
      },
      {
        name: 'Geht oder geht nicht', text: 'Bogey-Zahlen erkennen', par: 3, n: 14,
        trick: `Diese Reste gehen mit drei Darts nicht: ${BOGEYS.join(', ')}. Alles ab 171 auch nicht.`,
        make: ({ rng }) =>
          shuffle([
            ...BOGEYS,
            ...shuffle([171, 172, 173, 174, 177, 180], rng).slice(0, 1),
            ...shuffle(FINISHES.filter((r) => r >= 148), rng).slice(0, 6),
          ], rng).map((r) => askPossible(r)),
      },
      {
        name: '99 bis 130', text: 'Drei Darts', par: 14, n: 12, checkout: true,
        trick: 'Mit T20 anfangen und auf den Rest schauen: 60, 61, 57 … den Zwei-Dart-Weg kennst du schon.',
        make: checkouts(byDarts(3, 99, 130), 3),
      },
      {
        name: '131 bis 170', text: 'Die großen Finishes', par: 16, n: 12, checkout: true,
        trick: 'Zwei Triple, dann ein Doppel. 167 = T20 T19 Bullseye, 170 = T20 T20 Bullseye. Bei 161, 164, 167 und 170 endet es immer auf Bullseye.',
        make: checkouts(byDarts(3, 131, 170), 3),
      },
      {
        name: 'Alle Finishes', text: '2 bis 170 gemischt', par: 11, n: 15, checkout: true,
        trick: 'Kein Muster mehr, alles kann kommen. Was wackelt, kommt häufiger dran.',
        make: checkouts(FINISHES, 3),
      },
    ],
  },
  {
    id: 6,
    name: 'Am Oche',
    text: 'Wie im echten Spiel: Würfe gehen daneben, und du musst weiterwissen.',
    levels: [
      {
        name: 'Doppel verfehlt', text: 'Single statt Doppel, was jetzt?', par: 4, n: 10, checkout: true,
        trick: 'Single statt Doppel halbiert den Rest. Aus D16 wird 16 Rest, also D8, dann D4.',
        make: (ctx, n) =>
          draw(range(1, 10).map((x) => 2 * x), n, ctx, (r) => `C${r}`).map((x) => askNext(2 * x, `D${x}`, `S${x}`, 1)),
      },
      {
        name: 'Zwei Darts übrig', text: 'Nach dem ersten Wurf umplanen', par: 12, n: 12, checkout: true,
        trick: 'Erst den neuen Rest ausrechnen, dann den Zwei-Dart-Weg suchen. 100, nur die 20 getroffen: 80 Rest, T20 D10.',
        make: ({ rng }, n) =>
          unique(n, () => {
            const from = pick(FINISHES.filter((r) => r >= 61), rng);
            const aim = standardWay(from)[0];
            if (aim[0] !== 'T') return null;
            const num = numOf(aim);
            const r = rng();
            const hit = r < 0.45 ? aim : r < 0.8 ? `S${num}` : `S${pick(neighbors(num), rng)}`;
            return canFinish(from - value(hit), 2) ? askNext(from, aim, hit, 2) : null;
          }),
      },
      {
        name: 'Doppel stellen', text: 'Letzter Dart, bestes Rest-Doppel', par: 9, n: 12, checkout: true,
        trick: 'Ausmachen geht nicht mehr, also vorbereiten. Lass dir am liebsten 40 oder 32 stehen.',
        make: ({ rng }, n) => shuffle(range(41, 100).filter((r) => r !== 50 && setupDart(r)), rng).slice(0, n).map(askSetup),
      },
      {
        name: 'Reicht das noch?', text: 'Rest und Darts vergleichen', par: 5, n: 14,
        trick: 'Mit zwei Darts ist bei 110 Schluss, und 99, 102, 103, 105, 106, 108 und 109 gehen auch nicht. Mit einem Dart: gerade bis 40, oder 50.',
        make: ({ rng }, n) =>
          shuffle(unique(n, (i) => {
            const darts = pick([1, 2, 2, 3], rng);
            const rest = darts === 1 ? int(26, 52, rng) : darts === 2 ? int(90, 114, rng) : int(152, 172, rng);
            return canFinish(rest, darts) === (i % 2 === 0) ? askPossible(rest, darts) : null;
          }), rng),
      },
      {
        name: 'Du bist der Schreiber', text: 'Board lesen, ganzes Leg mitschreiben', par: 14, ordered: true, leg: true,
        trick: 'Alles zusammen: Darts auf dem leeren Board erkennen, zählen, abziehen. Von 501 bis 0.',
        make: ({ rng }) => simulateLeg(rng).map((v) => askScorer(v.rest, v.ids, rng)),
      },
    ],
  },
];

for (const stage of STAGES) {
  stage.levels.forEach((level, i) => {
    level.id = `${stage.id}-${i + 1}`;
    level.stage = stage;
    level.no = i + 1;
  });
}

export const LEVELS = STAGES.flatMap((s) => s.levels);
export const levelById = (id) => LEVELS.find((l) => l.id === id);
export const nextLevel = (id) => LEVELS[LEVELS.findIndex((l) => l.id === id) + 1] ?? null;

/** Aufgaben eines Levels. ctx = { rng, strength } */
export function makeQuestions(level, ctx) {
  return level.make(ctx, level.n);
}

/** Passende Aufgabe zu einer gespeicherten Schwachstelle (T17, S4, C121). */
export function askSkill(skill, rng = Math.random) {
  if (skill[0] === 'C') {
    const rest = Number(skill.slice(1));
    return askCheckout(rest, minDarts(rest) || 3);
  }
  if (skill[0] === 'S' && skill !== 'S25') {
    return rng() < 0.5 ? askFind(numOf(skill)) : askName(numOf(skill));
  }
  return skill === 'S25' || skill === 'D25' || rng() < 0.7 ? askValue(skill) : askReverse(skill);
}

/** Gemischte Aufgaben aus mehreren Leveln, reihum gezogen. */
export function mixQuestions(levels, n, ctx) {
  const pool = levels.filter((l) => !l.ordered);
  const source = shuffle(pool.length ? pool : [LEVELS[0]], ctx.rng);
  const out = new Map();
  for (let i = 0; out.size < n && i < n * 6; i++) {
    const level = source[i % source.length];
    const [q] = makeQuestions(level, ctx).filter((x) => !out.has(x.key));
    if (q) out.set(q.key, q);
  }
  return shuffle([...out.values()], ctx.rng);
}

/** Titel einer Schwachstelle für die Anzeige. */
export function skillName(skill) {
  if (skill[0] === 'C') return `${skill.slice(1)} ausmachen`;
  if (skill[0] === 'S' && skill !== 'S25') return `Lage der ${numOf(skill)}`;
  return `Wert von ${longLabel(skill)}`;
}
