// Reine Darts-Logik ohne Oberfläche.
// Felder sind kurze Kennungen: S20, D20, T20, S25 (Single Bull), D25 (Bullseye).

/** Zahlenring im Uhrzeigersinn, beginnend oben. */
export const RING = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

const MULT = { S: 1, D: 2, T: 3 };

export const ringOf = (id) => id[0];
export const numOf = (id) => Number(id.slice(1));
export const value = (id) => MULT[id[0]] * numOf(id);
export const total = (ids) => ids.reduce((sum, id) => sum + value(id), 0);
export const isDouble = (id) => id[0] === 'D';

export const NUMBERS = Array.from({ length: 20 }, (_, i) => i + 1);
export const FIELDS = [
  ...NUMBERS.flatMap((n) => [`S${n}`, `D${n}`, `T${n}`]),
  'S25',
  'D25',
];

/** Kurzform, wie man sie aufschreibt: 20, D20, T20. Die beiden Bulls stehen immer ausgeschrieben. */
export function label(id) {
  if (numOf(id) === 25) return longLabel(id);
  return id[0] === 'S' ? String(numOf(id)) : id;
}

/** Ausgeschrieben, für Überschriften und Screenreader. */
export function longLabel(id) {
  if (id === 'D25') return 'Bullseye';
  if (id === 'S25') return 'Single Bull';
  return `${{ S: 'Single', D: 'Doppel', T: 'Triple' }[id[0]]} ${numOf(id)}`;
}

/** Echte Boardfarbe eines Feldes. */
export function colorOf(id) {
  if (id === 'D25') return 'rot';
  if (id === 'S25') return 'gruen';
  const even = RING.indexOf(numOf(id)) % 2 === 0;
  if (id[0] === 'S') return even ? 'schwarz' : 'sisal';
  return even ? 'rot' : 'gruen';
}

/** Nachbarn auf dem Ring: [gegen den Uhrzeigersinn, im Uhrzeigersinn]. */
export function neighbors(n) {
  const i = RING.indexOf(n);
  return [RING[(i + 19) % 20], RING[(i + 1) % 20]];
}

/** Grobe Lage auf dem Board in Worten. */
export function whereIs(n) {
  const i = RING.indexOf(n);
  const [ccw, cw] = neighbors(n);
  const lage = [
    'ganz oben', 'oben rechts', 'oben rechts', 'rechts oben', 'rechts oben',
    'ganz rechts', 'rechts unten', 'rechts unten', 'unten rechts', 'unten rechts',
    'ganz unten', 'unten links', 'unten links', 'links unten', 'links unten',
    'ganz links', 'links oben', 'links oben', 'oben links', 'oben links',
  ][i];
  return `Die ${n} liegt ${lage}, zwischen ${ccw} und ${cw}.`;
}

