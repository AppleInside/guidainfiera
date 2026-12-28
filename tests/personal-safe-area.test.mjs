import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../src/components/shell.css', import.meta.url), 'utf8');
const rule = (selector) => {
  const found = css.match(new RegExp(`(?:^|\\n) *${selector.replace(/[.()]/g, '\\$&')} \\{([^}]*)\\}`));
  assert.ok(found, `Missing rule ${selector}`);
  return found[1];
};

test('installed iOS app uses a non-overlay status bar', () => {
  const html = readFileSync(new URL('../src/app/layout.tsx', import.meta.url), 'utf8');
  assert.match(html, /statusBarStyle: 'black'/);
  assert.ok(!html.includes('black-translucent'));
});

test('the bottom bar reserves the safe area once and pages leave room for it', () => {
  const bar = rule('.bottom-nav');
  assert.match(bar, /height: calc\(var\(--nav-height\) \+ env\(safe-area-inset-bottom, 0px\)\)/);
  assert.match(bar, /padding-bottom: env\(safe-area-inset-bottom, 0px\)/);
  assert.match(css, /max-width: 999px[\s\S]*?\.app-shell \{ padding-bottom: calc\(var\(--nav-height\) \+ env\(safe-area-inset-bottom, 0px\)\)/);
  assert.match(css, /\.search-focused \.bottom-nav \{ display: none/);
});

test('every phone screen starts below the status area', () => {
  assert.match(rule('.search-header'), /padding: calc\(env\(safe-area-inset-top, 0px\) \+/);
  assert.match(rule('.screen-home .search-header'), /padding: calc\(env\(safe-area-inset-top, 0px\) \+/);
  assert.match(css, /:not\(\.screen-home, \.screen-list\) \{ padding-top: var\(--top-strip\); \}/);
  const base = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  assert.match(base, /--top-strip: calc\(env\(safe-area-inset-top, 0px\) \+ 12px\)/);
  assert.match(base, /\.top-strip \{ position: fixed;[^}]*height: var\(--top-strip\); background: var\(--surface\)/);
});
