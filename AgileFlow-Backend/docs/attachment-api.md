# Attachment API (B7)

Attachments are scoped through the authenticated user's workspace membership and task/project/workspace relationship. The server never accepts an uploader ID from the client.

## Upload

`POST /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments`

Send `multipart/form-data` with exactly one `file` field. An optional text field `file_name` carries the original name when the client uploads a renamed copy; it must have the same extension as the file. Supported extensions and MIME pairs are PDF, PNG, JPG/JPEG, DOC/DOCX, XLS/XLSX, PPT/PPTX, TXT and CSV. The default maximum is 10 MiB and can be changed with `MAX_UPLOAD_FILE_SIZE`.

The response contains the existing attachment metadata format. Files are saved under the configured `UPLOAD_DIR` with a generated filename; the original name is metadata only. The upload directory is not public.

The legacy JSON metadata format remains accepted for compatibility with B5, but it does not create a downloadable binary file.

## List and download

- `GET /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments`
- `GET /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments/:attachmentId/download`

All workspace roles can list and download attachments belonging to tasks they can access.

## Delete

`DELETE /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments/:attachmentId`

Only Owner and Admin can delete. The metadata row and stored file are removed. Missing files do not prevent metadata deletion.

## Configuration

```env
UPLOAD_DIR=uploads/attachments
MAX_UPLOAD_FILE_SIZE=10485760
```

`storage_key` is a filename relative to `UPLOAD_DIR`. Paths are resolved and checked before download/delete to prevent traversal.
