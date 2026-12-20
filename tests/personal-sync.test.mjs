import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyLists, diffLists, applyChanges, importLists } from '../src/lib/personal-sync.ts';

test('imports guest data without losing account choices or overwriting ratings', () => {
  const account = { ...emptyLists(), favorites: ['a'], tasted: ['wine-a'], tastedRatings: { 'wine-a': 5 } };
  const guest = { ...emptyLists(), favorites: ['b', 'a'], tasted: ['wine-a', 'wine-b'], tastedRatings: { 'wine-a': 2, 'wine-b': 4 } };
  const merged = importLists(account, guest);
  assert.deepEqual(merged.favorites, ['a', 'b']);
  assert.deepEqual(merged.tasted, ['wine-a', 'wine-b']);
  assert.deepEqual(merged.tastedRatings, { 'wine-a': 5, 'wine-b': 4 });
  assert.deepEqual(importLists(merged, guest), merged);
});
test('replaying changes onto latest cloud version preserves unrelated device edits', () => {
  const before = { ...emptyLists(), favorites: ['removed', 'retained'] };
  const after = { ...emptyLists(), favorites: ['retained', 'added'], tasted: ['wine'], tastedRatings: { wine: 4 } };
  const remote = { ...before, favorites: ['removed', 'retained', 'other-device'], visited: ['stand'] };
  const merged = applyChanges(remote, diffLists(before, after));
  assert.deepEqual(merged.favorites, ['retained', 'other-device', 'added']);
  assert.deepEqual(merged.visited, ['stand']);
  assert.deepEqual(merged.tastedRatings, { wine: 4 });
  assert.deepEqual(applyChanges(merged, diffLists(before, after)), merged);
});
test('removing a tasted wine and its rating remains a deletion after conflict replay', () => {
  const before = { ...emptyLists(), tasted: ['wine'], tastedRatings: { wine: 5 } };
  const changes = diffLists(before, emptyLists());
  assert.deepEqual(applyChanges(before, changes), emptyLists());
  assert.deepEqual(applyChanges(applyChanges(before, changes), changes), emptyLists());
});
test('empty pending queue does not erase latest cloud state', () => {
  const cloud = { ...emptyLists(), favorites: ['remote'], producerRatings: { producer: 3 } };
  assert.deepEqual(applyChanges(cloud, []), cloud);
});
