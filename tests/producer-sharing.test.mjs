import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createProducersWhatsAppUrl } from '../src/lib/producer-sharing.ts';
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
    assert.ok(text.includes('Condiviso da Guida ai Vignaioli in Fiera'));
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
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const builder = app.slice(app.indexOf('const createTastedWinesWhatsAppUrl'), app.indexOf('const loadPersonalStore'));
  assert.match(builder, /entries,[\s\S]*?sharingFooter,/);
  assert.match(app, /import \{ sharingFooter \} from '@\/lib\/sharing-footer'/);
});

test('each share contains only the supplied list, including a single producer', () => {
  const text = new URL(createProducersWhatsAppUrl([producers[1]], 'favorites')).searchParams.get('text');
  assert.ok(text.includes('1. Vini & Vigne'));
  assert.ok(!text.includes('Tenuta l’Apparita'));
});

test('both producer lists expose their own share action and empty lists cannot be shared', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.ok(app.includes('action={<ProducerWhatsAppShare records={visitedProducers} list="visited" />}'));
  assert.ok(app.includes('action={<ProducerWhatsAppShare records={favoriteProducers} list="favorites" />}'));
  const component = readFileSync(new URL('../src/components/producer-whatsapp-share.tsx', import.meta.url), 'utf8');
  assert.ok(component.includes('if (records.length === 0) {'));
  assert.match(component, /<button[\s\S]*?disabled[\s\S]*?<\/button>/);
  assert.ok(!app.includes('count > 0 && action &&'));
  assert.match(app, /tastedRecords\.length === 0 \? \([\s\S]*?<button[\s\S]*?disabled[\s\S]*?button-share-tasted-wines/);
});
