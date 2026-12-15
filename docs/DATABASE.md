# AgileFlow Database

## Canonical schema

`database/agileflow.sql` is the source for a fresh database. It creates the `agileflow` database with `utf8mb4`, selects it, and creates users, authentication tables, workspaces, projects, tasks, comments, attachments, sprints, and `sprint_tasks`. The canonical `sprints` table includes the nullable B6 `retrospective_note` column.

Docker mounts this file as a read-only initialization script. MySQL runs it automatically only for an empty data directory.

## Migrations

Migrations are in `database/migrations/` and must be applied in filename order against an existing installation. Before applying one, inspect the current schema:

```sql
USE agileflow;
SHOW TABLES;
SHOW COLUMNS FROM sprints;
```

Migration `004_sprint_retrospective.sql` safely adds `sprints.retrospective_note` only when it is absent. Do not apply it to a fresh database initialized from the current canonical SQL, and do not execute a migration twice without checking the resulting schema.

## Backend connection

The backend reads `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` from its ignored `.env`. For Docker's default host mapping use `127.0.0.1:3307`; for a normal local MySQL installation the usual port is 3306.

## Data safety

Do not commit database dumps containing real users, password hashes, tokens, or personal data. The schema is safe to publish; use disposable local credentials and data for development. This preparation does not modify or delete any local MySQL data.
