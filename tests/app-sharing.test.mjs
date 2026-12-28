import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { appShareMessage, appWhatsAppShareUrl } from '../src/lib/app-sharing.ts';

test('app sharing opens WhatsApp with an introduction and the public app URL', () => {
  const url = new URL(appWhatsAppShareUrl);
  assert.equal(url.origin, 'https://wa.me');
  assert.equal(url.searchParams.get('text'), appShareMessage);
  assert.ok(appShareMessage.startsWith('Vai in fiera?'));
  assert.ok(appShareMessage.includes('Cerca vini e vignaioli'));
  assert.ok(appShareMessage.includes('guida indipendente e non ufficiale'));
  const shared = new URL(appShareMessage.split('\n').at(-1));
  assert.equal(shared.origin, 'https://guidainfiera.it');
  assert.equal(shared.searchParams.get('utm_source'), 'whatsapp');
  assert.ok(!url.searchParams.has('phone'));
});

test('"Altro" exposes one share action opening the method chooser', () => {
  const more = readFileSync(new URL('../src/components/more-page.tsx', import.meta.url), 'utf8');
  assert.match(more, /data-testid="menu-share-app"[\s\S]{0,40}?setQrOpen\(true\)/);
  assert.ok(!more.includes('menu-share-qr'));
  assert.ok(!more.includes('href={appWhatsAppShareUrl}'));
});
