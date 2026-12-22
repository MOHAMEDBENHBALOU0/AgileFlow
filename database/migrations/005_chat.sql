USE agileflow;

CREATE TABLE IF NOT EXISTS chat_conversations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  workspace_id BIGINT UNSIGNED NOT NULL,
  conversation_type ENUM('group', 'private') NOT NULL,
  group_workspace_id BIGINT UNSIGNED NULL,
  participant_one_id BIGINT UNSIGNED NULL,
  participant_two_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_chat_group_workspace (group_workspace_id),
  UNIQUE KEY uq_chat_private_pair (workspace_id, participant_one_id, participant_two_id),
  KEY idx_chat_conversations_workspace (workspace_id, updated_at),
  CONSTRAINT fk_chat_conversations_workspace FOREIGN KEY (workspace_id) REFERENCES workspaces (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_chat_conversations_group_workspace FOREIGN KEY (group_workspace_id) REFERENCES workspaces (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_chat_conversations_participant_one FOREIGN KEY (participant_one_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_chat_conversations_participant_two FOREIGN KEY (participant_two_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
  -- Conversation shape and ordered private participants are validated by chatService.
  -- MySQL 8.4 forbids CHECK constraints over columns used by these FK actions.
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chat_conversation_participants (
  conversation_id BIGINT UNSIGNED NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (conversation_id, user_id),
  KEY idx_chat_participants_user (user_id, conversation_id),
  CONSTRAINT fk_chat_participants_conversation FOREIGN KEY (conversation_id) REFERENCES chat_conversations (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_chat_participants_user FOREIGN KEY (user_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chat_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  conversation_id BIGINT UNSIGNED NOT NULL,
  sender_id BIGINT UNSIGNED NOT NULL,
  content VARCHAR(4000) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_chat_messages_history (conversation_id, id),
  KEY idx_chat_messages_sender (sender_id),
  CONSTRAINT fk_chat_messages_conversation FOREIGN KEY (conversation_id) REFERENCES chat_conversations (id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_chat_messages_sender FOREIGN KEY (sender_id) REFERENCES users (id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_chat_messages_content CHECK (CHAR_LENGTH(content) BETWEEN 1 AND 4000)
) ENGINE=InnoDB;
