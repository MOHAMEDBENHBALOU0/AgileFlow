USE agileflow;

-- Safe to re-run against an installation that already has some of these changes.
SET @sql = IF((SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'join_codes' AND COLUMN_NAME = 'max_uses') = 0, 'ALTER TABLE join_codes ADD COLUMN max_uses INT UNSIGNED NOT NULL DEFAULT 1 AFTER revoked_at', 'SELECT 1');
PREPARE migration_statement FROM @sql; EXECUTE migration_statement; DEALLOCATE PREPARE migration_statement;

SET @sql = IF((SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'join_codes' AND COLUMN_NAME = 'usage_count') = 0, 'ALTER TABLE join_codes ADD COLUMN usage_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER max_uses', 'SELECT 1');
PREPARE migration_statement FROM @sql; EXECUTE migration_statement; DEALLOCATE PREPARE migration_statement;

SET @sql = IF((SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'join_codes' AND COLUMN_NAME = 'is_active') = 0, 'ALTER TABLE join_codes ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE AFTER usage_count', 'SELECT 1');
PREPARE migration_statement FROM @sql; EXECUTE migration_statement; DEALLOCATE PREPARE migration_statement;

SET @sql = IF((SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'join_codes' AND INDEX_NAME = 'idx_join_codes_active') = 0, 'ALTER TABLE join_codes ADD KEY idx_join_codes_active (workspace_id, is_active, expires_at)', 'SELECT 1');
PREPARE migration_statement FROM @sql; EXECUTE migration_statement; DEALLOCATE PREPARE migration_statement;

SET @sql = IF((SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'join_codes' AND CONSTRAINT_NAME = 'chk_join_codes_max_uses') = 0, 'ALTER TABLE join_codes ADD CONSTRAINT chk_join_codes_max_uses CHECK (max_uses > 0)', 'SELECT 1');
PREPARE migration_statement FROM @sql; EXECUTE migration_statement; DEALLOCATE PREPARE migration_statement;

SET @sql = IF((SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'join_codes' AND CONSTRAINT_NAME = 'chk_join_codes_usage') = 0, 'ALTER TABLE join_codes ADD CONSTRAINT chk_join_codes_usage CHECK (usage_count <= max_uses)', 'SELECT 1');
PREPARE migration_statement FROM @sql; EXECUTE migration_statement; DEALLOCATE PREPARE migration_statement;
