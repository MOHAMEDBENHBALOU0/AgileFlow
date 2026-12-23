USE agileflow;

-- Safe to re-run: records when tasks and sprints are finished, for the Scrum statistics.

SET @column_exists = (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'tasks'
    AND COLUMN_NAME = 'completed_at'
);

SET @migration_sql = IF(
  @column_exists = 0,
  'ALTER TABLE tasks ADD COLUMN completed_at TIMESTAMP NULL AFTER deadline',
  'SELECT 1'
);

PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @column_exists = (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sprints'
    AND COLUMN_NAME = 'completed_at'
);

SET @migration_sql = IF(
  @column_exists = 0,
  'ALTER TABLE sprints ADD COLUMN completed_at TIMESTAMP NULL AFTER status',
  'SELECT 1'
);

PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @column_exists = (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sprints'
    AND COLUMN_NAME = 'final_task_count'
);

SET @migration_sql = IF(
  @column_exists = 0,
  'ALTER TABLE sprints ADD COLUMN final_task_count INT UNSIGNED NULL AFTER completed_at',
  'SELECT 1'
);

PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

SET @column_exists = (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sprints'
    AND COLUMN_NAME = 'final_done_count'
);

SET @migration_sql = IF(
  @column_exists = 0,
  'ALTER TABLE sprints ADD COLUMN final_done_count INT UNSIGNED NULL AFTER final_task_count',
  'SELECT 1'
);

PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;

-- Older records have no exact completion time, so their last change is the best estimate.
UPDATE tasks SET completed_at = updated_at, updated_at = updated_at
WHERE status = 'Done' AND completed_at IS NULL;

UPDATE sprints s
SET s.final_task_count = (SELECT COUNT(*) FROM sprint_tasks st WHERE st.sprint_id = s.id),
    s.final_done_count = (SELECT COUNT(*) FROM sprint_tasks st JOIN tasks t ON t.id = st.task_id WHERE st.sprint_id = s.id AND t.status = 'Done'),
    s.completed_at = s.updated_at,
    s.updated_at = s.updated_at
WHERE s.status = 'Completed' AND s.completed_at IS NULL;
