// Maße und Treffererkennung der Dartscheibe (Mittelpunkt 0/0, Radius 200 inklusive Zahlenring).
// Doppel- und Tripleringe sind breiter als auf dem echten Board, damit man sie mit dem Daumen trifft.
import { RING, numOf } from './darts.js';

export const R = {
  bull: 13,
  outer: 28,
  tripleIn: 87,
  tripleOut: 108,
  doubleIn: 149,
  doubleOut: 170,
  numbers: 185,
  board: 200,
};

const RAD = Math.PI / 180;

/** Winkel im Uhrzeigersinn ab oben (Grad) und Abstand -> Koordinaten. */
export function polar(angle, r) {
  return [Math.sin(angle * RAD) * r, -Math.cos(angle * RAD) * r];
}

/** Mittelwinkel des Segments einer Zahl. */
export const angleOf = (n) => RING.indexOf(n) * 18;

/** Zahl des Segments an einer Stelle, unabhängig vom Ring (auch über dem Zahlenring). */
export function wedgeAt(x, y) {
  const angle = (Math.atan2(x, -y) / RAD + 360 + 9) % 360;
  return RING[Math.floor(angle / 18)];
}

/** Feld an einer Stelle oder null außerhalb des Doppelrings. */
export function fieldAt(x, y) {
  const r = Math.hypot(x, y);
  if (r <= R.bull) return 'D25';
  if (r <= R.outer) return 'S25';
  if (r > R.doubleOut) return null;
  const n = wedgeAt(x, y);
  if (r >= R.doubleIn) return `D${n}`;
  if (r >= R.tripleIn && r <= R.tripleOut) return `T${n}`;
  return `S${n}`;
}

/** Zufällige Stelle im Feld mit Abstand zum Draht. */
export function pointIn(id, rng = Math.random) {
  const between = (a, b) => a + (b - a) * rng();
  if (id === 'D25') return polar(rng() * 360, between(0, R.bull - 7));
  if (id === 'S25') return polar(rng() * 360, between(R.bull + 5, R.outer - 5));
  const band = {
    D: [R.doubleIn + 6, R.doubleOut - 6],
    T: [R.tripleIn + 6, R.tripleOut - 6],
    S: rng() < 0.65 ? [R.tripleOut + 9, R.doubleIn - 9] : [55, R.tripleIn - 9],
  }[id[0]];
  return polar(angleOf(numOf(id)) + between(-5, 5), between(...band));
}

/** Stellen für mehrere Darts, die sich nicht verdecken. */
export function placeDarts(ids, rng = Math.random) {
  const placed = [];
  for (const id of ids) {
    let best = null;
    let bestGap = -1;
    for (let i = 0; i < 24 && bestGap < 17; i++) {
      const [x, y] = pointIn(id, rng);
      const gap = Math.min(...placed.map((p) => Math.hypot(p.x - x, p.y - y)), 99);
      if (gap > bestGap) [best, bestGap] = [{ id, x, y }, gap];
    }
    placed.push(best);
  }
  return placed;
}

const f = (v) => v.toFixed(2);

/** SVG-Pfad eines Ringausschnitts. */
export function sector(from, to, inner, outer) {
  const [ax, ay] = polar(from, outer);
  const [bx, by] = polar(to, outer);
  const [cx, cy] = polar(to, inner);
  const [dx, dy] = polar(from, inner);
  return `M${f(ax)} ${f(ay)}A${outer} ${outer} 0 0 1 ${f(bx)} ${f(by)}L${f(cx)} ${f(cy)}A${inner} ${inner} 0 0 0 ${f(dx)} ${f(dy)}Z`;
}
