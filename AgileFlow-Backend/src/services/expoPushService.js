function createExpoPushDelivery({ repository }) {
  return async function deliver(notification) {
    if (typeof fetch !== 'function' || !repository.listActivePushTokens) return;
    const tokens = await repository.listActivePushTokens(notification.recipientUserId);
    if (!tokens.length) return;
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(tokens.map((to) => ({ to, title: notification.title, body: notification.message, data: { notificationId: notification.id, type: notification.type, relatedType: notification.relatedType, relatedId: notification.relatedId }, sound: 'default' })))
    });
    if (!response.ok) return;
    const result = await response.json().catch(() => null);
    for (let index = 0; index < (result?.data || []).length; index += 1) {
      if (result.data[index]?.details?.error === 'DeviceNotRegistered') await repository.deactivatePushToken(notification.recipientUserId, tokens[index]);
    }
  };
}

module.exports = { createExpoPushDelivery };
