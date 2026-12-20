import assert from 'node:assert/strict';
import test from 'node:test';
import { searchViewportInsets } from '../src/hooks/use-search-viewport.ts';

test('keyboard pan follows the visible viewport and preserves the iPhone safe area', () => {
  const before = searchViewportInsets(0, 59, 0, false);
  const keyboard = searchViewportInsets(110, 0, before.safeTop, true);
  assert.deepEqual(keyboard, { top: 110, safeTop: 59 });
  // Panel begins below the visible viewport's status area, with 12px clearance.
  assert.equal(keyboard.top + keyboard.safeTop + 12 - 110, 71);
});

test('viewport updates do not accumulate offsets and reset after compact search', () => {
  assert.deepEqual(searchViewportInsets(40, 0, 59, true), { top: 40, safeTop: 59 });
  assert.deepEqual(searchViewportInsets(0, 59, 59, true), { top: 0, safeTop: 59 });
  assert.deepEqual(searchViewportInsets(0, 0, 59, false), { top: 0, safeTop: 0 });
});

test('regular mobile/desktop viewport and negative overscroll remain safe', () => {
  assert.deepEqual(searchViewportInsets(0, 0, 0, true), { top: 0, safeTop: 0 });
  assert.deepEqual(searchViewportInsets(-12, 44, 44, true), { top: 0, safeTop: 44 });
  assert.deepEqual(searchViewportInsets(120, 0, 0, false), { top: 0, safeTop: 0 });
});
