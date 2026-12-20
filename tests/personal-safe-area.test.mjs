import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('installed iOS app uses a non-overlay status bar', () => {
  const html = readFileSync(new URL('../src/app/layout.tsx', import.meta.url), 'utf8');
  assert.match(html, /statusBarStyle: 'black'/);
  assert.ok(!html.includes('black-translucent'));
});

test('personal navigation shares mobile home dimensions and reserves safe areas once', () => {
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  const rules = [...css.matchAll(/\.personal-page\s*\{([^}]+)\}/g)]
    .map((match) => match[1])
    .filter((body) => /\bpadding:/.test(body));
  assert.equal(rules.length, 2);
  for (const body of rules) {
    assert.match(body, /padding:\s*0 0 /);
    assert.match(body, /calc\(\d+px \+ env\(safe-area-inset-bottom, 0px\)\)/);
  }
  assert.match(css, /\.topbar,\s*\.personal-page-header\s*\{[^}]*min-height: 96px;[^}]*padding: max\(24px, calc\(env\(safe-area-inset-top\) \+ 12px\)\) 0 14px;/);
  assert.match(css, /\.personal-page-back\s*\{[^}]*min-height: 52px;/);
});
