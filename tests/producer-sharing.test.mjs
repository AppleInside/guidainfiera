import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createProducersWhatsAppUrl } from '../src/lib/producer-sharing.ts';
import { wineKey } from '../src/lib/catalog-model.ts';
import { createTastedWinesWhatsAppUrl } from '../src/lib/tasted-sharing.ts';
import { sharingFooter } from '../src/lib/sharing-footer.ts';

const producers = Object.freeze([
  Object.freeze({
    name: 'Tenuta l’Apparita', city: 'Mìlano', region: 'Lombardia',
    pavilion: '29', aisle: 'F', stand: '14',
  }),
  Object.freeze({
    name: 'Vini & Vigne', city: '', region: 'Veneto',
    pavilion: '', aisle: '', stand: '',
  }),
]);

test('visited and favorite messages encode names, location and stand correctly', () => {
  for (const list of ['visited', 'favorites']) {
    const url = new URL(createProducersWhatsAppUrl(producers, list));
    assert.equal(url.origin, 'https://wa.me');
    const text = url.searchParams.get('text');
    assert.ok(text.startsWith(list === 'visited'
      ? 'I miei vignaioli visitati\n' : 'I miei vignaioli preferiti\n'));
    assert.ok(text.includes('1. Tenuta l’Apparita\nMìlano · Lombardia\nPadiglione 29 · Corsia F · Stand 14'));
    assert.ok(text.includes('2. Vini & Vigne\nVeneto'));
    assert.ok(text.endsWith(sharingFooter));
    assert.ok(text.includes('Condiviso da Guida in Fiera'));
    assert.ok(text.includes('Provala anche tu per organizzare la tua visita in fiera!'));
    const shared = new URL(text.split('\n').at(-1));
    assert.equal(shared.origin, 'https://guidainfiera.it');
    assert.equal(shared.searchParams.get('utm_source'), 'whatsapp');
    assert.ok(!text.includes('undefined'));
  }
  assert.equal(producers.length, 2);
  assert.equal(producers[0].name, 'Tenuta l’Apparita');
});

test('tasted wines use the same footer as visited and favorite shares', () => {
  const wine = {
    producer: 'Tenuta l’Apparita', name: 'Rosso & Co', vintage: '2023', appellation: 'Chianti DOCG', type: 'Rosso',
  };
  const text = new URL(createTastedWinesWhatsAppUrl([wine, { ...wine, name: 'Bianco' }], { [wineKey(wine)]: 4 })).searchParams.get('text');
  assert.ok(text.startsWith('🍷 I miei vini assaggiati\n'));
  assert.ok(text.includes('1. Rosso & Co\n   Tenuta l’Apparita · Annata 2023 · Chianti DOCG · 4/5 stelle'));
  assert.ok(text.includes('2. Bianco\n   Tenuta l’Apparita · Annata 2023 · Chianti DOCG\n'));
  assert.ok(text.endsWith(sharingFooter));
});

test('each share contains only the supplied list, including a single producer', () => {
  const text = new URL(createProducersWhatsAppUrl([producers[1]], 'favorites')).searchParams.get('text');
  assert.ok(text.includes('1. Vini & Vigne'));
  assert.ok(!text.includes('Tenuta l’Apparita'));
});

test('each open list has its own share action, and an empty list cannot be shared', () => {
  const list = readFileSync(new URL('../src/components/personal-list.tsx', import.meta.url), 'utf8');
  assert.ok(list.includes("createProducersWhatsAppUrl(visited, 'visited'), channel: 'visited_whatsapp'"));
  assert.ok(list.includes("createProducersWhatsAppUrl(favorites, 'favorites'), channel: 'favorites_whatsapp'"));
  assert.ok(list.includes("personal.tastedRatings), channel: 'tasted_whatsapp'"));
  assert.match(list, /onClick=\{\(\) => trackShare\(share\[list\]\.channel\)\}/);
  // The empty state replaces the whole list, share link included.
  const [empty, filled] = list.split('{count === 0 ? (')[1].split(') : (');
  assert.doesNotMatch(empty, /wa\.me|share\[list\]/);
  assert.equal(filled.match(/href=\{share\[list\]\.href\(\)\}/g).length, 1);
});
