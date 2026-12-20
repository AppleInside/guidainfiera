import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { matchingWinesFirst, wineMatchesQuery } from '../src/lib/wine-search.ts';

const catalog = JSON.parse(readFileSync(new URL('../src/data/fivi-data.json', import.meta.url)));
const wine = (overrides = {}) => ({
  name: 'Vino', grapes: '', appellation: '', type: '', classification: '', ...overrides,
});

test('Pinot bianco requires the complete phrase in a single wine field', () => {
  assert.equal(wineMatchesQuery(wine({ grapes: 'Pinot Nero', type: 'Bianco' }), 'pinot bianco'), false);
  assert.equal(wineMatchesQuery(wine({ grapes: 'Chardonnay' }), 'pinot bianco'), false);
  assert.equal(wineMatchesQuery(wine({ grapes: 'Chardonnay, Pinot Bianco' }), 'pinot bianco'), true);
  assert.equal(wineMatchesQuery(wine({ name: 'Pinot Bianco DOC' }), ' PINOT   BIANCO '), true);
  assert.equal(wineMatchesQuery(wine({ grapes: 'Pinot Bianco' }), '  '), false);
});

test('compatible wines come first, preserving group order and original catalog', () => {
  const input = [wine({ name: 'Rosso' }), wine({ name: 'Pinot Bianco' }), wine({ name: 'Altro' }), wine({ name: 'Blend', grapes: 'Pinot Bianco, Chardonnay' })];
  const original = [...input];
  assert.deepEqual(matchingWinesFirst(input, 'pinot bianco').map(w => w.name), ['Pinot Bianco', 'Blend', 'Rosso', 'Altro']);
  assert.deepEqual(input, original);
  assert.deepEqual(matchingWinesFirst(input, ''), input);
  assert.deepEqual(matchingWinesFirst(input, 'inesistente'), input);
});

test('real catalog: every Pinot bianco producer has a compatible wine first', () => {
  const matching = catalog.wines.filter(w => wineMatchesQuery(w, 'pinot bianco'));
  assert.ok(matching.length > 0);
  const names = new Set(matching.map(w => w.producer));
  for (const name of names) {
    const all = catalog.wines.filter(w => w.producer === name);
    const ordered = matchingWinesFirst(all, 'pinot bianco');
    assert.ok(wineMatchesQuery(ordered[0], 'pinot bianco'), name);
    let sawOther = false;
    for (const w of ordered) {
      if (!wineMatchesQuery(w, 'pinot bianco')) sawOther = true;
      else assert.equal(sawOther, false, `${name}: compatible wine after unrelated wine`);
    }
  }
});