/** Üblicher Weg je Restpunktzahl, danach gleichwertige Alternativen. */
const WEGE = `
170 T20 T20 D25
167 T20 T19 D25
164 T20 T18 D25 | T19 T19 D25
161 T20 T17 D25
160 T20 T20 D20
158 T20 T20 D19
157 T20 T19 D20
156 T20 T20 D18
155 T20 T19 D19
154 T20 T18 D20
153 T20 T19 D18
152 T20 T20 D16
151 T20 T17 D20 | T19 T18 D20
150 T20 T18 D18 | T19 T19 D18
149 T20 T19 D16
148 T20 T20 D14 | T19 T17 D20
147 T20 T17 D18 | T19 T18 D18
146 T20 T18 D16 | T19 T19 D16
145 T20 T15 D20 | T20 T19 D14
144 T20 T20 D12
143 T20 T17 D16 | T19 T18 D16
142 T20 T14 D20 | T19 T19 D14
141 T20 T19 D12
140 T20 T20 D10 | T20 T16 D16
139 T20 T13 D20 | T19 T14 D20
138 T20 T18 D12 | T19 T19 D12
137 T20 T19 D10
136 T20 T20 D8
135 T20 T17 D12 | D25 T15 D20 | S25 T20 D25
134 T20 T14 D16
133 T20 T19 D8
132 T20 T16 D12 | D25 D25 D16 | S25 T19 D25
131 T20 T13 D16 | T19 T14 D16
130 T20 T18 D8 | T20 T20 D5 | T20 S20 D25
129 T19 T16 D12 | T19 T20 D6 | T20 T19 D6
128 T18 T14 D16 | T18 T18 D10
127 T20 T17 D8
126 T19 T19 D6 | T20 T14 D12
125 S25 T20 D20 | T20 T15 D10 | T18 T13 D16
124 T20 T16 D8 | T20 T14 D11
123 T19 T16 D9 | T20 T13 D12
122 T18 T18 D7 | T18 T20 D4
121 T20 T11 D14 | T17 T20 D5 | T20 S11 D25
120 T20 S20 D20
119 T19 T12 D13 | T19 T10 D16
118 T20 S18 D20
117 T20 S17 D20
116 T20 S16 D20 | T19 S19 D20
115 T20 S15 D20 | T19 S18 D20
114 T20 S14 D20 | T19 S17 D20
113 T20 S13 D20 | T19 S16 D20
112 T20 S12 D20 | T20 T12 D8
111 T20 S11 D20 | T20 S19 D16 | T19 S14 D20
110 T20 D25 | T20 S10 D20 | T20 S18 D16
109 T20 S9 D20 | T20 S17 D16
108 T20 S16 D16 | T20 S8 D20 | T19 S19 D16
107 T19 D25 | T19 S10 D20 | T19 S18 D16
106 T20 S6 D20 | T20 S10 D18
105 T20 S5 D20 | T20 S13 D16
104 T18 D25 | T18 S18 D16 | T18 S10 D20
103 T19 S6 D20 | T19 S10 D18 | T20 S3 D20
102 T20 S10 D16 | T20 S2 D20
101 T17 D25 | T20 S9 D16 | T20 S1 D20
100 T20 D20
99 T19 S10 D16 | T19 S2 D20
98 T20 D19
97 T19 D20
96 T20 D18
95 T19 D19 | T15 D25
94 T18 D20
93 T19 D18
92 T20 D16
91 T17 D20
90 T18 D18 | T20 D15 | D20 D25
89 T19 D16
88 T20 D14 | T16 D20
87 T17 D18
86 T18 D16
85 T15 D20 | T19 D14
84 T20 D12 | T16 D18
83 T17 D16
82 T14 D20 | D25 D16
81 T19 D12 | T15 D18
80 T20 D10 | T16 D16
79 T19 D11 | T13 D20
78 T18 D12
77 T19 D10
76 T20 D8 | T16 D14
75 T17 D12
74 T14 D16
73 T19 D8
72 T16 D12 | T20 D6
71 T13 D16
70 T18 D8 | T10 D20 | T20 D5
69 T19 D6 | T15 D12
68 T20 D4 | T16 D10
67 T17 D8 | T9 D20
66 T10 D18 | T14 D12 | T16 D9
65 T19 D4 | S25 D20 | T15 D10
64 T16 D8 | T14 D11
63 T13 D12 | T17 D6
62 T10 D16 | T12 D13
61 T15 D8 | S25 D18 | T11 D14
60 S20 D20
59 S19 D20
58 S18 D20
57 S17 D20
56 S16 D20 | T16 D4
55 S15 D20
54 S14 D20 | S18 D18
53 S13 D20 | S17 D18
52 S12 D20 | S20 D16
51 S11 D20 | S19 D16
50 D25 | S10 D20 | S18 D16
49 S9 D20 | S17 D16
48 S16 D16 | S8 D20
47 S15 D16 | S7 D20
46 S6 D20 | S14 D16 | S10 D18
45 S13 D16 | S5 D20
44 S12 D16 | S4 D20
43 S3 D20 | S11 D16
42 S10 D16 | S2 D20
41 S9 D16 | S1 D20
39 S7 D16 | S3 D18 | S19 D10
37 S5 D16 | S1 D18 | S17 D10
35 S3 D16 | S15 D10 | S19 D8
33 S1 D16 | S17 D8
31 S15 D8 | S7 D12
29 S13 D8 | S5 D12
27 S11 D8 | S3 D12 | S19 D4
25 S9 D8 | S1 D12 | S17 D4
23 S7 D8 | S15 D4
21 S5 D8 | S13 D4
19 S3 D8 | S11 D4
17 S1 D8 | S9 D4
15 S7 D4 | S3 D6
13 S5 D4 | S1 D6
11 S3 D4
9 S1 D4
7 S3 D2
5 S1 D2
3 S1 D1
`;

