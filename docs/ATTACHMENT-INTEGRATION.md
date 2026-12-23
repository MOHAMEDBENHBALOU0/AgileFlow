# AgileFlow Attachment Integration (C5)

The task attachment UI now uses the existing backend binary attachment implementation. The V2 changes are described at the end.

## Connected API

All requests use the centralized authenticated API client and numeric workspace, project, task, and attachment IDs:

- `GET /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments` — refresh metadata.
- `POST /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments` — multipart upload with exactly one field named `file`.
- `GET /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments/:attachmentId/download` — authenticated binary download.
- `DELETE /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments/:attachmentId` — delete metadata and stored file; the task remains.

Upload responses and refreshed attachment lists are normalized from backend snake_case fields into the existing frontend attachment model.

## File restrictions

The backend validates both MIME type and file signature. Supported extension/MIME pairs are PDF, PNG, JPG/JPEG, DOC/DOCX, XLS/XLSX, PPT/PPTX, TXT, and CSV. The default backend maximum is 10 MiB (`MAX_UPLOAD_FILE_SIZE` can override it in the backend environment). The frontend performs the same default checks before upload; backend validation remains authoritative.

Downloads are written to Expo's cache directory and opened in the viewer of the device, or offered in the share sheet when no app can show the file. Canceled file selection is a no-op. Delete actions require confirmation and are presented to task managers; a backend 403 remains authoritative.

## Verification

- Frontend: `npm test -- --runInBand` — 9 suites, 35 tests passed.
- Backend: `npm test` — 30 tests passed.
- Bundle: `npx expo export --platform android --no-bytecode --no-minify` — successful.

Manual emulator and live-MySQL testing were not performed in this phase.

## V2: native transfer

The `fetch` of Expo SDK 58 rejects `{ uri, name, type }` form parts, which made every attachment and image upload fail with a misleading connection error. `src/api/fileTransfer.js` now sends and receives files with the upload and download tasks of `expo-file-system`. They stream from disk and report progress. The original name travels in `file_name`, and local copies use a safe name, so spaces, `#`, `%` and accents work.

## Android document picker

With `copyToCacheDirectory: true`, `expo-document-picker` stores its copy in the cache folder of the whole app. Expo Go only lets a project read its own part of that folder, so the copy looked missing (`exists` is false) and no attachment could be uploaded. This is [expo/expo#54988](https://github.com/expo/expo/issues/54988). Images were not affected, because `expo-image-picker` uses the project's own folder.

`src/services/documentPicker.js` therefore asks Android for the `content://` address and copies the file into `Paths.cache` straight away, while the temporary permission is valid. The copy is deleted after the upload. The original name travels in the `file_name` field.

`src/api/apiClient.js` tells these failures apart: `OFFLINE`, `SERVER_UNREACHABLE`, `TRANSFER_INTERRUPTED`, `FILE_UNAVAILABLE`, and the HTTP answers 401, 403, 413, 422 and 5xx. In development the technical reason is printed in the Expo terminal, without the session token.

To run the backend tests against a real MySQL server, set `TEST_DB_PORT` (and `TEST_DB_USER`, `TEST_DB_PASSWORD`) and run `npm test`. They only use a database named `agileflow_test`, which they create and drop.
