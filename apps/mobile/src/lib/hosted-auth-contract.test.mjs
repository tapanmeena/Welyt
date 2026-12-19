import assert from 'node:assert/strict';
import { test } from 'node:test';
import { base64Url, getHostedCallbackUrl, validateHostedCallback } from './hosted-auth-contract.ts';

const pending = {
  state: 'expected-state',
  codeVerifier: 'v'.repeat(43),
  redirectUri: 'welyt-dev://auth/callback',
  createdAt: 1000,
};

test('encodes PKCE bytes as unpadded base64url', () => {
  assert.equal(base64Url(new Uint8Array()), '');
  assert.equal(base64Url(new Uint8Array([255, 255, 255])), '____');
  assert.equal(base64Url(new Uint8Array([251, 255])), '-_8');
  assert.equal(base64Url(new Uint8Array(32)), 'A'.repeat(43));
});

test('resolves exact registered native and web callback URLs', () => {
  assert.equal(getHostedCallbackUrl('welyt-dev'), 'welyt-dev://auth/callback');
  assert.equal(getHostedCallbackUrl('welyt-preview'), 'welyt-preview://auth/callback');
  assert.equal(getHostedCallbackUrl('welyt'), 'welyt://auth/callback');
  assert.equal(
    getHostedCallbackUrl('welyt-dev', 'http://localhost:8081/'),
    'http://localhost:8081/auth/callback',
  );
});

test('accepts only a code from the matching unexpired transaction', () => {
  assert.equal(
    validateHostedCallback({ state: pending.state, code: 'code' }, pending, 2000),
    'code',
  );
  assert.throws(
    () => validateHostedCallback({ state: 'other', code: 'code' }, pending, 2000),
    /could not be verified/,
  );
  assert.throws(
    () => validateHostedCallback({ state: [pending.state], code: 'code' }, pending, 2000),
    /could not be verified/,
  );
  assert.throws(
    () => validateHostedCallback({ state: pending.state }, pending, 2000),
    /did not return/,
  );
  assert.throws(
    () => validateHostedCallback({ state: pending.state, code: 'code' }, null, 2000),
    /expired/,
  );
  assert.throws(
    () => validateHostedCallback({ state: pending.state, code: 'code' }, pending, 601001),
    /expired/,
  );
  assert.throws(
    () => validateHostedCallback({ state: pending.state, code: 'code' }, pending, 999),
    /expired/,
  );
});

test('rejects an array code instead of passing it to the token endpoint', () => {
  assert.throws(
    () =>
      validateHostedCallback({ state: pending.state, code: ['first', 'second'] }, pending, 2000),
    /did not return/,
  );
});

test('surfaces hosted provider errors without mistaking them for a successful callback', () => {
  assert.throws(
    () =>
      validateHostedCallback(
        { error: 'access_denied', error_description: 'Cancelled' },
        pending,
        2000,
      ),
    /Cancelled/,
  );
  assert.throws(
    () => validateHostedCallback({ error: 'server_error' }, pending, 2000),
    /could not complete/,
  );
});
