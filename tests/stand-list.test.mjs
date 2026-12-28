import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { displayCity, displayPlace } from '../src/lib/display-place.ts';
import {
  emptyFilters, filterStands, groupByPavilion, indexStands, orderStands, searchStands, suggestSearches, wineTypes,
} from '../src/lib/stand-list.ts';

const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const catalog = json('../src/data/catalogo.json');
const index = indexStands(catalog.producers, catalog.wines);
const find = (query, filters = {}) => filterStands(searchStands(index, query), { ...emptyFilters, ...filters });
const wineCount = (stands) => stands.reduce((sum, { wines }) => sum + wines.length, 0);

test('"Marche" finds 67 stands as text and 64 as an exact region filter', () => {
  assert.equal(find('Marche').stands.length, 67);
  const filtered = find('', { region: 'Marche' }).stands;
  assert.equal(filtered.length, 64);
  assert.ok(filtered.every(({ producer }) => producer.region === 'Marche'));
});

test('no text lists all 991 stands; "Lambrusco" finds 24 stands and 95 wines in both orders', () => {
  assert.equal(find('').stands.length, 991);
  assert.equal(find('', { region: 'Toscana' }).stands.length, 116);
  for (const order of ['az', 'padiglione']) {
    const stands = orderStands(find('Lambrusco').stands, order);
    assert.equal(stands.length, 24);
    assert.equal(wineCount(stands), 95);
  }
});

test('A–Z is alphabetical; Padiglione goes 29, 30, Mall, then aisle, then numeric stand', () => {
  const names = orderStands(find('').stands, 'az').map(({ producer }) => producer.name);
  assert.equal(names.length, 991);
  const place = (pavilion, aisle, stand) => ({ name: `${pavilion}-${aisle}-${stand}`, region: '', province: '', city: '', pavilion, aisle, stand });
  const shuffled = [place('MALL', 'A', '1'), place('30', 'B', '2'), place('30', 'A', '10'), place('30', 'A', '9'), place('29', 'G', '100'), place('30', 'A', '100')];
  const ordered = orderStands(searchStands(indexStands(shuffled, []), ''), 'padiglione').map(({ producer }) => producer.name);
  assert.deepEqual(ordered, ['29-G-100', '30-A-9', '30-A-10', '30-A-100', '30-B-2', 'MALL-A-1']);
  const groups = groupByPavilion(orderStands(find('').stands, 'padiglione'), ({ producer }) => producer.pavilion);
  assert.deepEqual(groups.map(({ title, items }) => [title, items.length]), [['Padiglione 29', 348], ['Padiglione 30', 612], ['Mall', 31]]);
});

test('region, pavilion and wine type combine with each other and with the text', () => {
  const filters = { region: 'Emilia-Romagna', pavilion: '30', type: 'Rosato' };
  const { stands, total, pavilionCounts } = find('Lambrusco', filters);
  assert.ok(stands.length > 0 && stands.length < find('Lambrusco').stands.length);
  for (const { producer, wines, namesWines } of stands) {
    assert.equal(producer.region, 'Emilia-Romagna');
    assert.equal(producer.pavilion, '30');
    assert.ok(wines.length > 0 && wines.every(({ type }) => type === 'Rosato'));
    assert.ok(namesWines);
  }
  // Pavilion counts follow the other filters, not the chosen pavilion.
  assert.equal(pavilionCounts['30'], stands.length);
  assert.equal(pavilionCounts['29'] + pavilionCounts['30'] + pavilionCounts.MALL, total);
  assert.equal(find('Lambrusco', { ...filters, pavilion: '' }).stands.length, total);
});

test('every wine type and region offered as a filter exists in the catalog', () => {
  const types = new Set(catalog.wines.map(({ type }) => type));
  assert.ok(wineTypes.every((type) => types.has(type)));
  const regions = json('../src/data/italia-regioni.json').regions.map(({ name }) => name).sort();
  assert.deepEqual(regions, [...new Set(catalog.producers.map(({ region }) => region))].sort());
});

test('"Forse cercavi" corrects typos with at most 3 words that do find something', () => {
  assert.equal(suggestSearches(index, 'Lambrsuco')[0], 'Lambrusco');
  assert.equal(suggestSearches(index, 'nebiolo')[0], 'Nebbiolo');
  for (const query of ['Lambrsuco', 'nebiolo', 'barollo', 'vermentno']) {
    assert.equal(find(query).stands.length, 0, query);
    const suggestions = suggestSearches(index, query);
    assert.ok(suggestions.length > 0 && suggestions.length <= 3, query);
    for (const suggestion of suggestions) assert.ok(find(suggestion).stands.length > 0, suggestion);
  }
  assert.deepEqual(suggestSearches(index, 'xyz'), []);
  assert.deepEqual(suggestSearches(index, 'qqqqqqqqqqqq'), []);
});

test('uppercase city names are readable on screen, the others stay as they are', () => {
  assert.equal(displayCity('CASTELVETRO DI MODENA'), 'Castelvetro di Modena');
  assert.equal(displayCity('SANT’ANGELO ALL’ESCA'), 'Sant’Angelo all’Esca');
  assert.equal(displayCity("MORRO D'ALBA"), "Morro d'Alba");
  assert.equal(displayCity("RONCA'"), 'Roncà');
  assert.equal(displayCity('S.MASSENZA VALLELAGHI'), 'S.Massenza Vallelaghi');
  assert.equal(displayCity('Quattro Castella'), 'Quattro Castella');
  assert.equal(displayPlace({ city: 'SASSARI (SS)', province: 'SS', region: 'Sardegna' }), 'Sassari (SS), Sardegna');
  assert.equal(displayPlace({ city: 'SP', province: 'SP', region: 'Liguria' }), 'SP, Liguria');
});
