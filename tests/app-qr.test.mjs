import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QRCodeSVG } from 'qrcode.react';
import { publicAppUrl } from '../src/lib/sharing-footer.ts';

test('public app QR renders locally in black and white with a four-module quiet zone', () => {
  const svg = renderToStaticMarkup(createElement(QRCodeSVG, {
    value: publicAppUrl, size: 280, level: 'M', marginSize: 4,
    bgColor: '#FFFFFF', fgColor: '#000000',
  }));
  assert.match(svg, /<svg/);
  assert.match(svg, /width="280"/);
  assert.match(svg, /fill="#FFFFFF"/);
  assert.match(svg, /fill="#000000"/);
  assert.match(svg, /<path[^>]*d="/);
  assert.ok(!svg.includes('<image'));
  assert.equal(publicAppUrl, 'https://guidainfiera.it');
});

test('menu opens a QR dialog using the same public URL as app shares', () => {
  const header = readFileSync(new URL('../src/components/home-header.tsx', import.meta.url), 'utf8');
  const dialog = readFileSync(new URL('../src/components/app-qr-dialog.tsx', import.meta.url), 'utf8');
  assert.match(header, /data-testid="menu-share-app"[\s\S]*?setOpen\(false\); setQrOpen\(true\)/);
  assert.match(header, /<AppQrDialog open=\{qrOpen\} onOpenChange=\{setQrOpen\}/);
  assert.match(dialog, /value=\{`\$\{publicAppUrl\}\?utm_source=qr&utm_campaign=app`\}/);
  assert.match(dialog, /marginSize=\{4\}/);
  assert.match(dialog, /onCloseAutoFocus/);
  assert.match(dialog, /<DialogTitle/);
  assert.match(dialog, /<DialogDescription/);
  assert.match(dialog, /href=\{appWhatsAppShareUrl\}/);
  assert.match(dialog, /data-testid="share-app-qr"[\s\S]*?setShowQr\(true\)/);
  assert.match(dialog, /useState\(false\)/);
  assert.match(dialog, /if \(!open\) setShowQr\(false\)/);
});
