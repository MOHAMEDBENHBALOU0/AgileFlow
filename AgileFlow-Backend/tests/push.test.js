const test = require('node:test');
const assert = require('node:assert/strict');
const { createExpoPushDelivery } = require('../src/services/expoPushService');
const { createNotificationService } = require('../src/services/notificationService');

const token = (name) => `ExponentPushToken[${name}]`;
const notification = { id: 12, recipientUserId: 2, type: 'task_assigned', title: 'Task assigned', message: 'You were assigned “Login”.', relatedType: 'task', relatedId: 9, workspaceId: 3, projectId: 4, taskId: 9, conversationId: null };
const accepted = (messages) => ({ data: messages.map((_, index) => ({ status: 'ok', id: `r${index}` })) });

// answers: one entry per request, either an Error or a function of the request body giving [status, body].
function fixture({ tokens = [token('a')], answers = [], accessToken = '' } = {}) {
  const requests = []; const dropped = []; const warnings = []; const waits = [];
  const clock = { time: 0 };
  const deliver = createExpoPushDelivery({
    repository: { listActivePushTokens: async () => tokens, deactivatePushToken: async (...values) => { dropped.push(values); } },
    config: { apiUrl: 'https://expo.test', accessToken },
    logger: { warn: (text) => warnings.push(text) },
    now: () => clock.time,
    wait: async (ms) => { waits.push(ms); },
    fetchImpl: async (url, { headers, body }) => {
      const payload = JSON.parse(body);
      requests.push({ path: url.replace('https://expo.test', ''), headers, payload });
      const answer = answers.shift() || ((messages) => [200, accepted(messages)]);
      if (answer instanceof Error) throw answer;
      const [status, json] = answer(payload);
      return { status, json: async () => json };
    }
  });
  return { deliver, requests, dropped, warnings, waits, clock };
}

test('a push carries everything needed to open the right screen', async () => {
  const { deliver, requests } = fixture({ tokens: [token('a'), token('b')] });
  await deliver(notification);
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].payload.map((message) => message.to), [token('a'), token('b')]);
  const [message] = requests[0].payload;
  assert.deepEqual([message.title, message.body, message.channelId, message.tag, message.collapseId], ['Task assigned', 'You were assigned “Login”.', 'default', 'notification-12', 'notification-12']);
  assert.deepEqual(message.data, { notificationId: 12, recipientUserId: 2, type: 'task_assigned', relatedType: 'task', relatedId: 9, workspaceId: 3, projectId: 4, taskId: 9, conversationId: null });
  assert.equal(requests[0].headers.Authorization, undefined);
});

test('nothing is sent without a registered phone, and more than 100 phones are split', async () => {
  const none = fixture({ tokens: [] });
  await none.deliver(notification);
  assert.equal(none.requests.length, 0);
  const many = fixture({ tokens: Array.from({ length: 101 }, (_, index) => token(index)), accessToken: 'secret' });
  await many.deliver({ ...notification, type: 'chat_message_received' });
  assert.deepEqual(many.requests.map((request) => request.payload.length), [100, 1]);
  assert.equal(many.requests[0].payload[0].channelId, 'messages');
  assert.equal(many.requests[0].headers.Authorization, 'Bearer secret');
});

test('temporary failures are retried, refused requests are not, and neither breaks the caller', async () => {
  const recovers = fixture({ answers: [new Error('offline'), () => [503, null]] });
  await recovers.deliver(notification);
  assert.equal(recovers.requests.length, 3);
  assert.equal(recovers.warnings.length, 0);
  assert.ok(recovers.waits[0] >= 1000 && recovers.waits[1] >= 2000, 'waits longer each time');

  const down = fixture({ answers: [() => [429, null], () => [429, null], () => [429, null]] });
  await down.deliver(notification);
  assert.equal(down.requests.length, 3);
  assert.match(down.warnings[0], /12 was not sent.*429/);

  const refused = fixture({ answers: [() => [401, { errors: [{ code: 'UNAUTHORIZED', message: `No access to ${token('a')}` }] }]] });
  await refused.deliver(notification);
  assert.equal(refused.requests.length, 1);
  assert.match(refused.warnings[0], /UNAUTHORIZED/);
  assert.doesNotMatch(refused.warnings[0], /PushToken/, 'tokens stay out of the log');
});

test('phones registered under two Expo projects are sent to separately', async () => {
  const { deliver, requests, warnings } = fixture({ tokens: [token('old'), token('new')], answers: [() => [400, { errors: [{ code: 'PUSH_TOO_MANY_EXPERIENCE_IDS' }] }]] });
  await deliver(notification);
  assert.deepEqual(requests.map((request) => request.payload.length), [2, 1, 1]);
  assert.equal(warnings.length, 0);
});

