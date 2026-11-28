const test = require('node:test');
const assert = require('node:assert/strict');
const { createFriendRequestsStore, friendRequestsBadge } = require('../src/utils/friendRequestsStore.cjs');
const { startPushRegistration } = require('../src/utils/pushRegistration.cjs');
const fs = require('node:fs');
const path = require('node:path');
const { transformSync } = require('@babel/core');
const ok = (data) => ({ ok: true, json: async () => data });

test('badge is hidden at zero and caps large counts', () => {
  assert.equal(friendRequestsBadge(0), undefined);
  assert.equal(friendRequestsBadge(3), 3);
  assert.equal(friendRequestsBadge(123), '99+');
});
test('shared requests work without visiting Amigos, dedupe IDs and ignore another receiver', async () => {
  const snapshots = [];
  let data = [{ id: 1, receiver_id: 9 }, { id: '1', receiver_id: '9' }, { id: 2, receiver_id: 7 }];
  const store = createFriendRequestsStore({ userId: 9, token: 'test', baseUrl: 'https://example.invalid',
    fetchImpl: async (url) => { assert.ok(url.endsWith('/users/9/friend-requests')); return ok(data); },
    onChange: (s) => snapshots.push(s) });
  await store.refresh(); assert.equal(snapshots.at(-1).requests.length, 1);
  data = []; await store.refresh(); assert.equal(friendRequestsBadge(snapshots.at(-1).requests.length), undefined);
  store.stop();
});
test('failed refresh keeps the last count, including malformed responses and HTTP errors', async () => {
  let mode = 'ok', state;
  const store = createFriendRequestsStore({ userId: 9, onChange: (s) => { state = s; },
    fetchImpl: async () => mode === 'ok' ? ok([{ id: 1 }]) : mode === 'malformed' ? ok({ error: 'bad' }) : { ok: false } });
  await store.refresh();
  for (mode of ['malformed', 'HTTP']) {
    await store.refresh(); assert.equal(state.requests.length, 1); assert.ok(state.error); assert.equal(state.loading, false);
  }
  store.stop();
});
test('overlapping refreshes share one request; logout discards late responses', async () => {
  let release, calls = 0, changes = 0;
  const store = createFriendRequestsStore({ userId: 9, onChange: () => changes++,
    fetchImpl: () => { calls++; return new Promise((r) => { release = r; }); } });
  const a = store.refresh(), b = store.refresh();
  assert.equal(a, b); await Promise.resolve(); assert.equal(calls, 1);
  store.stop(); const before = changes;
  release(ok([{ id: 1 }])); await a; assert.equal(changes, before);
});
test('registration retries a failed token save, coalesces attempts and stops on logout', async () => {
  const timers = [], errors = [];
  let attempts = 0, cleared = 0;
  const life = startPushRegistration({ register: async () => { if (++attempts < 3) throw new Error('offline'); return 'token'; },
    onError: (e) => errors.push(e.message), setTimer: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimer: () => { cleared++; } });
  const a = life.refresh(), b = life.refresh(); assert.equal(a, b); await a;
  assert.equal(timers[0].ms, 5000); await timers[0].fn();
  assert.equal(timers[1].ms, 15000); await timers[1].fn();
  assert.equal(attempts, 3); assert.equal(errors.length, 2);
  life.stop(); await life.refresh(); assert.equal(attempts, 3); assert.ok(cleared > 0);
});
test('a failure after unmount never schedules a retry', async () => {
  let reject, timers = 0;
  const life = startPushRegistration({ register: () => new Promise((_, r) => { reject = r; }), setTimer: () => timers++ });
  const pending = life.refresh(); await Promise.resolve(); life.stop(); reject(new Error('offline'));
  await pending; assert.equal(timers, 0);
});

function loadModule(file, requireImpl, globals = {}) {
  const code = transformSync(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'],
  }).code;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', ...Object.keys(globals), code)(
    requireImpl, module, module.exports, ...Object.values(globals));
  return module.exports;
}

