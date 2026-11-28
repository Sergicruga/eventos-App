import test from 'node:test';
import assert from 'node:assert/strict';
import { createExpoPushService } from './expoPushService.js';
const logger = { log() {}, warn() {} };
const to = 'ExponentPushToken[test-only]';
const response = (data, ok = true) => ({ ok, status: ok ? 200 : 503, json: async () => data });

test('HTTP 200 with an error ticket is NOT a successful push', async () => {
  const cleared = [];
  const push = createExpoPushService({ logger, onUnregistered: async (token) => cleared.push(token),
    fetchImpl: async () => response({ data: { status: 'error', details: { error: 'DeviceNotRegistered' } } }) });
  assert.deepEqual(await push.send({ to, title: 'Test' }), { accepted: false, error: 'DeviceNotRegistered' });
  assert.deepEqual(cleared, [to]);
});
test('accepted tickets use the Android channel and priority, then inspect FCM receipt errors', async () => {
  let clock = 0, calls = 0;
  const warnings = [];
  const push = createExpoPushService({ now: () => clock, logger: { log() {}, warn: (...args) => warnings.push(args) },
    fetchImpl: async (url, opts) => {
      calls++;
      const body = JSON.parse(opts.body);
      if (url.endsWith('/send')) {
        assert.equal(body.channelId, 'default'); assert.equal(body.priority, 'high');
        return response({ data: { status: 'ok', id: 'receipt-id' } });
      }
      assert.deepEqual(body.ids, ['receipt-id']);
      return response({ data: { 'receipt-id': { status: 'error', details: { error: 'InvalidCredentials' } } } });
    } });
  assert.deepEqual(await push.send({ to }), { accepted: true, ticketId: 'receipt-id' });
  await push.checkReceipts(); assert.equal(calls, 1);
  clock = 15 * 60 * 1000;
  await push.checkReceipts(); assert.equal(calls, 2);
  assert.equal(warnings[0][1].error, 'InvalidCredentials');
  await push.checkReceipts(); assert.equal(calls, 2);
});
test('expired-device receipts clear tokens but transient errors do not', async () => {
  let clock = 0, fail = true;
  const cleared = [];
  const push = createExpoPushService({ now: () => clock, logger,
    onUnregistered: async (token) => cleared.push(token),
    fetchImpl: async (url) => url.endsWith('/send')
      ? response({ data: { status: 'ok', id: 'id' } })
      : fail ? response({}, false) : response({ data: { id: { status: 'error', details: { error: 'DeviceNotRegistered' } } } }) });
  await push.send({ to }); clock = 16 * 60 * 1000;
  await push.checkReceipts(); assert.deepEqual(cleared, []);
  fail = false; await push.checkReceipts(); assert.deepEqual(cleared, [to]);
});
test('invalid tokens, malformed responses and network failures do not report success', async () => {
  let calls = 0;
  const push = createExpoPushService({ logger, fetchImpl: async () => { calls++; throw new Error('offline'); } });
  assert.equal((await push.send({ to: 'bad' })).accepted, false); assert.equal(calls, 0);
  assert.equal((await push.send({ to })).accepted, false);
  const malformed = createExpoPushService({ logger, fetchImpl: async () => response({ data: {} }) });
  assert.equal((await malformed.send({ to })).accepted, false);
});
