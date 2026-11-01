import test from 'node:test';
import assert from 'node:assert/strict';
import { getAppReleasePolicy } from './appReleaseService.js';
import utils from '../shared/appUpdatePolicy.cjs';
import checkerUtils from '../../src/utils/updateChecker.js';
const { buildCode, getUpdateDecision, shouldPrompt, safeStoreUrl, playStoreUrl } = utils;
const { createUpdateChecker, readUpdatePolicy, openUpdateStore } = checkerUtils;
const packageName = 'com.sergicruga.eventoapp';
const env = { ANDROID_RELEASE_PUBLISHED: 'true', ANDROID_LATEST_VERSION_CODE: '225' };
const release = getAppReleasePolicy(env);

test('native code, not the frozen JSON value, determines whether the binary is outdated', () => {
  assert.equal(getUpdateDecision('225', packageName, release), null);
  assert.equal(getUpdateDecision('226', packageName, release), null);
  assert.equal(getUpdateDecision('224', packageName, release).latestVersionCode, 225);
});
test('human-readable versions, missing values, decimals and booleans are not build codes', () => {
  for (const value of [null, undefined, '1.0.8', '2e2', 0, -1, true, '', 2.2, Number.MAX_SAFE_INTEGER + 1]) assert.equal(buildCode(value), 0);
  assert.equal(buildCode(' 225 '), 225);
});
test('a built or unconfigured release is not announced before it is explicitly published', () => {
  for (const settings of [{}, { ANDROID_LATEST_VERSION_CODE: '225' }, { ...env, ANDROID_RELEASE_PUBLISHED: 'false' }, { ...env, ANDROID_LATEST_VERSION_CODE: 'invalid' }]) {
    const policy = getAppReleasePolicy(settings);
    assert.equal(policy.available, false);
    assert.equal(policy.latestVersionCode, 0); // Also safe for older clients.
    assert.equal(getUpdateDecision('224', packageName, policy), null);
  }
});
test('Android policy is not applied to another package or platform', () => {
  assert.equal(getAppReleasePolicy(env, 'ios').available, false);
  assert.equal(getUpdateDecision('224', 'host.exp.exponent', release), null);
  assert.equal(getUpdateDecision('224', packageName, { ...release, platform: 'ios' }), null);
});
test('malformed availability flags cannot announce an unpublished update', () => {
  for (const available of [false, 'false', 'true', null, 1]) {
    assert.equal(getUpdateDecision('224', packageName, { ...release, available }), null);
  }
});
test('minimum version requires an older binary, and invalid minimum does not lock users out', () => {
  const required = getAppReleasePolicy({ ...env, ANDROID_MIN_VERSION_CODE: '224' });
  assert.equal(getUpdateDecision('223', packageName, required).required, true);
  assert.equal(getUpdateDecision('224', packageName, required).required, false);
  assert.equal(getUpdateDecision('225', packageName, required), null);
  const invalid = getAppReleasePolicy({ ...env, ANDROID_MIN_VERSION_CODE: '999' });
  assert.equal(invalid.minVersionCode, 0);
  assert.equal(getUpdateDecision('224', packageName, invalid).required, false);
});
test('withdrawn release disables notices and removes an obsolete required decision', () => {
  assert.equal(getUpdateDecision('223', packageName, getAppReleasePolicy({ ...env, ANDROID_RELEASE_PUBLISHED: 'false' })), null);
});
test('store links cannot redirect the user to a different domain or package', () => {
  for (const value of ['https://evil.example', 'market://other', 'https://play.google.com/store/apps/details?id=other.app', 'https://user@play.google.com/store/apps/details?id=' + packageName]) {
    assert.equal(safeStoreUrl(value, packageName), playStoreUrl(packageName));
  }
  assert.equal(getUpdateDecision('224', packageName, release).storeUrl, playStoreUrl(packageName));
});
test('optional notice is suppressed for a day, but a different installed or available build is new', () => {
  const previous = { installedCode: 224, latestCode: 225, at: 1000 };
  assert.equal(shouldPrompt(previous, 224, 225, 2000), false);
  assert.equal(shouldPrompt(previous, 224, 225, 86401000), true);
  assert.equal(shouldPrompt(previous, 224, 226, 2000), true);
  assert.equal(shouldPrompt(previous, 223, 225, 2000), true);
  assert.equal(shouldPrompt(previous, 224, 225, 0), true);
});
test('startup network failure can retry after the cooldown instead of permanently marking checked', async () => {
  let time = 0, attempts = 0, decisions = 0, errors = 0;
  const checker = createUpdateChecker({ now: () => time, readPolicy: async () => { if (++attempts === 1) throw new Error('offline'); return release; },
    onPolicy: () => decisions++, onError: () => errors++ });
  await checker.check();
  time = 1000;
  await checker.check();
  assert.equal(attempts, 1);
  time = 30000;
  await checker.check();
  assert.equal(attempts, 2);
  assert.equal(decisions, 1);
  assert.equal(errors, 1);
  checker.dispose();
});
test('successful foreground checks are throttled and manual refresh can bypass the interval', async () => {
  let time = 0, reads = 0;
  const checker = createUpdateChecker({ now: () => time, readPolicy: async () => { reads++; return release; }, onPolicy: () => {} });
  await checker.check();
  time = 1000; await checker.check();
  assert.equal(reads, 1);
  await checker.check({ force: true });
  assert.equal(reads, 2);
  time += 300000; await checker.check();
  assert.equal(reads, 3);
  checker.dispose();
});
test('concurrent checks share no duplicate request and disposal suppresses stale callbacks', async () => {
  let resolve, reads = 0, callbacks = 0;
  const checker = createUpdateChecker({ readPolicy: () => { reads++; return new Promise((done) => { resolve = done; }); }, onPolicy: () => callbacks++ });
  const pending = checker.check();
  await checker.check();
  assert.equal(reads, 1);
  checker.dispose(); resolve(release); await pending;
  assert.equal(callbacks, 0);
});
test('HTTP lookup includes the actual native code, disables cache and surfaces server errors', async () => {
  const policy = await readUpdatePolicy('https://example.com/', 225, null, async (url, options) => {
    assert.equal(new URL(url).searchParams.get('installedVersionCode'), '225');
    assert.equal(options.headers['Cache-Control'], 'no-cache');
    return { ok: true, json: async () => release };
  });
  assert.equal(policy.latestVersionCode, 225);
  await assert.rejects(readUpdatePolicy('https://example.com', 225, null, async () => ({ ok: false })));
});
test('opening the Android store falls back to HTTPS, and total failure is handled by the caller', async () => {
  const calls = [];
  await openUpdateStore(packageName, playStoreUrl(packageName), { openURL: async (url) => { calls.push(url); if (url.startsWith('market:')) throw new Error('no market handler'); } });
  assert.equal(calls[0], `market://details?id=${packageName}`);
  assert.equal(calls[1], playStoreUrl(packageName));
  await assert.rejects(openUpdateStore(packageName, null, { openURL: async () => { throw new Error('offline'); } }));
});
