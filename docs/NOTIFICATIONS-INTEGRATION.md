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

## Push delivery

A push follows the persisted notification, so preferences, `dedupe_key` and the membership checks of the services apply to it. It is sent in the background and never delays the request that caused it. `expoPushService` sends it to every active phone of the recipient, in groups of 100:

- Network errors, `429` and `5xx` are tried three times, waiting longer each time. Each notification has a fixed `tag` (Android) and `collapseId` (iOS), so a repeated copy replaces the first on the phone.
- `DeviceNotRegistered` makes the token inactive, either in the answer or in the receipt read 15 minutes later. A receipt never ends a registration that is newer than the message it is about.
- Other failures are logged as `[push] ...`, without tokens. `InvalidCredentials` or `MismatchSenderId` means that the Firebase or Apple key in the Expo project is wrong.

`notification_push_tokens` holds one row per token. Registering a known token updates its row, so a phone belongs to the last person who signed in on it.

`EXPO_ACCESS_TOKEN` in the backend `.env` is only needed when enhanced push security is on in the Expo account. `EXPO_PUSH_API_URL` replaces the address of the Expo service in tests.

## Push in the app

`src/services/pushNotifications.js` owns the permission, the Android channels (`default` for tasks and workspaces, `messages` for chat) and the token:

- After sign-in it asks once for permission and registers the phone. It registers again when the token changes, when the permission is turned on in the phone settings, or when a failed attempt can be repeated.
- Refusing the permission, or turning it off later, makes the token inactive. Settings > Notifications then explains it, with a link to the phone settings.
- Signing out makes the token inactive before the session ends. If the backend cannot be reached, the phone gives up its token instead. An expired session does not stop the pushes.
- App open: a banner is shown, except for a conversation that is on screen or a push meant for a previous user of the phone. Background or closed: the phone shows the notification itself.
- A tap opens the task, conversation or workspace and marks the notification as read. If the app was closed or signed out, this waits until the screen exists and the right person is signed in.
- The chat leaves the open conversation while the app is in the background, so that new messages are pushed.

## Setup for real phones

Pushes only arrive once these accounts are connected:

| Needed | For | Cost |
|---|---|---|
| Expo account | Android and iOS | Free |
| Firebase project, with its `google-services.json` and a service account key | Android | Free |
| Apple Developer Program membership | iOS | Paid, yearly |

Expo Go cannot receive pushes on Android, so use a build of the app itself. Run the commands in `AgileFlow-Frontend`.

### 1. Expo project ID

The Expo project `agileflow-frontend` exists in the organization `mohamedbenhs-team`, and `app.json` holds its `owner`, `slug` and `extra.eas.projectId`. Sign in once on the computer that starts the builds, with an account of that organization:

```powershell
npx eas-cli@latest login
```

To use another Expo account, remove `owner` and `extra.eas.projectId` and run `npx eas-cli@latest init`. Without a project ID, Settings > Notifications says that push is not set up in this version of the app.

### 2. Android: Firebase

The Firebase project `agileflow-da4f7` exists with the Android app `com.agileflow.mobile`. Its `google-services.json` is in `AgileFlow-Frontend/`, and `app.json` points to it with `googleServicesFile`. That file is not secret, and EAS only gets it if Git does not ignore it. The key that lets Expo send the pushes goes in after the first Android build (section 4), because that build creates the signing key that https://expo.dev asks for first:

1. Open https://console.firebase.google.com/project/agileflow-da4f7/settings/serviceaccounts/adminsdk and choose Generate new private key, unless you already have the file. This file is secret: keep it outside the project folder.
2. On https://expo.dev, open the project, then Credentials > Android > `com.agileflow.mobile` > FCM V1 service account key, and upload the file.

### 3. iOS: Apple

Without a paid membership, an iPhone can run the app in Expo Go: start with `npx expo start -c --go`. The app also registers for pushes there. Expo is not consistent about this: the SDK 53 changelog says that Expo Go for iOS still supports pushes, the push FAQ says that it does not. Test it on the phone. A build of the app itself needs these steps:

1. Join the Apple Developer Program at https://developer.apple.com/programs.
2. Run `npx eas-cli@latest device:create` and open its link on the iPhone. On a new membership, Apple can take one to three days to accept a phone.
3. The first iOS build asks to sign in to Apple and offers to create the push key (APNs). Accept both.

If Apple says that `com.agileflow.mobile` is taken, choose another `ios.bundleIdentifier` in `app.json`.

### 4. Build, install, start

```powershell
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile development --platform ios
```

Open the link of each build on the phone and install the app. An Android emulator with Google Play works too. Build again after any change to `app.json` or to the native packages. Then start the backend, and the app server with `npx expo start -c --dev-client`. Phone and computer must be on the same Wi-Fi.

A `preview` or `production` build needs `EXPO_PUBLIC_API_URL` set in the EAS project to an HTTPS address, because Android refuses plain HTTP in release builds.

### 5. Phone test

Use two accounts in the same workspace: A on the phone, B on another device. Repeat on Android and on iOS.

| Step | Expected |
|---|---|
| Sign in as A and allow notifications | Settings > Notifications shows no warning, and `notification_push_tokens` has an active row for A |
| Leave the app open. B assigns a task to A | A banner appears, and the unread count goes up by one |
| Put the app in the background. B comments on the task | One notification. A tap opens that task |
| Close the app from the recent apps list. B sends a chat message | One notification. A tap starts the app in that conversation |
| Stay in the conversation. B writes again | The message appears, without a notification |
| Go to the home screen without leaving the conversation. B writes again | A notification arrives |
| Switch off Task comments. B comments | No notification |
| Turn notifications off in the phone settings, then return to the app | Settings > Notifications shows a warning, and the row becomes inactive |
| Turn them on again and return | The warning goes away |
| Log out as A. B assigns a task to A | No notification |

Result on 26 December 2026, on a Samsung S22 Ultra (Android version not recorded) with the development build, as reported by the tester: a chat notification arrives and its tap opens the conversation, an assigned task sends a notification, and notifications arrive with the app closed. The other rows have not been reported as tested. On an iPhone 15 Pro Max the app was tested in Expo Go only. Pushes are not validated on iOS, because a build for iPhone needs the paid Apple membership.

On Android, Force stop in the phone settings blocks all pushes until the app is opened again. If nothing arrives, look for `[push]` in the backend terminal, or paste the token from `notification_push_tokens` into https://expo.dev/notifications to test without the backend.

## Frontend screens

`NotificationContext` owns list state, unread count, preferences, REST mutations, socket reconnect refresh, and push registration. `NotificationScreen` is available as `Notifications`; `NotificationPreferencesScreen` is available as `NotificationPreferences`. The authenticated dashboard exposes the notifications entry point and unread badge. Related task, workspace, and conversation notifications navigate through the existing React Navigation routes.

## Limitations

Push delivery is asynchronous and best effort. Push token registration needs device permission and the accounts listed above. Receipts still to be read are kept in memory: after a server restart, a dead phone is only found at the next push. This phase does not add push notification history, notification deletion, notification scheduling, or a new navigation architecture.
