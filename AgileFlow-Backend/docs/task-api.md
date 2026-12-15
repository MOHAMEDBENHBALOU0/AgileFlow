# Task Management API

All endpoints require `Authorization: Bearer <JWT>`. Workspace membership and role are loaded from `workspace_members`; client-supplied roles and actor IDs are ignored.

## Task endpoints

| Method | Endpoint | Permission |
|---|---|---|
| POST | `/api/workspaces/:workspaceId/projects/:projectId/tasks` | Owner/Admin |
| GET | `/api/workspaces/:workspaceId/projects/:projectId/tasks` | Workspace member |
| GET | `/api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId` | Workspace member |
| PATCH | `/api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId` | Owner/Admin; assigned Member may update status only |
| DELETE | `/api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId` | Owner/Admin |

Create and manager update bodies use:

```json
{
  "title": "Implement login flow",
  "description": "Build the login screen API integration",
  "priority": "High",
  "status": "To Do",
  "assignee_id": 3,
  "start_date": "2026-12-15",
  "deadline": "2027-01-15"
}
```

`title`, `assignee_id`, and `start_date` are required on creation. `description` and `deadline` are nullable. Priority defaults to `Medium`; status defaults to `To Do`. Valid statuses are `To Do`, `In Progress`, `In Review`, and `Done`. A deadline cannot precede the start date. The assignee must be a member of the same workspace.

Assigned Members may send only `{ "status": "..." }` for their own task. They cannot change task information or assignment. Owner/Admin changes are transactional and re-check the project, task, and assignee membership.

Successful task responses use `{ "task": { ... } }` or `{ "tasks": [ ... ] }`. Tasks contain an assignee object with the database user ID, name, and email. The same task row is used by Kanban and Scrum through `project_id`; no task copy is created.

## Comments

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/comments` | Workspace member |
| POST | `/api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/comments` | Workspace member |

Create a comment with `{ "body": "Comment text" }`. The author is taken from the JWT.

## Attachment metadata

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments` | Workspace member |
| POST | `/api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments` | Workspace member |
| DELETE | `/api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/attachments/:attachmentId` | Owner/Admin |

The metadata request is JSON, for example:

```json
{
  "file_name": "design.pdf",
  "mime_type": "application/pdf",
  "storage_key": "attachments/design.pdf",
  "file_size": 1024
}
```

This phase stores attachment metadata only. It does not upload, validate, or store binary file contents.

## Errors

- `401`: missing or invalid JWT.
- `403`: insufficient workspace role, member attempting a non-status edit, or member updating another user's task.
- `404`: inaccessible project/task or missing attachment.
- `422`: invalid title, dates, status, priority, assignee, comment, or attachment metadata.

The existing `tasks`, `comments`, `attachments`, and `sprint_tasks` tables already support this API. No migration was added. Project progress remains calculated from the number of task rows whose status is `Done`.
