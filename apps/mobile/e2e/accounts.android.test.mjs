import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import path from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { indiaBusinessDate } from '@welyt/shared';
import { AuthVerifyError, extractBearerToken } from '@tapanmeena/authkit-verify';
import { buildApp } from '../../api/src/app.ts';
import { loadApiEnv } from '../../api/src/config/env.ts';
import { createDatabase } from '../../api/src/db/client.ts';
import { fxRates } from '../../api/src/db/schema.ts';
import { FRANKFURTER_SOURCE } from '../../api/src/modules/fx/frankfurter.provider.ts';
import { connectAndroid } from './android-device.mjs';

const mobileDir = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const { getConfig } = require('expo/config');
const metroCli = path.join(path.dirname(require.resolve('expo/package.json')), 'bin', 'cli');
const fixtureName = 'Welyt Android Fixture';

async function fixtureApi(cleanup) {
  const database = createDatabase(':memory:');
  cleanup.push(database.close);

  const credentials = {
    email: 'android.regression@example.test',
    password: `WelytTest${randomBytes(8).toString('hex')}1`,
  };
  const userId = `usr_${randomUUID()}`;
  const verifiedAt = new Date().toISOString();
  const validAccessTokens = new Map();
  const validRefreshTokens = new Set();
  let hostedRequest = null;

  const authVerifier = {
    async verifyToken(token) {
      const identity = validAccessTokens.get(token);
      if (!identity) {
        throw new AuthVerifyError('TOKEN_INVALID', 'Invalid access token', 401);
      }
      return identity;
    },
    async verifyAuthorizationHeader(header) {
      return authVerifier.verifyToken(extractBearerToken(header));
    },
  };

  const app = await buildApp({
    database,
    env: loadApiEnv({ NODE_ENV: 'test' }),
    authVerifier,
    logger: false,
  });
  cleanup.push(() => app.close());

  function mintTokens() {
    const accessToken = `atk_${randomUUID()}`;
    const refreshToken = `rtk_${randomUUID()}`;
    const sessionId = `ses_${randomUUID()}`;
    const nowSec = Math.floor(Date.now() / 1000);
    validAccessTokens.set(accessToken, {
      userId,
      email: credentials.email,
      emailVerified: true,
      name: fixtureName,
      pool: 'one-auth',
      clientId: 'welyt-mobile',
      sessionId,
      claims: {
        iss: 'https://auth.tapanmeena.com',
        sub: userId,
        aud: ['pool:one-auth', 'app:welyt-mobile'],
        pool: 'one-auth',
        azp: 'welyt-mobile',
        sid: sessionId,
        email: credentials.email,
        email_verified: true,
        name: fixtureName,
        iat: nowSec,
        exp: nowSec + 900,
      },
    });
    validRefreshTokens.add(refreshToken);
    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: 900,
    };
  }

  const authkitUser = {
    id: userId,
    poolSlug: 'one-auth',
    email: credentials.email,
    name: fixtureName,
    emailVerified: true,
    emailVerifiedAt: verifiedAt,
    hasPassword: true,
    createdAt: verifiedAt,
    updatedAt: verifiedAt,
  };

  app.post('/v1/auth/login', async (request, reply) => {
    const body = request.body ?? {};
    if (body.email !== credentials.email || body.password !== credentials.password) {
      return reply
        .code(401)
        .send({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } });
    }
    return { user: authkitUser, tokens: mintTokens(), verificationRequired: false };
  });

  app.get('/oauth/authorize', async (request, reply) => {
    const query = request.query ?? {};
    assert.equal(query.client_id, 'welyt-mobile');
    assert.equal(query.code_challenge_method, 'S256');
    assert.match(query.code_challenge, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(query.redirect_uri, 'welyt-dev://auth/callback');
    hostedRequest = { state: query.state, challenge: query.code_challenge };
    return reply.type('text/html').send('<!doctype html><title>Welyt AuthKit fixture</title>');
  });

  app.post('/oauth/token', async (request, reply) => {
    const body = request.body ?? {};
    if (
      !hostedRequest ||
      body.code !== 'fixture-code' ||
      body.grant_type !== 'authorization_code'
    ) {
      return reply.code(400).send({ error: { code: 'INVALID_GRANT', message: 'Invalid code' } });
    }
    assert.equal(body.redirect_uri, 'welyt-dev://auth/callback');
    assert.equal(body.client_id, 'welyt-mobile');
    assert.match(body.code_verifier, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(
      createHash('sha256').update(body.code_verifier).digest('base64url'),
      hostedRequest.challenge,
    );
    const tokens = mintTokens();
    return {
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
      token_type: 'Bearer',
      expires_in: tokens.expiresIn,
      user: authkitUser,
    };
  });

  app.post('/v1/auth/refresh', async (request, reply) => {
    const body = request.body ?? {};
    if (!validRefreshTokens.has(body.refreshToken)) {
      return reply
        .code(401)
        .send({ error: { code: 'REFRESH_TOKEN_INVALID', message: 'Invalid refresh token' } });
    }
    validRefreshTokens.delete(body.refreshToken);
    return { user: authkitUser, tokens: mintTokens() };
  });

  app.get('/v1/auth/me', async () => ({ user: authkitUser }));
  app.post('/v1/auth/logout', async () => ({ message: 'Signed out' }));

  const now = new Date();
  const rateOn = indiaBusinessDate(new Date(now.getTime() - 86_400_000));
  database.db
    .insert(fxRates)
    .values({
      id: randomUUID(),
      baseCurrencyCode: 'USD',
      quoteCurrencyCode: 'INR',
      rateOn,
      rateE8: 8_125_000_000,
      source: FRANKFURTER_SOURCE,
      fetchedAt: now.toISOString(),
      createdAt: now.toISOString(),
    })
    .run();

  const origin = await app.listen({ host: '127.0.0.1', port: 0 });
  return {
    credentials,
    rateOn,
    port: Number(new URL(origin).port),
    getHostedRequest: () => hostedRequest,
  };
}

async function freePort() {
  const probe = createServer();
  probe.listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  await new Promise((resolve, reject) =>
    probe.close((error) => (error ? reject(error) : resolve())),
  );
  return port;
}

async function startMetro(apiPort, cleanup) {
  const port = await freePort();
  const origin = `http://127.0.0.1:${port}`;
  const testId = randomBytes(8).toString('hex');
  // Keep the API on the USB reverse tunnel rather than triggering the Android emulator fallback.
  const apiUrl = `http://[::ffff:127.0.0.1]:${apiPort}`;
  const metro = spawn(
    process.execPath,
    [metroCli, 'start', '--dev-client', '--localhost', '--port', String(port)],
    {
      cwd: mobileDir,
      env: {
        ...process.env,
        CI: '1',
        EXPO_OFFLINE: '1',
        EXPO_NO_DOTENV: '1',
        EXPO_NO_TELEMETRY: '1',
        EXPO_PUBLIC_API_URL: apiUrl,
        EXPO_PUBLIC_AUTHKIT_URL: apiUrl,
        EXPO_PUBLIC_AUTHKIT_CLIENT_ID: 'welyt-mobile',
        EXPO_PUBLIC_WELYT_ANDROID_TEST_ID: testId,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  let logs = '';
  for (const stream of [metro.stdout, metro.stderr]) {
    stream.on('data', (data) => {
      logs = `${logs}${data}`.slice(-3000);
    });
  }
  let stopped = false;
  const finished = new Promise((resolve) => {
    metro.once('error', (error) => {
      stopped = true;
      logs += error.message;
      resolve();
    });
    metro.once('exit', () => {
      stopped = true;
      resolve();
    });
  });
  cleanup.push(async () => {
    if (stopped) return;
    metro.kill('SIGTERM');
    await Promise.race([finished, delay(2500, undefined, { ref: false })]);
    if (!stopped) metro.kill('SIGKILL');
    await finished;
  });

  const deadline = Date.now() + 40_000;
  let ready = false;
  while (!stopped && Date.now() < deadline) {
    try {
      const response = await fetch(`${origin}/status`, { signal: AbortSignal.timeout(1500) });
      ready = response.ok && (await response.text()) === 'packager-status:running';
    } catch (error) {
      if (!(error instanceof TypeError) && error.name !== 'TimeoutError') throw error;
    }
    if (ready) break;
    await delay(400);
  }
  assert.ok(ready && !stopped, `Metro did not start for the device test.\n${logs}`);

  const manifestResponse = await fetch(origin, {
    headers: { 'expo-platform': 'android', accept: 'application/expo+json' },
    signal: AbortSignal.timeout(30_000),
  });
  assert.ok(manifestResponse.ok, `Android manifest returned HTTP ${manifestResponse.status}`);
  const manifest = await manifestResponse.json();
  const launch = new URL(manifest.launchAsset.url);
  assert.equal(
    launch.searchParams.get('dev'),
    'true',
    'Expected a development-only Android bundle.',
  );
  const bundle = new URL(origin);
  bundle.pathname = launch.pathname;
  bundle.search = launch.search;
  bundle.searchParams.set('lazy', 'false');
  bundle.searchParams.delete('transform.bytecode');
  const response = await fetch(bundle, { signal: AbortSignal.timeout(90_000) });
  assert.ok(response.ok, `Android test bundle returned HTTP ${response.status}.\n${logs}`);
  const source = await response.text();
  assert.ok(
    source.includes(testId) && source.includes(apiUrl),
    'Metro bundle is missing the isolated Android test configuration.',
  );
  return { origin, port, logTail: () => logs };
}

async function recordBalance(device, name, currency, balance) {
  await device.tap('Add account');
  await device.enter('Account name', name);
  if (currency !== 'INR') await device.tap(new RegExp(`^${currency}($| )`), { scroll: true });
  await device.tap('Create account', { scroll: true });
  await device.tap(`${name}, ${currency}`, { scroll: true });
  await device.expect('No balance recorded');
  await device.tap('Record balance');
  await device.enter(`Balance (${currency})`, balance);
  await device.tap('Save balance', { scroll: true });
  await device.expect('Balance recorded.');
  await device.tap('Back to Accounts');
}

async function step(t, label, action) {
  let passed = false;
  await t.test(label, async () => {
    await action();
    passed = true;
  });
  return passed;
}

test('Financial modules on a USB Android device', { timeout: 600_000 }, async (t) => {
  const cleanup = [];
  t.after(async () => {
    const errors = [];
    for (const dispose of cleanup.reverse()) {
      try {
        await dispose();
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length) throw new AggregateError(errors, 'Android test cleanup failed');
  });

  process.env.APP_VARIANT = 'development';
  const { exp: expo } = getConfig(mobileDir);
  const device = await connectAndroid(expo.android.package, `exp+${expo.slug.toLowerCase()}`);
  const api = await fixtureApi(cleanup);
  const metro = await startMetro(api.port, cleanup);
  for (const port of [api.port, metro.port]) {
    await device.reverse(port);
    cleanup.push(() => device.removeReverse(port));
  }
  cleanup.push(() => device.leaveApp());
  await device.coldRestart(metro.origin);

  if (
    !(await step(t, 'signs in as a verified user and shows an empty cash summary', async () => {
      await device.expectWithin(55_000, 'Welcome back');
      await device.tap('Continue with One Auth');
      const deadline = Date.now() + 18_000;
      while (!api.getHostedRequest() && Date.now() < deadline) await delay(350);
      assert.ok(api.getHostedRequest(), 'The app did not launch hosted sign-in.');
      const callback = new URL('welyt-dev://auth/callback');
      callback.searchParams.set('code', 'fixture-code');
      callback.searchParams.set('state', api.getHostedRequest().state);
      await device.openUrl(callback.toString());
      await device.expect('No accounts included in INR reporting', 'Accounts', 'Plan', 'More');
    }))
  ) {
    t.diagnostic(`Isolated Metro output:\n${metro.logTail()}`);
    return;
  }

  if (
    !(await step(
      t,
      'keeps navigation on main screens and returns from focused screens',
      async () => {
        await device.tap('More');
        await device.expect(fixtureName);
        await device.tap('Change password', { scroll: true });
        await device.expect('Current password');
        await device.expectHidden('Accounts');
        await device.tap('Back to More');
        await device.expect('Change password', 'Accounts');
        await device.tap('Plan');
        await device.expect('Monthly Plan', 'No plan saved for this month.');
        await device.tap('Create plan');
        await device.expect('Expected net income (INR)');
        await device.expectHidden('More');
        await device.shell('input', 'keyevent', 'KEYCODE_BACK');
        await device.expect('Create plan', 'More');
        await device.tap('Home');
      },
    ))
  )
    return;

  if (
    !(await step(
      t,
      'reports a dated INR total and marks missing FX as an incomplete cash subtotal',
      async () => {
        await device.tap('Accounts');
        await recordBalance(device, 'Rupee cash', 'INR', '100.00');
        await recordBalance(device, 'Dollar travel', 'USD', '2.00');
        await device.tap('Home');
        await device.expect(
          'Cash total',
          'INR 262.50',
          `USD to INR: ${api.rateOn} (Frankfurter, 1 day old)`,
        );

        await device.tap('Accounts');
        await recordBalance(device, 'Euro reserve', 'EUR', '10.00');
        await device.tap('Home');
        await device.expect(
          'Known cash subtotal',
          'INR 262.50',
          'Incomplete: 2 of 3 included accounts could be valued.',
          /No EUR to INR rate available\./,
        );
      },
    ))
  )
    return;

  if (
    !(await step(
      t,
      'preserves a corrected signed balance and restores the session after a cold launch',
      async () => {
        await device.tap('Accounts');
        await device.tap('Dollar travel, USD', { scroll: true });
        await device.expectHidden('More');
        await device.tap(/^Correct balance for /, { scroll: true });
        await device.tap('Add minus sign', { scroll: true });
        await device.tap('Save correction', { scroll: true });
        await device.expect('Superseded', 'USD 2.00', 'USD -2.00');
        await device.shell('input', 'keyevent', 'KEYCODE_BACK');
        await device.tap('Home');
        await device.expect('Known cash subtotal', 'INR -62.50');
        await device.coldRestart(metro.origin);
        await device.expectWithin(55_000, 'More', 'Known cash subtotal', 'INR -62.50');
      },
    ))
  )
    return;

  if (
    !(await step(
      t,
      'records and corrects income, browses fiscal history, and leaves cash unchanged',
      async () => {
        await device.tap('Plan');
        await device.tap('Income History');
        await device.expect('No income receipts in this financial year.');
        await device.tap('Record income');
        await device.enter('Income type', 'Freelance');
        await device.enter('Income source', 'Pixel payer');
        await device.tap(/^USD($| )/, { scroll: true });
        await device.enter('Amount received', '2.00');
        await device.tap('Save receipt', { scroll: true });
        await device.expect('Receipt recorded.', 'Financial year total', 'INR 162.50');
        await device.tap('Previous year');
        await device.expect('No income receipts in this financial year.');
        await device.tap('Home');
        await device.expect('Known cash subtotal', 'INR -62.50');
        await device.tap('Plan');
        await device.expect('Income History', 'No income receipts in this financial year.');
        await device.tap('Next year');
        await device.expect('Financial year total', 'INR 162.50');
        await device.tap('Correct receipt', { scroll: true });
        await device.tap('Notes (optional)', { scroll: true, editor: true });
        await device.enter('Notes (optional)', 'Correction fixture');
        await device.tap('Save correction', { scroll: true });
        await device.expect('Receipt corrected.', 'Financial year total', 'INR 162.50');
        await device.tap('Home');
        await device.expect('Known cash subtotal', 'INR -62.50');
      },
    ))
  )
    return;

  await step(
    t,
    'saves a shortfall, copies a blank month, and keeps actual receipts and cash unchanged',
    async () => {
      await device.tap('Plan');
      await device.tap('Monthly Plan', { scroll: true });
      await device.expect('No plan saved for this month.');
      await device.tap('Create plan');
      await device.enter('Expected net income (INR)', '100000');
      await device.tap('Add allocation', { scroll: true });
      await device.enter('Allocation 1 name', 'Fixed costs');
      await device.enter('Allocation 1 amount (INR)', '110000');
      await device.tap('Save plan', { scroll: true });
      await device.expect('Plan saved.', /Shortfall: INR 10,000\.00/);
      await device.expectHidden('Plan saved.', 8_000);
      await device.expect(/Shortfall: INR 10,000\.00/);
      await device.tap('Next month');
      await device.expect('No plan saved for this month.');
      await device.tap('Create plan');
      await device.tap('Copy Previous Month');
      await device.expect(/Draft copied from \d{4}-\d{2}\. Nothing is saved yet\./);
      await device.tap('Save plan', { scroll: true });
      await device.expect('Plan saved.', 'Copied from the previous month');
      await device.tap('Enable auto-copy', { scroll: true });
      await device.expect('Disable auto-copy');
      await device.tap('Income History', { scroll: 'up' });
      await device.expect('Financial year total', 'INR 162.50');
      await device.tap('Home');
      await device.expect('Known cash subtotal', 'INR -62.50');
      await device.tap('More');
      await device.tap('Sign out', { scroll: true });
      await device.expect('Welcome back');
    },
  );
});
