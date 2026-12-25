// Kurze Rechenwege, die nach einer falschen Antwort gezeigt werden.
import { value, numOf, label, total } from './darts.js';

export function whyField(id) {
  if (id === 'S25') return 'Single Bull ist der grüne Ring um die Mitte und zählt 25.';
  if (id === 'D25') return 'Bullseye ist die rote Mitte, zählt 50 und gilt als Doppel.';
  const n = numOf(id);
  const v = value(id);
  if (id[0] === 'S') return `Single ${n} zählt einfach ${n}.`;
  const m = id[0] === 'D' ? 2 : 3;
  if (n > 10 && n < 20) return `${m} × ${n} = ${m * 10} + ${m * (n - 10)} = ${v}`;
  if (m === 3 && n > 3 && n < 10) return `3 × ${n} = ${2 * n} + ${n} = ${v}`;
  return `${m} × ${n} = ${v}`;
}

export function whySum(ids) {
  const parts = ids.filter((id) => id[0] !== 'S').map((id) => `${label(id)} = ${value(id)}`);
  const values = ids.map(value).sort((a, b) => b - a);
  let sum = values[0];
  const steps = values.slice(1).map((v, i) => {
    const line = i === 0 ? `${sum} + ${v} = ${sum + v}` : `+ ${v} = ${sum + v}`;
    sum += v;
    return line;
  });
  return [...new Set(parts), steps.join(', ')].join('\n');
}

export function whyMinus(rest, score) {
  const result = rest - score;
  const ones = score % 10;
  const up = Math.ceil(score / 10) * 10;
  if (score > 10 && ones >= 7 && rest - up >= 0) {
    return `${rest} − ${up} = ${rest - up}, dann + ${up - score} = ${result}`;
  }
  if (score > 10 && ones > 0) {
    return `${rest} − ${score - ones} = ${rest - score + ones}, dann − ${ones} = ${result}`;
  }
  return `${rest} − ${score} = ${result}`;
}

export function whyVisit(rest, ids) {
  const score = total(ids);
  const count =
    ids.length > 1 ? `${ids.map(value).join(' + ')} = ${score}` : ids[0][0] === 'S' ? null : `${label(ids[0])} = ${score}`;
  return [count, whyMinus(rest, score)].filter(Boolean).join('\n');
}
