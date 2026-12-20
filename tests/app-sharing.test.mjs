import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { appShareMessage, appWhatsAppShareUrl } from '../src/lib/app-sharing.ts';

test('app sharing opens WhatsApp with an introduction and the public app URL', () => {
  const url = new URL(appWhatsAppShareUrl);
  assert.equal(url.origin, 'https://wa.me');
  assert.equal(url.searchParams.get('text'), appShareMessage);
  assert.ok(appShareMessage.startsWith('Vai alla fiera FIVI?'));
  assert.ok(appShareMessage.includes('Cerca vini e vignaioli'));
  assert.ok(appShareMessage.includes('guida indipendente, non ufficiale FIVI'));
  const shared = new URL(appShareMessage.split('\n').at(-1));
  assert.equal(shared.origin, 'https://guidainfiera.it');
  assert.equal(shared.searchParams.get('utm_source'), 'whatsapp');
  assert.ok(!url.searchParams.has('phone'));
});

test('burger menu exposes one share action opening the method chooser', () => {
  const header = readFileSync(new URL('../src/components/home-header.tsx', import.meta.url), 'utf8');
  assert.match(header, /data-testid="menu-share-app"[\s\S]*?setOpen\(false\); setQrOpen\(true\)/);
  assert.ok(!header.includes('menu-share-qr'));
  assert.ok(!header.includes('href={appWhatsAppShareUrl}'));
});
