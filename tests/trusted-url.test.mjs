import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { isTrustedRendererUrl } = require('../electron/trusted-url.cjs');

test('packaged VYBE renderer origin is trusted', () => {
  assert.equal(isTrustedRendererUrl('vybe://app/'), true);
  assert.equal(isTrustedRendererUrl('vybe://app/index.html'), true);
});

test('development origin is trusted only when dev mode is explicitly enabled', () => {
  assert.equal(isTrustedRendererUrl('http://127.0.0.1:5173/', false), false);
  assert.equal(isTrustedRendererUrl('http://127.0.0.1:5173/', true), true);
});

test('lookalike, remote and credential-bearing origins are rejected', () => {
  for (const url of [
    'http://127.0.0.1:5173.evil.test/',
    'http://localhost:5173/',
    'https://127.0.0.1:5173/',
    'http://127.0.0.1:5173@evil.test/',
    'http://127.0.0.1:5173.evil.test/path',
    'https://example.com/',
    'not a url'
  ]) {
    assert.equal(isTrustedRendererUrl(url, true), false, url);
  }
});
