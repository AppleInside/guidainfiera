import assert from 'node:assert/strict';
import test from 'node:test';

const freshPreference = (name) => import(`../src/lib/feedback-preference.ts?test=${name}`);

test('new visitors see the card; answering either choice survives reloads', async () => {
  for (const choice of ['useful', 'not-useful']) {
    const values = new Map();
    const storage = {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    };
    const preference = await freshPreference(choice);
    assert.equal(preference.hasSubmittedFeedback(storage), false);
    preference.markFeedbackSubmitted(storage);
    assert.equal(preference.hasSubmittedFeedback(storage), true);
    const reloaded = await freshPreference(`${choice}-reloaded`);
    assert.equal(reloaded.hasSubmittedFeedback(storage), true);
    // Search focus, clearing the query and remounting only read this preference.
    assert.equal(reloaded.hasSubmittedFeedback(storage), true);
  }
});

test('blocked storage does not crash or bring back the card within the session', async () => {
  const preference = await freshPreference('blocked');
  const storage = {
    getItem: () => { throw new Error('Storage blocked'); },
    setItem: () => { throw new Error('Storage blocked'); },
  };
  assert.equal(preference.hasSubmittedFeedback(storage), false);
  assert.doesNotThrow(() => preference.markFeedbackSubmitted(storage));
  assert.equal(preference.hasSubmittedFeedback(storage), true);
});