test('a phone that Expo no longer knows is dropped, at once or when the receipt arrives', async () => {
  const gone = { status: 'error', message: `"${token('a')}" is not registered`, details: { error: 'DeviceNotRegistered' } };
  const { deliver, requests, dropped, warnings, clock } = fixture({
    tokens: [token('a'), token('b'), token('c')],
    answers: [
      () => [200, { data: [gone, { status: 'ok', id: 'rb' }, { status: 'ok', id: 'rc' }] }],
      () => [200, { data: { rb: gone } }],
      () => [200, { data: { rc: { status: 'error', message: `Bad key for ${token('c')}`, details: { error: 'InvalidCredentials' } } } }]
    ]
  });
  await deliver(notification);
  assert.deepEqual(dropped, [[2, token('a'), 0]]);
  await deliver.checkReceipts();
  assert.equal(requests.length, 1, 'receipts are not ready yet');
  clock.time = 15 * 60 * 1000;
  await deliver.checkReceipts();
  assert.deepEqual([requests[1].path, requests[1].payload], ['/getReceipts', { ids: ['rb', 'rc'] }]);
  assert.deepEqual(dropped[1], [2, token('b'), 900], 'only a registration older than the message ends');
  await deliver.checkReceipts();
  assert.deepEqual(requests[2].payload, { ids: ['rc'] }, 'a missing receipt is asked for again');
  assert.equal(dropped.length, 2, 'wrong credentials are not the fault of the phone');
  assert.match(warnings[0], /InvalidCredentials/);
  assert.doesNotMatch(warnings[0], /PushToken/);
  await deliver.checkReceipts();
  assert.equal(requests.length, 3);
});

function serviceWith(push, preferences = {}) {
  const keys = new Set();
  const registered = [];
  const service = createNotificationService({
    push,
    repository: {
      findPreferences: async () => ({ task_assignments: 1, comments: 1, join_requests: 1, task_status_changes: 1, chat_messages: 1, ...preferences }),
      createNotification: async (input) => {
        if (keys.has(input.dedupeKey)) return null;
        keys.add(input.dedupeKey);
        return { id: keys.size, recipient_user_id: input.recipientUserId, notification_type: input.type, title: input.title, message: input.message, conversation_id: input.conversationId };
      },
      registerPushToken: async (input) => { registered.push(input); }
    }
  });
  return { service, registered };
}
const settle = () => new Promise((resolve) => { setImmediate(resolve); });
const chat = { recipientUserId: 5, type: 'chat_message_received', title: 'New chat message', message: 'Sam sent a message.', conversationId: 8, dedupeKey: 'chat:1:5' };

test('each event is pushed once, never when it is switched off or already on screen', async () => {
  const pushed = [];
  const { service } = serviceWith((item) => { pushed.push(item.id); });
  await service.createNotification(chat);
  await service.createNotification(chat);
  await settle();
  assert.deepEqual(pushed, [1], 'the same event twice');
  service.setUserConversation(5, 8, true, 'socket');
  assert.ok(await service.createNotification({ ...chat, dedupeKey: 'chat:2:5' }), 'still listed in the app');
  await settle();
  assert.equal(pushed.length, 1);
  service.setUserConversation(5, 8, false, 'socket');
  await service.createNotification({ ...chat, dedupeKey: 'chat:3:5' });
  await settle();
  assert.equal(pushed.length, 2);

  const muted = serviceWith(() => assert.fail('pushed'), { chat_messages: 0 });
  assert.equal(await muted.service.createNotification(chat), null);
  await settle();
});

test('a slow or broken push never delays or fails the event', async () => {
  const slow = serviceWith(() => new Promise(() => {}));
  assert.equal((await slow.service.createNotification(chat)).id, 1);
  const broken = serviceWith(() => { throw new Error('Expo is down'); });
  assert.equal((await broken.service.createNotification(chat)).id, 1);
  await settle();
});

test('only Expo push tokens are accepted', async () => {
  const { service, registered } = serviceWith(() => {});
  for (const value of ['', 'abc', 'ExponentPushToken[]', `${token('a')} `, 'x'.repeat(200), null, 42]) await assert.rejects(service.registerPushToken(5, value, 'ios'), { code: 'INVALID_PUSH_TOKEN' });
  for (const value of [token('a'), 'ExpoPushToken[b]']) await service.registerPushToken(5, value, 'ios');
  assert.deepEqual(registered.map((item) => item.token), [token('a'), 'ExpoPushToken[b]']);
});
