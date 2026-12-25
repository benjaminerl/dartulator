import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const sw = readFileSync(new URL('sw.js', root), 'utf8');
const listed = [...sw.matchAll(/'((?:css|fonts|icons|js)\/[^']+|manifest\.webmanifest)'/g)].map((m) => m[1]);

test('Offline-Liste: jede Datei existiert und jedes Skript ist dabei', () => {
  for (const file of listed) assert.ok(existsSync(new URL(file, root)), file);
  const scripts = readdirSync(new URL('js/', root), { recursive: true })
    .map((f) => `js/${f.replaceAll('\\', '/')}`)
    .filter((f) => f.endsWith('.js'));
  for (const file of scripts) assert.ok(listed.includes(file), `${file} fehlt in sw.js`);
});

test('Manifest: alle Symbole existieren', () => {
  const manifest = JSON.parse(readFileSync(new URL('manifest.webmanifest', root), 'utf8'));
  for (const icon of manifest.icons) assert.ok(existsSync(new URL(icon.src, root)), icon.src);
});
