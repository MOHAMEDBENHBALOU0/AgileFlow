# AgileFlow Attachment Integration (C5)

The task attachment UI now uses the existing backend binary attachment implementation. No backend routes, storage code, database schema, or authorization rules were changed.

## Connected API

All requests use the centralized authenticated API client and numeric workspace, project, task, and attachment IDs:

- `GET /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments` — refresh metadata.
- `POST /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments` — multipart upload with exactly one field named `file`.
- `GET /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments/:attachmentId/download` — authenticated binary download.
- `DELETE /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments/:attachmentId` — delete metadata and stored file; the task remains.

Upload responses and refreshed attachment lists are normalized from backend snake_case fields into the existing frontend attachment model.

## File restrictions

The backend validates both MIME type and file signature. Supported extension/MIME pairs are PDF, PNG, JPG/JPEG, DOC/DOCX, XLS/XLSX, PPT/PPTX, TXT, and CSV. The default backend maximum is 10 MiB (`MAX_UPLOAD_FILE_SIZE` can override it in the backend environment). The frontend performs the same default checks before upload; backend validation remains authoritative.

Downloads are written to Expo's cache directory and opened through the native sharing sheet. Canceled file selection is a no-op. Delete actions require confirmation and are presented to task managers; a backend 403 remains authoritative.

## Verification

- Frontend: `npm test -- --runInBand` — 9 suites, 35 tests passed.
- Backend: `npm test` — 30 tests passed.
- Bundle: `npx expo export --platform android --no-bytecode --no-minify` — successful.

Manual emulator and live-MySQL testing were not performed in this phase.
