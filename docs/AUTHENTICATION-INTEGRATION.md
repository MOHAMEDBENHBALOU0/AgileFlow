# Frontend authentication integration

Phase C1 connects the Expo client authentication screens to the existing backend API. React Navigation remains the application navigator; Expo Router is not used.

## Configuration

Set the public API URL when starting Expo:

```powershell
$env:EXPO_PUBLIC_API_URL="http://192.168.11.102:3000/api"
cd AgileFlow-Frontend
npm start
```

Use `http://192.168.11.102:3000/api` for development devices on the configured host LAN.

`EXPO_PUBLIC_API_URL` contains only a server URL. Never put JWT secrets, database credentials, SMTP credentials, or tokens in Expo public variables.

## Local email verification and password reset

The backend generates random 64-character hexadecimal tokens. The client does not convert them into six-digit codes or invent another verification mechanism.

For local development, configure the backend `.env` with:

```dotenv
NODE_ENV=development
EMAIL_DELIVERY_MODE=console
DEV_AUTH_EMAILS=true
```

Start the backend with `npm start`, register in the app, and copy the verification token printed by the backend development logger. Paste the complete 64-character token into the verification screen. The same process applies to password reset: submit the email, copy the reset token from the backend log, paste it into the token screen, and then choose the new password.

The backend intentionally does not return these tokens in API responses. Do not commit logs containing development tokens.

## Session behavior

- Successful login stores the JWT and user profile in `expo-secure-store`.
- App startup restores the session from SecureStore and shows a loading screen while restoration runs.
- Expired JWTs are removed locally during restoration.
- A `401` response clears the local session and returns the user to authentication screens.
- Logout removes the stored JWT and user profile.

## Phase C2 workspace and project integration

The existing React Navigation workspace and project flows now use the authenticated API client. No Expo Router migration or backend business-logic changes were made.

Connected workspace endpoints:

- `GET /api/workspaces`
- `POST /api/workspaces`
- `GET /api/workspaces/:workspaceId`
- `PATCH /api/workspaces/:workspaceId`
- `GET /api/workspaces/:workspaceId/members`
- `POST /api/workspaces/join-requests`
- `GET /api/workspaces/:workspaceId/join-requests`
- `POST /api/workspaces/:workspaceId/join-requests/:requestId/decision`

Connected project endpoints:

- `GET /api/workspaces/:workspaceId/projects`
- `GET /api/workspaces/:workspaceId/projects/:projectId`
- `POST /api/workspaces/:workspaceId/projects`
- `PATCH /api/workspaces/:workspaceId/projects/:projectId`

The frontend maps numeric IDs and backend `snake_case` project dates to the existing camelCase screen models. Backend status/priority enums are converted to the labels already used by the forms, and project `progress` is displayed from the backend response without local task calculations. API failures show retryable error states; no mock data is used as a fallback in these integrated contexts. Join-code submission creates a pending request only; approval remains an Owner/Admin operation on the backend.

Sprint provider remains local/mock state and is intentionally outside C2. Task integration is documented below; sprint integration remains deferred to C4.

## Phase C3 task and Kanban integration

Task flows now use the shared JWT API client and the existing React Navigation screens. Connected endpoints:

- `GET|POST /api/workspaces/:workspaceId/projects/:projectId/tasks`
- `GET|PATCH|DELETE /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId`
- `GET|POST /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/comments`
- `GET|POST /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments`

Task responses normalize nested assignees, numeric IDs, dates, comments, and attachment metadata into the existing frontend models. Task List and Kanban use the same `TaskContext` records; Kanban status changes PATCH the original task row. The Task Details screen loads comments and attachment metadata from the backend and can create both. Attachment binary upload is not performed by this phase; the backend metadata contract is used.

Owner/Admin UI actions remain visible only for the corresponding workspace roles, while the backend remains authoritative. Assigned Members can update their task status and workspace members can comment/add attachment metadata. Task create/update/delete/status mutations refresh the relevant Project so the displayed progress comes from the backend.

Before C4, Sprint providers and screens were local/mock state. The legacy mock task fixture remains in the repository only as an unused pre-C3 fixture; integrated task flows do not import or fall back to it.

## Phase C4 Scrum and Sprint integration

Sprint and Scrum flows now use the authenticated API client and the existing React Navigation screens. Connected endpoints:

- `POST|GET /api/workspaces/:workspaceId/projects/:projectId/sprints`
- `GET|PATCH|DELETE /api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId`
- `GET /api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId/tasks`
- `POST|DELETE /api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId/tasks/:taskId`
- `GET /api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId/board`
- `GET /api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId/review`
- `PATCH /api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId/retrospective`

Sprint dates, duration, statuses, progress, review totals, and the nullable `retrospective_note` are normalized from the backend contracts. Sprint task assignment uses existing numeric Task IDs; adding or removing a Sprint task never creates or deletes the underlying task. Sprint task and board responses merge into the shared `TaskContext`, keeping Scrum and Kanban synchronized. The Sprint Review displays backend-calculated progress rather than recalculating it locally.

The Sprint Planning flow validates the backend’s 1–4 week duration and requests an Active Sprint; backend locking remains authoritative for the one-active-Sprint rule. Owner/Admin UI restrictions are presentation-only. Chat, notifications, binary attachment transfer, and other C5+ features remain out of scope.
