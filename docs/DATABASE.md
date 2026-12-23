# AgileFlow Database

## Canonical schema

`database/agileflow.sql` is the source for a fresh database. It creates the `agileflow` database with `utf8mb4`, selects it, and creates the core, chat, and notification tables. The canonical `sprints` table includes the nullable B6 `retrospective_note` column.

Docker mounts this file as a read-only initialization script. MySQL runs it automatically only for an empty data directory.

## Migrations

Migrations are in `database/migrations/` and must be applied in filename order against an existing installation. The canonical SQL already contains all current schema changes and should be used only for a fresh database. For an existing database, inspect the current schema and apply only missing migrations:

```sql
USE agileflow;
SHOW TABLES;
SHOW COLUMNS FROM sprints;
```

The ordered migration set is:

1. The pre-existing base schema (users, authentication, workspaces, projects, tasks, comments, attachments, and sprints).
2. `003_workspace_management.sql` — join-code usage and active-state fields, index, and checks. It is guarded and safe to re-run.
3. `004_sprint_retrospective.sql` — adds `sprints.retrospective_note` only when absent.
4. `005_chat.sql` — chat conversations, participants, and messages.
5. `006_notifications.sql` — persistent notifications, preferences, and push-token tables.
6. `007_user_avatar.sql` — adds the nullable `users.avatar_url` only when absent. The backend reads this column at sign-in, so apply it before starting the V2 backend.
7. `008_scrum_statistics.sql` — adds `tasks.completed_at` and `sprints.completed_at`, `final_task_count`, `final_done_count` only when absent. The backend uses them for every task status change and sprint, so apply it before starting the backend.
8. `009_auth_codes.sql` — adds `attempts` to `email_verifications` and `password_resets` only when absent. Registration, verification and password reset need it. Codes sent before this change stop working; ask for a new one.

Do not apply migrations 003–009 to a fresh database initialized from the current canonical SQL. For an existing database, run each migration once in order after reviewing `SHOW TABLES`, `SHOW COLUMNS`, `SHOW INDEX`, and foreign-key metadata. Do not drop, reset, or overwrite existing data.

## Backend connection

The backend reads `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` from its ignored `.env`. For Docker's default host mapping use `127.0.0.1:3307`; for a normal local MySQL installation the usual port is 3306.

## Data safety

Do not commit database dumps containing real users, password hashes, tokens, or personal data. The schema is safe to publish; use disposable local credentials and data for development. This preparation does not modify or delete any local MySQL data.
