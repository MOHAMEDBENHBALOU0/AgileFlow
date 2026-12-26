# Workspace Management API

All endpoints below require `Authorization: Bearer <JWT>` unless noted. The authenticated user is always derived from `req.user.userId`; client-supplied actor IDs are ignored.

## Workspace endpoints

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| POST | `/api/workspaces` | Authenticated | Create a workspace and atomically add the caller as Owner |
| GET | `/api/workspaces` | Authenticated | List the caller's workspaces |
| GET | `/api/workspaces/:workspaceId` | Member | Get workspace details |
| PATCH | `/api/workspaces/:workspaceId` | Owner/Admin | Update `name` and/or `imageUrl` |
| GET | `/api/workspaces/:workspaceId/members` | Member | List members and roles |
| PATCH | `/api/workspaces/:workspaceId/members/:memberId/role` | Owner | Set `role` to `Admin` or `Member` |
| DELETE | `/api/workspaces/:workspaceId/members/:memberId` | Owner/Admin | Remove a member; Admins can remove Members only |
| POST | `/api/workspaces/:workspaceId/leave` | Member/Admin | Leave a workspace; Owner must transfer ownership first |
| POST | `/api/workspaces/:workspaceId/transfer-ownership` | Owner | Set `newOwnerId` to an existing member |
| DELETE | `/api/workspaces/:workspaceId` | Owner/Admin | Permanently delete the workspace and everything in it |

Create request:

```json
{ "name": "Product Launch", "description": "Delivery team", "imageUrl": null }
```

Workspace creation returns `201` with `{ "workspace": { ... } }`. A sixth membership returns `409` with code `WORKSPACE_LIMIT_REACHED`. Workspace creation does not create a Project.

### Deleting a workspace

The role is checked again inside the transaction. Members, join codes and requests, projects, tasks, comments, attachments, sprints, conversations, messages and notifications of the workspace are removed together or not at all. Uploaded files are deleted after the commit, except files that another record still uses. Every member who is connected receives the Socket.IO event `workspace:deleted` with `{ workspaceId, deletedBy }`.

## Join Code endpoints

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| POST | `/api/workspaces/:workspaceId/join-codes` | Owner/Admin | Create a code |
| GET | `/api/workspaces/:workspaceId/join-codes` | Owner/Admin | View code metadata and usage |
| PATCH | `/api/workspaces/:workspaceId/join-codes/:joinCodeId` | Owner/Admin | Update `expiresAt`, `maxUses`, or `isActive` |
| POST | `/api/workspaces/:workspaceId/join-codes/:joinCodeId/deactivate` | Owner/Admin | Deactivate a code |
| POST | `/api/workspaces/:workspaceId/join-codes/:joinCodeId/renew` | Owner/Admin | Replace the hash, reset usage, and activate a code |

Create/renew request:

```json
{ "expiresAt": "2026-04-30T00:00:00.000Z", "maxUses": 10 }
```

The raw code is returned only once in the create/renew response. Only its SHA-256 hash is stored. Metadata contains `usageCount`, `maxUses`, `expiresAt`, and `isActive`; it never contains the raw code or hash.

## Join Request endpoints

| Method | Endpoint | Permission | Purpose |
|---|---|---|---|
| POST | `/api/workspaces/join-requests` | Authenticated | Submit `{ "joinCode": "..." }` |
| GET | `/api/workspaces/:workspaceId/join-requests` | Owner/Admin | List pending requests |
| POST | `/api/workspaces/:workspaceId/join-requests/:requestId/decision` | Owner/Admin | Submit `{ "decision": "Approved" }` or `Rejected` |

Submitting a valid code creates a pending request and increments usage atomically. Approval checks the five-workspace limit and inserts membership in the same transaction. A code is rejected when inactive, expired, or exhausted.

Deciding a request that was already decided returns `409` with `REQUEST_ALREADY_DECIDED`. A person who was refused, or removed, can submit a new request. Only their latest approved and latest rejected request are kept for each workspace.

When a member is removed or leaves, the server takes their open sockets out of the chat and task rooms of the workspace, then sends them the Socket.IO event `workspace:member_removed` with `{ workspaceId, userId }`.

## Responses and errors

Successful responses use an object such as `{ "workspace": ... }`, `{ "workspaces": [...] }`, `{ "members": [...] }`, `{ "joinCodes": [...] }`, or `{ "message": "..." }`.

- `400`: invalid, inactive, expired, or exhausted Join Code.
- `401`: missing or invalid JWT.
- `403`: authenticated member lacks the required role.
- `404`: inaccessible/missing workspace, member, Join Code, or request.
- `409`: workspace limit, duplicate membership, pending/decided request, ownership constraint, or exhausted business rule.
- `422`: malformed request fields.

## Transactions and race protection

Workspace creation and join-request approval lock the user row before counting memberships, so the five-workspace limit is checked atomically. Join-code submission locks the code row before checking and incrementing `usage_count`, preventing concurrent requests from exceeding `maxUses`. Ownership transfer runs as one transaction and changes the former Owner to Admin before assigning the new Owner.

The migration `database/migrations/003_workspace_management.sql` adds `max_uses`, `usage_count`, and `is_active` to the already-imported `join_codes` table. The canonical `database/agileflow.sql` includes these fields for fresh installations.

## Roles

- Owner: update workspace, manage all members, appoint/remove Admins, manage Join Codes, approve/reject requests, transfer ownership, and delete the workspace.
- Admin: update workspace, manage Join Codes, approve/reject requests, and remove Members.
- Member: view workspace/member data, submit Join Requests, and leave.
