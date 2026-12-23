# Sprint & Scrum API

All endpoints require `Authorization: Bearer <JWT>`. Workspace membership and roles are loaded from the database.

## Sprint endpoints

| Method | Endpoint | Permission |
|---|---|---|
| POST | `/api/workspaces/:workspaceId/projects/:projectId/sprints` | Owner/Admin |
| GET | `/api/workspaces/:workspaceId/projects/:projectId/sprints` | Workspace member |
| GET | `/api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId` | Workspace member |
| PATCH | `/api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId` | Owner/Admin |
| DELETE | `/api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId` | Owner/Admin |

Create example:

```json
{
  "name": "Sprint 1",
  "goal": "Deliver login",
  "start_date": "2026-12-15",
  "end_date": "2027-01-12",
  "duration_weeks": 4,
  "status": "Planned"
}
```

Sprint status values are `Planned`, `Active`, and `Completed`. Duration must be 1–4 weeks and dates must be ordered. A project may have multiple sprints but only one `Active` sprint. Activation checks are protected by a project row lock and transaction.

## Backlog and board

| Method | Endpoint | Permission |
|---|---|---|
| GET | `/api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId/tasks` | Workspace member |
| POST | `/api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId/tasks/:taskId` | Owner/Admin |
| DELETE | `/api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId/tasks/:taskId` | Owner/Admin |
| GET | `/api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId/board` | Workspace member |

Backlog assignment references an existing project task ID. `sprint_tasks.task_id` is unique, so a task cannot be assigned to multiple sprints. The board groups the same task rows by `tasks.status`: `To Do`, `In Progress`, `In Review`, and `Done`. Changes through the B5 Task API are reflected automatically.

## Review and retrospective

`GET /api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId/review` returns computed `total_tasks`, `completed_tasks`, `remaining_tasks`, `progress_percentage`, and `retrospective_note`. Progress is never stored separately and is 0 for an empty sprint.

`PATCH /api/workspaces/:workspaceId/projects/:projectId/sprints/:sprintId/retrospective` accepts:

```json
{ "retrospective_note": "General retrospective notes for this Sprint..." }
```

Owner/Admin may create, update, or clear the single note. Members may read it through sprint details and review. `null` clears the note; maximum length is 10,000 characters.

## Completing a sprint

`PATCH .../sprints/:sprintId` with `{ "status": "Completed" }` (Owner/Admin) completes the active sprint. Its task counts are stored in `final_task_count` and `final_done_count`, and its unfinished tasks return to the backlog. A completed sprint cannot be reopened and its tasks cannot be changed (`409 SPRINT_COMPLETED`); the retrospective note stays editable. A task that is reopened later can be added to another sprint.

## Statistics

`GET /api/workspaces/:workspaceId/projects/:projectId/statistics?sprintId=` is readable by every workspace member. Without `sprintId` it uses the active sprint, or else the latest completed one.

- `burndown`: the start point, then tasks left at the end of each day (`remaining`, null for future days) beside the `ideal` line.
- `velocity`: planned and finished tasks of the six latest completed sprints, and the average finished.
- `members`: finished and total tasks of the project for each workspace member.

The dates come from `tasks.completed_at` (migration `008_scrum_statistics.sql`). For tasks finished before that migration, the last change of the task is used as an estimate.

## Migration

Run `database/migrations/004_sprint_retrospective.sql` in MySQL Workbench after selecting the AgileFlow database. The migration checks `INFORMATION_SCHEMA.COLUMNS` and adds `sprints.retrospective_note` only when it is absent. Fresh installs use the updated `database/agileflow.sql`.