test('actual Amigos tab exposes a badge without mounting FriendsScreen', () => {
  const React = require('react');
  let requests = [{ id: 1 }, { id: 2 }];
  const mod = loadModule('src/navigation/TabNavigator.js', (name) => {
    if (name === 'react') return { ...React, useContext: () => ({ requests }) };
    if (name.includes('bottom-tabs')) return { createBottomTabNavigator: () => ({ Navigator: 'Navigator', Screen: 'Screen' }) };
    if (name.endsWith('friendRequestsStore.cjs')) return { friendRequestsBadge };
    if (name.includes('FriendRequestsContext')) return { FriendRequestsContext: {} };
    return { __esModule: true, default: 'NativeComponent' };
  });
  const amigos = () => mod.default().props.children.find((e) => e.props.name === 'Amigos');
  assert.equal(amigos().props.options.tabBarBadge, 2);
  requests = []; assert.equal(amigos().props.options.tabBarBadge, undefined);
});

function notificationsUnit({ permission = true, fetchImpl = async () => ok({}), currentUser = 9 } = {}) {
  const calls = [];
  const sdk = {
    AndroidImportance: { HIGH: 4 }, setNotificationChannelAsync: async () => {},
    getPermissionsAsync: async () => ({ status: permission ? 'granted' : 'denied', canAskAgain: false }),
    getExpoPushTokenAsync: async () => { calls.push('expo'); return { data: 'ExpoPushToken[test]' }; },
  };
  const mod = loadModule('src/utils/notifications.js', (name) => {
    if (name === 'expo-notifications') return sdk;
    if (name === 'react-native') return { Platform: { OS: 'android' } };
    if (name.includes('async-storage')) return { getItem: async (key) => key === 'auth:user' ? JSON.stringify({ id: currentUser }) : 'auth-test' };
    if (name.endsWith('/config')) return { API_URL: 'https://example.invalid' };
    throw Error(name);
  }, { fetch: fetchImpl, console: { log() {}, warn() {} } });
  return { mod, calls };
}
test('permission alone is not registration: save failures throw for retries', async () => {
  const { mod } = notificationsUnit({ fetchImpl: async () => ({ ok: false, status: 503 }) });
  await assert.rejects(mod.registerPushTokenForUser(9), /503/);
});
test('registration skips revoked permissions and discards another account or unmounted session', async () => {
  const denied = notificationsUnit({ permission: false });
  assert.equal(await denied.mod.registerPushTokenForUser(9), null); assert.equal(denied.calls.length, 0);
  const other = notificationsUnit({ currentUser: 7, fetchImpl: async () => { throw Error('must not save'); } });
  assert.equal(await other.mod.registerPushTokenForUser(9), null);
  assert.equal(await other.mod.registerPushTokenForUser(9, { isActive: () => false }), null);
});
test('registration uploads the Expo token with the authenticated session', async () => {
  const { mod } = notificationsUnit({ fetchImpl: async (url, opts) => {
    assert.ok(url.endsWith('/users/9/push-token'));
    assert.equal(opts.headers.Authorization, 'Bearer auth-test');
    assert.equal(JSON.parse(opts.body).expoPushToken, 'ExpoPushToken[test]');
    return ok({ success: true });
  } });
  assert.equal(await mod.registerPushTokenForUser(9), 'ExpoPushToken[test]');
});
test('Firebase config checks the Android package without accepting service-account keys', () => {
  const config = { android: { package: 'com.sergicruga.eventoapp' } };
  let exists = false, data = {};
  const module = { exports: {} };
  new Function('require', 'module', '__dirname', fs.readFileSync(path.join(__dirname, '../app.config.js'), 'utf8'))((name) =>
    name === 'node:fs' ? { existsSync: () => exists, readFileSync: () => JSON.stringify(data) } : require(name), module, __dirname);
  assert.equal(module.exports({ config }), config);
  exists = true; data = { private_key: 'test-not-a-key' };
  assert.throws(() => module.exports({ config }), /no contiene/);
  data = { client: [{ client_info: { android_client_info: { package_name: config.android.package } } }] };
  assert.equal(module.exports({ config }).android.googleServicesFile, './google-services.json');
});
