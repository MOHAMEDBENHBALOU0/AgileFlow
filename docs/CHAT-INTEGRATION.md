# AgileFlow Chat Integration (C6.1)

Chat uses persistent MySQL storage and the existing JWT/workspace membership rules. Socket.IO is an acceleration and delivery channel; messages are always written through the chat service before broadcast.

## REST API

All routes require `Authorization: Bearer <JWT>` and a current `workspace_members` row for `workspaceId`.

- `GET /api/workspaces/:workspaceId/chat/conversations` → `{ conversations: [...] }`
- `GET /api/workspaces/:workspaceId/chat/conversations/group` → `{ conversation: {...} }`; creates/retrieves the single group conversation.
- `POST /api/workspaces/:workspaceId/chat/conversations/private` with `{ "user_id": 3 }` → `{ conversation: {...} }`; creates/retrieves the unique member pair conversation.
- `GET /api/workspaces/:workspaceId/chat/conversations/:conversationId` → `{ conversation: {...} }`
- `GET /api/workspaces/:workspaceId/chat/conversations/:conversationId/messages?limit=50&before=123` → `{ messages: [...], pagination: { limit, hasMore, nextBefore } }`
- `POST /api/workspaces/:workspaceId/chat/conversations/:conversationId/messages` with `{ "content": "..." }` → `{ message: {...} }`

Messages are limited to 4,000 trimmed characters. History is returned chronologically within each page; `nextBefore` is an older-message cursor.

## Socket.IO

Socket authentication uses `handshake.auth.token` containing the same JWT as REST. Invalid or expired tokens are rejected during the handshake.

- Client → `chat:join`: `{ workspaceId, conversationId }`; acknowledgement returns `{ ok, conversation }`.
- Client → `chat:leave`: `{ workspaceId, conversationId }`.
- Client → `chat:send`: `{ workspaceId, conversationId, content }`; acknowledgement returns `{ ok, message }`.
- Client → `chat:typing`: `{ workspaceId, conversationId, isTyping }`.
- Server → `chat:message`: persisted message payload.
- Server → `chat:typing`: `{ conversationId, userId, isTyping }`.
- Server → `chat:presence`: `{ workspaceId, userId, online }`.
- Server → `chat:error`: error payload when no acknowledgement callback is supplied.

Private conversation access requires the authenticated user to be one of the two participants. Group access requires current workspace membership. Client-provided actor IDs are ignored.

## Database

Migration `database/migrations/005_chat.sql` adds `chat_conversations`, `chat_conversation_participants`, and `chat_messages`, with foreign keys, history indexes, a unique workspace group marker, and a unique sorted private participant pair. The same tables are present in `database/agileflow.sql` for fresh installs.

## Limitations

The phase does not implement read receipts, unread counts, message editing/deletion, file attachments in chat, push notifications, or offline message queues. Presence is connection/room based and is not persisted.
