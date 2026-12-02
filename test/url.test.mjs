import assert from 'node:assert/strict';
import test from 'node:test';

import { delayUrlOf, isHttpUrl } from '../client/src/lib/url.js';

test('isHttpUrl accepts http and https with a host', () => {
  assert.equal(isHttpUrl('http://cp.cloudflare.com/generate_204'), true);
  assert.equal(isHttpUrl('https://example.com'), true);
  assert.equal(isHttpUrl('  https://example.com/a?b=1  '), true);
});

test('isHttpUrl rejects other schemes and junk', () => {
  for (const value of ['ftp://example.com', 'file:///etc/passwd', 'example.com', '', '   ', null, undefined, 'http://']) {
    assert.equal(isHttpUrl(value), false, String(value));
  }
});

test('delayUrlOf prefers a valid override and otherwise falls back', () => {
  assert.equal(delayUrlOf('https://a.example/204', 'http://default/204'), 'https://a.example/204');
  assert.equal(delayUrlOf('ftp://bad', 'http://default/204'), 'http://default/204');
  assert.equal(delayUrlOf('', 'http://default/204'), 'http://default/204');
  assert.equal(delayUrlOf(undefined, ''), '');
});
