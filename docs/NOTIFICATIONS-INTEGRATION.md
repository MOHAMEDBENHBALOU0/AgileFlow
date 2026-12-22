# AgileFlow Notifications Integration (C6.2)

## Persistence

Migration `database/migrations/006_notifications.sql` adds `notifications`, `notification_preferences`, and `notification_push_tokens`. The migration is additive and uses `CREATE TABLE IF NOT EXISTS`; the canonical schema in `database/agileflow.sql` contains the same tables.

Notifications are persisted before real-time or push delivery. `dedupe_key` is unique, so repeated processing of the same event does not create duplicate records. Notification rows are isolated by `recipient_user_id`.

## Notification types

The supported types are:

- `task_assigned`
- `comment_added`
- `join_request_accepted`
- `join_request_rejected`
- `task_status_changed`
- `chat_message_received`

Optional categories are controlled by the user's preferences. The backend remains authoritative; disabled categories are not persisted or delivered. No security-critical notification category is currently made optional by this phase.

## REST API

All endpoints require the existing JWT Bearer authentication:

- `GET /api/notifications?limit=30&before=<id>&unread=true&type=<type>`
- `GET /api/notifications/unread-count`
- `PATCH /api/notifications/:notificationId/read`
- `PATCH /api/notifications/read-all`
- `GET /api/notifications/preferences`
- `PATCH /api/notifications/preferences` with any of `taskAssignments`, `comments`, `joinRequests`, `taskStatusChanges`, and `chatMessages` as booleans
- `POST /api/notifications/push-tokens` with `{ token, platform }`
- `DELETE /api/notifications/push-tokens` with `{ token }`

List responses use `{ notifications, pagination: { limit, hasMore, nextBefore } }`. Notification fields are returned in frontend camelCase (`recipientUserId`, `relatedType`, `taskId`, `createdAt`, etc.).

## Socket.IO

The authenticated notification client joins `notification:user:<userId>`. The server emits `notification:new` only to that user's room. The payload is the same normalized notification object returned by REST. Delivery is best effort; persisted notifications are refreshed after reconnecting.

Chat activity is tracked by the existing chat socket. Push delivery is suppressed while the recipient has an active socket viewing the related conversation, while in-app delivery remains enabled.

## Push setup

The frontend uses `expo-notifications` to request permissions, create the Android `default` channel, obtain an Expo push token, and register it through the API. The backend sends best-effort requests to Expo's push service and deactivates tokens reported as `DeviceNotRegistered`.

For development, configure an Expo project/build with valid Expo notification credentials and run on a physical Android device or a compatible development build. A simulator/emulator and this repository's bundle export do not verify real push delivery. No token or credential is stored in source code.

## Frontend screens

`NotificationContext` owns list state, unread count, preferences, REST mutations, socket reconnect refresh, and push registration. `NotificationScreen` is available as `Notifications`; `NotificationPreferencesScreen` is available as `NotificationPreferences`. The authenticated dashboard exposes the notifications entry point and unread badge. Related task, workspace, and conversation notifications navigate through the existing React Navigation routes.

## Limitations

Push delivery is asynchronous and best effort. Push token registration needs device permission and external Expo credentials. This phase does not add push notification history, notification deletion, notification scheduling, or a new navigation architecture.
