const { env } = require('../config/env');

const MESSAGES_PER_REQUEST = 100;
const RECEIPTS_PER_REQUEST = 1000;
const ATTEMPTS = 3;
const REQUEST_TIMEOUT = 10000;
// Expo advises asking for the receipts 15 minutes after sending. It keeps them for a day.
const RECEIPT_DELAY = 15 * 60 * 1000;
const RECEIPT_LIFETIME = 60 * 60 * 1000;

const chunk = (items, size) => Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));
// Expo quotes the token in its error texts, and whoever holds a token can send to that phone.
const withoutTokens = (text) => String(text || '').replace(/Expo(nent)?PushToken\[[^\]]*\]/g, 'this phone');

function createMessage(to, notification) {
  const key = `notification-${notification.id}`;
  return {
    to,
    title: notification.title,
    body: notification.message,
    sound: 'default',
    priority: 'high',
    channelId: notification.type === 'chat_message_received' ? 'messages' : 'default',
    // A retry can reach a phone twice. The same key makes the second copy replace the first.
    tag: key,
    collapseId: key,
    data: {
      notificationId: notification.id, recipientUserId: notification.recipientUserId, type: notification.type,
      relatedType: notification.relatedType, relatedId: notification.relatedId, workspaceId: notification.workspaceId,
      projectId: notification.projectId, taskId: notification.taskId, conversationId: notification.conversationId
    }
  };
}

function createExpoPushDelivery({
  repository, config = env.push, fetchImpl = fetch, logger = console, now = Date.now, receiptDelay = RECEIPT_DELAY,
  wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); })
}) {
  const awaitingReceipt = new Map(); // receipt ID -> { userId, token, sentAt }
  let receiptTimer = null;

  async function post(path, payload) {
    for (let attempt = 1; ; attempt += 1) {
      let failure;
      try {
        const response = await fetchImpl(`${config.apiUrl}${path}`, {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(config.accessToken ? { Authorization: `Bearer ${config.accessToken}` } : {}) },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT)
        });
        if (response.status !== 429 && response.status < 500) return { status: response.status, body: await response.json().catch(() => null) };
        failure = `status ${response.status}`;
      } catch (error) { failure = error.cause?.code || error.name; }
      if (attempt === ATTEMPTS) throw new Error(`Expo did not answer (${failure})`);
      await wait(1000 * 2 ** (attempt - 1) * (1 + Math.random()));
    }
  }

  async function handleError({ userId, token, sentAt }, { message, details }) {
    if (details?.error === 'DeviceNotRegistered') {
      // The phone may have registered again since this message was sent, so only an older registration ends.
      await repository.deactivatePushToken(userId, token, Math.floor((now() - sentAt) / 1000));
      return;
    }
    logger.warn(`[push] Not delivered: ${details?.error || 'unknown error'}. ${withoutTokens(message)}`);
  }

  async function checkReceipts() {
    const due = [...awaitingReceipt].filter(([, item]) => now() - item.sentAt >= receiptDelay);
    for (const batch of chunk(due, RECEIPTS_PER_REQUEST)) {
      try {
        const { body } = await post('/getReceipts', { ids: batch.map(([id]) => id) });
        for (const [id, item] of batch) {
          const receipt = body?.data?.[id];
          if (receipt || now() - item.sentAt > RECEIPT_LIFETIME) awaitingReceipt.delete(id);
          if (receipt?.status === 'error') await handleError(item, receipt);
        }
      } catch (error) {
        batch.forEach(([id, item]) => { if (now() - item.sentAt > RECEIPT_LIFETIME) awaitingReceipt.delete(id); });
        logger.warn(`[push] Receipts could not be read. ${withoutTokens(error.message)}`);
      }
    }
  }

  function scheduleReceipts() {
    if (receiptTimer || !awaitingReceipt.size) return;
    receiptTimer = setTimeout(async () => { await checkReceipts(); receiptTimer = null; scheduleReceipts(); }, receiptDelay);
    receiptTimer.unref();
  }

  async function send(userId, messages) {
    const sentAt = now();
    const { status, body } = await post('/send', messages);
    const refusal = body?.errors?.[0];
    // Happens when the app was rebuilt under another Expo project: one request cannot mix their tokens.
    if (refusal?.code === 'PUSH_TOO_MANY_EXPERIENCE_IDS' && messages.length > 1) {
      for (const message of messages) await send(userId, [message]);
      return;
    }
    if (!Array.isArray(body?.data)) throw new Error(`Expo refused the request (${refusal?.code || `status ${status}`}). ${refusal?.message || ''}`);
    for (const [index, ticket] of body.data.entries()) {
      const item = { userId, token: messages[index]?.to, sentAt };
      if (ticket.status === 'error') await handleError(item, ticket);
      else if (ticket.id) awaitingReceipt.set(ticket.id, item);
    }
    scheduleReceipts();
  }

  async function deliver(notification) {
    try {
      const tokens = await repository.listActivePushTokens(notification.recipientUserId);
      for (const batch of chunk(tokens, MESSAGES_PER_REQUEST)) await send(notification.recipientUserId, batch.map((token) => createMessage(token, notification)));
    } catch (error) {
      logger.warn(`[push] Notification ${notification.id} was not sent. ${withoutTokens(error.message)}`);
    }
  }

  return Object.assign(deliver, { checkReceipts });
}

module.exports = { createExpoPushDelivery };
