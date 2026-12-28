import assert from 'node:assert/strict';
import test from 'node:test';
import { describeRemoval, rateProducer, rateWine, restoreItem, toggleItem } from '../src/lib/personal-actions.ts';

const state = Object.freeze({
  visited: ['a', 'b', 'c'], favorites: ['a', 'b', 'c'], tasted: ['w1', 'w2'],
  tastedRatings: { w2: 5 }, producerRatings: { b: 4 },
});

test('a wine is tasted at once, without a rating; a second touch removes it with its rating', () => {
  const tasted = toggleItem(state, 'tasted', 'w3');
  assert.deepEqual(tasted.tasted, ['w1', 'w2', 'w3']);
  assert.deepEqual(tasted.tastedRatings, { w2: 5 });
  const rated = rateWine(tasted, 'w3', 3);
  assert.deepEqual(rated.tasted, ['w1', 'w2', 'w3']);
  assert.equal(rated.tastedRatings.w3, 3);
  assert.deepEqual(rateWine(rated, 'w3', 0), tasted);
  assert.deepEqual(toggleItem(rated, 'tasted', 'w3'), { ...state });
});

test('"Annulla" puts the item back in its place with its rating, keeping later changes', () => {
  const removal = describeRemoval(state, 'tasted', 'w2');
  const later = toggleItem(toggleItem(state, 'tasted', 'w2'), 'favorites', 'd');
  const restored = restoreItem(later, removal);
  assert.deepEqual(restored.tasted, ['w1', 'w2']);
  assert.deepEqual(restored.tastedRatings, { w2: 5 });
  assert.deepEqual(restored.favorites, ['a', 'b', 'c', 'd']);

  for (const group of ['visited', 'favorites']) {
    const undone = restoreItem(toggleItem(state, group, 'b'), describeRemoval(state, group, 'b'));
    assert.deepEqual(undone, { ...state });
  }
  // Already added again: nothing to do.
  assert.equal(restoreItem(state, describeRemoval(state, 'visited', 'b')), state);
});

test('changes never mutate the saved state, and removing a visit keeps the producer rating', () => {
  assert.equal(toggleItem(state, 'visited', 'b').producerRatings.b, 4);
  assert.equal(rateProducer(state, 'a', 2).producerRatings.a, 2);
  assert.deepEqual(rateProducer(state, 'b', 0).producerRatings, {});
  assert.deepEqual(state.producerRatings, { b: 4 });
  assert.deepEqual(Object.keys(rateWine(state, 'x', 1)).sort(), ['favorites', 'producerRatings', 'tasted', 'tastedRatings', 'visited']);
});
