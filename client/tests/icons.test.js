import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { ICONS } from '../src/constants/icons.js';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src');
const sources = fs
  .readdirSync(SRC, { recursive: true })
  .filter((file) => /\.jsx?$/.test(file) && !file.endsWith('icons.js'))
  .map((file) => fs.readFileSync(path.join(SRC, file), 'utf8'))
  .join('\n');

test('the icon list is sorted, as Google Fonts requires, and has no repeats', () => {
  assert.deepEqual([...ICONS], [...new Set(ICONS)].sort());
});

test('every icon used is in the list, and nothing unused is downloaded', () => {
  const used = new Set();
  for (const [, name] of sources.matchAll(/(?:[iI]con(?:=|: )|<Icon\s+name=)["']([a-z0-9_]+)["']/g)) used.add(name);
  for (const [, expression] of sources.matchAll(/(?:icon|name)=\{([^{}]*)\}/g)) {
    for (const [, name] of expression.matchAll(/[?:]\s*'([a-z0-9_]+)'/g)) used.add(name);
  }
  assert.deepEqual([...used].filter((name) => !ICONS.includes(name)), []);
  assert.deepEqual(ICONS.filter((name) => !sources.includes(`'${name}'`) && !sources.includes(`"${name}"`)), []);
});
