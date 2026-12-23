# AgileFlow database design

The schema is MySQL/InnoDB and targets MySQL 8.0.16 or later so the date and sprint `CHECK` constraints are enforced. The backend uses numeric auto-increment IDs; the frontend's current string mock IDs are transport-layer values and will be replaced by API IDs during synchronization.

## Tables

- `users`: accounts, bcrypt password hashes, email verification state, and the optional profile photo path (`avatar_url`, always `/media/images/...`).
- `email_verifications`: expiring, hashed verification tokens.
- `password_resets`: expiring, one-use password reset tokens.
- `workspaces`: workspace metadata and creator.
- `workspace_members`: unique user/workspace membership with `Owner`, `Admin`, or `Member` role.
- `join_codes`: hashed workspace join codes; plaintext codes are never stored.
- `join_requests`: pending/approved/rejected requests created from join codes.
- `projects`: the single V1 project associated with a workspace.
- `tasks`: the one shared task collection used by Kanban and Scrum.
- `comments`: task comments and authors.
- `attachments`: task file metadata; binary storage is intentionally outside this phase.
- `sprints`: shared team sprints for a project.
- `sprint_tasks`: association between existing tasks and a sprint; it does not copy task data.

## Key relationships and constraints

- A workspace has many members and exactly one V1 project. `projects.workspace_id` is unique.
- A task belongs to one project and has exactly one non-null assignee. There is no parent-task column, so subtasks are not modeled.
- Kanban reads `tasks.status` into the four fixed columns. Scrum reads those same task rows through `sprint_tasks`; status changes therefore remain synchronized automatically.
- `sprint_tasks` has a unique `task_id`, preventing the same task from being assigned to multiple sprints at the same time in this V1 schema.
- Sprint dates must be ordered and `duration_weeks` must be between 1 and 4.
- Foreign keys use cascading deletion for dependent project/task content and restrictive deletion for users who own or author retained records.

## Mermaid ERD

```mermaid
erDiagram
  USERS ||--o{ WORKSPACE_MEMBERS : belongs_to
  WORKSPACES ||--o{ WORKSPACE_MEMBERS : has
  USERS ||--o{ WORKSPACES : creates
  WORKSPACES ||--|| PROJECTS : owns
  PROJECTS ||--o{ TASKS : contains
  USERS ||--o{ TASKS : assigned
  TASKS ||--o{ COMMENTS : has
  TASKS ||--o{ ATTACHMENTS : has
  PROJECTS ||--o{ SPRINTS : plans
  SPRINTS ||--o{ SPRINT_TASKS : includes
  TASKS ||--o| SPRINT_TASKS : assigned_to
  WORKSPACES ||--o{ JOIN_CODES : exposes
  WORKSPACES ||--o{ JOIN_REQUESTS : receives
  USERS ||--o{ JOIN_REQUESTS : submits
  USERS ||--o{ EMAIL_VERIFICATIONS : verifies
  USERS ||--o{ PASSWORD_RESETS : resets
```

## Application-level transactional rules

Some rules depend on multiple rows and are deliberately handled in services with a transaction and appropriate row locks:

1. Creating or approving membership must lock/check the user's memberships, reject a sixth workspace, reject an existing membership, and insert the membership atomically.
2. Workspace creation must insert the workspace and its Owner membership in one transaction. Only one Owner should be established by that transaction.
3. Only the Owner may appoint or remove Admins; role changes and membership removal must be authorized and committed atomically.
4. Approving a join request must re-check the join code, pending request, membership uniqueness, and five-workspace limit in one transaction.
5. Creating a project relies on the unique workspace constraint for the final race-safe check, but the API should return a domain validation error when it loses that race.
6. Creating or activating a sprint must lock the project and check that no other `Active` sprint exists. A partial unique index is not portable for this enum rule.
7. Adding a task to a sprint must verify that the task's project matches the sprint's project and that the caller is Owner/Admin. The foreign keys ensure both records exist, but cannot express that cross-table project equality.
8. Task assignment must verify that the assignee is a member of the task's workspace; the task table keeps the normalized user reference and the service performs this membership check.

## Security notes

Passwords are intended to be stored as bcrypt hashes. JWT secrets, database credentials, and CORS configuration are environment values. Verification and reset tokens should be generated as random values, stored only as SHA-256 hashes, and never returned from generic error responses.

The schema contains no production users or fake authentication records. File contents are not stored in MySQL by this phase; `attachments.storage_key` is reserved for a later storage service.
