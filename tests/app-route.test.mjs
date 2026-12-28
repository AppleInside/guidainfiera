import assert from 'node:assert/strict';
import test from 'node:test';
import { listUrl, mapUrl, moreUrl, parseRoute, standUrl } from '../src/lib/app-route.ts';

const at = (url) => { const { pathname, search } = new URL(url, 'https://guidainfiera.it'); return parseRoute(pathname, search); };

test('every screen has its own address, so Back closes it', () => {
  assert.equal(at('/').screen, 'home');
  assert.equal(at(listUrl).screen, 'list');
  assert.equal(at(mapUrl).screen, 'map');
  assert.equal(at(moreUrl).screen, 'more');
  assert.deepEqual(at(standUrl('search', 'barbaterre-1')), { area: 'search', screen: 'stand', standId: 'barbaterre-1' });
  assert.deepEqual(at(standUrl('personal', 'barbaterre-1')), { area: 'personal', screen: 'stand', standId: 'barbaterre-1' });
});

test('existing addresses stay valid, campaign tags included', () => {
  assert.equal(at('/?utm_source=qr&utm_campaign=app').screen, 'home');
  assert.equal(at('/la-mia-fiera').screen, 'personal');
  assert.equal(at('/profilo').screen, 'profile');
  assert.equal(at('/registrazione-completata').screen, 'home');
  assert.equal(at('/inesistente').screen, 'unknown');
});
