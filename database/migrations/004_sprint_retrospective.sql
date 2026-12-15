USE agileflow;

SET @column_exists = (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'sprints'
    AND COLUMN_NAME = 'retrospective_note'
);

SET @migration_sql = IF(
  @column_exists = 0,
  'ALTER TABLE sprints ADD COLUMN retrospective_note TEXT NULL AFTER goal',
  'SELECT 1'
);

PREPARE migration_statement FROM @migration_sql;
EXECUTE migration_statement;
DEALLOCATE PREPARE migration_statement;