/** Map: Rest -> [Weg, Alternative, …], jeder Weg ein Array aus Feldern. */
export const CHECKOUTS = new Map();
for (let rest = 2; rest <= 40; rest += 2) CHECKOUTS.set(rest, [[`D${rest / 2}`]]);
for (const line of WEGE.trim().split('\n')) {
  const [rest, ...rem] = line.split(' ');
  CHECKOUTS.set(Number(rest), rem.join(' ').split(' | ').map((w) => w.split(' ')));
}

/** Alle Reste, die sich mit drei Darts ausmachen lassen, absteigend. */
export const FINISHES = [...CHECKOUTS.keys()].sort((a, b) => b - a);

/** Reste bis 170, für die drei Darts nicht reichen. */
export const BOGEYS = [169, 168, 166, 165, 163, 162, 159];

const VALUES = [...new Set(FIELDS.map(value))];
const DOUBLES = new Set(FIELDS.filter(isDouble).map(value));

/** Lässt sich der Rest mit höchstens n Darts auf ein Doppel beenden? */
export function canFinish(rest, n) {
  if (rest < 2 || n < 1) return false;
  if (DOUBLES.has(rest)) return true;
  return n > 1 && VALUES.some((v) => canFinish(rest - v, n - 1));
}

/** Kleinste Dartzahl für ein Finish, 0 wenn es mit drei Darts nicht geht. */
export function minDarts(rest) {
  return [1, 2, 3].find((n) => canFinish(rest, n)) ?? 0;
}

/**
 * Wertet eine Folge von Darts gegen einen Rest aus.
 * state: 'offen' | 'aus' | 'bust' | 'fertig' (Darts verbraucht, Rest übrig)
 */
export function playOut(rest, ids, max) {
  let left = rest;
  for (const id of ids) {
    left -= value(id);
    if (left === 0 && isDouble(id)) return { state: 'aus', left: 0 };
    if (left < 2) return { state: 'bust', left };
  }
  return { state: ids.length >= max ? 'fertig' : 'offen', left };
}

/** Der übliche Weg mit höchstens n Darts, oder null. */
export function standardWay(rest, n = 3) {
  const known = (CHECKOUTS.get(rest) ?? []).find((way) => way.length <= n);
  if (known) return known;
  // Nicht in der Tabelle: irgendein kurzer Weg über hohe Felder.
  return searchWay(rest, n);
}

function searchWay(rest, n) {
  const last = FIELDS.find((id) => isDouble(id) && value(id) === rest);
  if (last) return [last];
  if (n < 2) return null;
  for (const id of [...FIELDS].sort((a, b) => value(b) - value(a))) {
    if (rest - value(id) < 2) continue;
    const tail = searchWay(rest - value(id), n - 1);
    if (tail) return [id, ...tail];
  }
  return null;
}

/** Entspricht der Weg dem üblichen oder einer bekannten Alternative? Reihenfolge der Aufbaudarts ist egal. */
export function isUsualWay(rest, ids) {
  const norm = (way) => [...way.slice(0, -1)].sort().join(' ') + '>' + way.at(-1);
  return (CHECKOUTS.get(rest) ?? []).some((way) => norm(way) === norm(ids));
}
