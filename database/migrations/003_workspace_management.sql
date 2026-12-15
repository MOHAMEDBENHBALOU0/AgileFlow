USE agileflow;

ALTER TABLE join_codes
  ADD COLUMN max_uses INT UNSIGNED NOT NULL DEFAULT 1 AFTER revoked_at,
  ADD COLUMN usage_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER max_uses,
  ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE AFTER usage_count,
  ADD KEY idx_join_codes_active (workspace_id, is_active, expires_at),
  ADD CONSTRAINT chk_join_codes_max_uses CHECK (max_uses > 0),
  ADD CONSTRAINT chk_join_codes_usage CHECK (usage_count <= max_uses);
