import assert from 'node:assert/strict';
import test from 'node:test';

const fresh = (name) => import(`../src/lib/intro-preference.ts?test=${name}`);

test('finishing or skipping remembers the introduction across reloads', async () => {
  for (const action of ['skip', 'finish']) {
    const values = new Map();
    const storage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    };
    const preference = await fresh(action);
    assert.equal(preference.hasSeenIntroGuide(storage), false);
    preference.markIntroGuideSeen(storage);
    const reloaded = await fresh(`${action}-reloaded`);
    assert.equal(reloaded.hasSeenIntroGuide(storage), true);
  }
});

test('blocked storage never prevents skipping the guide', async () => {
  const preference = await fresh('blocked');
  const storage = {
    getItem: () => { throw new Error('Blocked'); },
    setItem: () => { throw new Error('Blocked'); },
  };
  assert.equal(preference.hasSeenIntroGuide(storage), false);
  assert.doesNotThrow(() => preference.markIntroGuideSeen(storage));
  assert.equal(preference.hasSeenIntroGuide(storage), true);
});
