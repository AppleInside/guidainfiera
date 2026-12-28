import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { producerLink } from '../src/lib/producer-site.ts';

const href = (value) => producerLink(value)?.href ?? null;

test('aggiunge lo schema mancante e lascia invariati i siti completi', () => {
  assert.equal(href('www.maligni.it'), 'https://www.maligni.it/');
  assert.equal(href('grifalcovini.com'), 'https://grifalcovini.com/');
  assert.equal(href('http://www.debeaumont.it'), 'http://www.debeaumont.it/');
  assert.equal(href('https://esempio.it/vini?a=1'), 'https://esempio.it/vini?a=1');
});

test('corregge i refusi presenti nel catalogo', () => {
  assert.equal(href('https//laspinosa.it'), 'https://laspinosa.it/');
  assert.equal(href('https:// www.cantinepozzobon.com'), 'https://www.cantinepozzobon.com/');
  assert.equal(href('https://www abrigo.it'), 'https://www.abrigo.it/');
  assert.equal(href('barisel. it'), 'https://barisel.it/');
  assert.equal(href('vignealcolle,com'), 'https://vignealcolle.com/');
  assert.equal(href('www.de-quarto.it - www.dequarto.wine'), 'https://www.de-quarto.it/');
  assert.equal(href('http://www.http://cantinatessari.com/'), 'http://cantinatessari.com/');
});

test('le email diventano mailto, i segnaposto non mostrano alcun link', () => {
  assert.deepEqual(producerLink('info@roggerovini.it'), { href: 'mailto:info@roggerovini.it', kind: 'email' });
  for (const value of ['', undefined, '-', '--', 'no', 'NO', 'no sito', 'assente', 'in costruzione', 'wwwwww', 'la_pescinella_wine', 'javascript:alert(1)']) {
    assert.equal(producerLink(value), null, String(value));
  }
});

test('ogni link del catalogo è assoluto', () => {
  const { producers } = JSON.parse(readFileSync(new URL('../src/data/catalogo.json', import.meta.url), 'utf8'));
  for (const { site } of producers) {
    const link = producerLink(site);
    if (link) assert.match(link.href, /^(https?:\/\/|mailto:)/);
  }
});
