# Project API

All endpoints require `Authorization: Bearer <JWT>`. Workspace membership is loaded from `workspace_members`; roles sent by clients are ignored.

## Endpoints

`POST /api/workspaces/:workspaceId/projects` creates the workspace’s only project. Owner and Admin may create it.

`GET /api/workspaces/:workspaceId/projects` lists the project (an empty array is returned before creation). `GET /api/workspaces/:workspaceId/projects/:projectId` returns project details. Any workspace member may read both endpoints.

`PATCH /api/workspaces/:workspaceId/projects/:projectId` updates project information. Owner and Admin may update it.

Create and update bodies use these fields:

```json
{
  "name": "Mobile Release",
  "description": "Release project",
  "image": "https://example.test/project.png",
  "start_date": "2026-01-15",
  "deadline": "2026-06-30",
  "status": "active",
  "priority": "high"
}
```

`name` and `start_date` are required on create. `deadline` is optional but cannot precede `start_date`. Status values are `active`, `completed`, and `on_hold`; priority values are `low`, `medium`, and `high`. `progress` is response-only and cannot be submitted.

Successful responses are `{ "project": { ... } }` for create/detail/update and `{ "projects": [ ... ] }` for list. Project responses include `id`, `workspaceId`, the supplied fields, `createdBy`, timestamps, and `progress`. Progress is calculated as `Done tasks / all project tasks * 100`, rounded to the nearest integer, and is `0` when there are no tasks. Kanban and Scrum therefore read the same task rows.

## Errors

Errors use `{ "error": "...", "code": "..." }` where applicable:

- `401`: missing or invalid JWT (`Authentication required`, `Invalid or expired token`).
- `403`: authenticated member lacks Owner/Admin permission for create/update.
- `404`: workspace membership is absent (`Workspace not found or access denied`) or project is absent (`PROJECT_NOT_FOUND`).
- `409`: the workspace already has a project (`PROJECT_ALREADY_EXISTS`).
- `422`: invalid required fields, enum values, date ordering, or attempted manual progress (`PROGRESS_READ_ONLY`).

The existing database schema already defines `projects.workspace_id` as unique, stores project/task relations, and enforces the date constraint. No additional migration is required for B4.
