import { normalizeNotification } from '../src/services/notificationService';

test('normalizes complete and malformed notifications safely', () => {
  expect(normalizeNotification({ id: '7', recipientUserId: '4', title: null, message: null, read_at: '2026-01-01T00:00:00Z', relatedId: '12' })).toMatchObject({
    id: 7, recipientUserId: 4, title: 'Notification', message: '', readAt: '2026-01-01T00:00:00Z', relatedId: 12,
  });
  expect(normalizeNotification(null)).toMatchObject({ id: 0, recipientUserId: 0, title: 'Notification' });
});
