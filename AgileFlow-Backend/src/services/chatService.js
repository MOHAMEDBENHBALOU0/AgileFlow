const { createChatRepository } = require('../models/chatModel');
const { AppError } = require('../utils/appError');

const MAX_MESSAGE_LENGTH = 4000;

function publicMessage(row) {
  return {
    id: Number(row.id), conversationId: Number(row.conversation_id), senderId: Number(row.sender_id),
    senderName: row.sender_name || '', senderEmail: row.sender_email || '', senderAvatarUrl: row.sender_avatar_url || null, content: row.content,
    createdAt: row.created_at
  };
}

function publicConversation(row, participants = []) {
  return {
    id: Number(row.id), workspaceId: Number(row.workspace_id), type: row.conversation_type,
    participants: participants.map((item) => ({ id: Number(item.user_id), name: item.full_name, email: item.email, avatarUrl: item.avatar_url || null })),
    createdAt: row.created_at, updatedAt: row.updated_at,
    lastMessage: row.last_message || null, lastMessageAt: row.last_message_at || null
  };
}

function createChatService({ repository = createChatRepository(), notificationService = null } = {}) {
  async function requireMembership(workspaceId, userId) {
    const membership = await repository.findMembership(workspaceId, userId);
    if (!membership) throw new AppError(404, 'Workspace not found or access denied', 'WORKSPACE_ACCESS_DENIED');
    return membership;
  }

  async function requireConversation(workspaceId, conversationId, userId) {
    await requireMembership(workspaceId, userId);
    const conversation = await repository.findConversation(conversationId, workspaceId);
    if (!conversation) throw new AppError(404, 'Conversation not found', 'CONVERSATION_NOT_FOUND');
    if (!(await repository.canAccessConversation(conversationId, workspaceId, userId))) {
      throw new AppError(403, 'You do not have access to this conversation', 'CONVERSATION_ACCESS_DENIED');
    }
    return conversation;
  }

  async function getOrCreateGroup(workspaceId, userId) {
    await requireMembership(workspaceId, userId);
    let conversation = await repository.findGroupConversation(workspaceId);
    if (!conversation) {
      const id = await repository.transaction(async (tx) => {
        const existing = await tx.findGroupConversation(workspaceId);
        if (existing) return existing.id;
        return tx.createConversation({ workspaceId, type: 'group', groupWorkspaceId: workspaceId });
      });
      conversation = typeof id === 'object' ? id : await repository.findConversation(id, workspaceId);
    }
    return { conversation: publicConversation(conversation, await repository.listParticipants(conversation.id)) };
  }

  async function getOrCreatePrivate(workspaceId, userId, otherUserId) {
    await requireMembership(workspaceId, userId);
    const targetId = Number(otherUserId);
    if (!Number.isInteger(targetId) || targetId < 1 || targetId === Number(userId)) {
      throw new AppError(422, 'A different workspace member is required', 'INVALID_CHAT_PARTICIPANT');
    }
    await requireMembership(workspaceId, targetId);
    const one = Math.min(Number(userId), targetId);
    const two = Math.max(Number(userId), targetId);
    let conversation = await repository.findPrivateConversation(workspaceId, one, two);
    if (!conversation) {
      const result = await repository.transaction(async (tx) => {
        const existing = await tx.findPrivateConversation(workspaceId, one, two);
        if (existing) return existing;
        const id = await tx.createConversation({ workspaceId, type: 'private', participantOneId: one, participantTwoId: two });
        await tx.addParticipant(id, one);
        await tx.addParticipant(id, two);
        return tx.findConversation(id, workspaceId);
      });
      conversation = result;
    }
    return { conversation: publicConversation(conversation, await repository.listParticipants(conversation.id)) };
  }

  async function listConversations(workspaceId, userId) {
    await requireMembership(workspaceId, userId);
    const rows = await repository.listConversations(workspaceId, userId);
    return { conversations: await Promise.all(rows.map(async (row) => publicConversation(row, await repository.listParticipants(row.id)))) };
  }

  async function getConversation(workspaceId, conversationId, userId) {
    const conversation = await requireConversation(workspaceId, conversationId, userId);
    return { conversation: publicConversation(conversation, await repository.listParticipants(conversation.id)) };
  }

  async function listMessages(workspaceId, conversationId, userId, { limit = 50, beforeId = null } = {}) {
    await requireConversation(workspaceId, conversationId, userId);
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const safeBefore = beforeId == null || beforeId === '' ? null : Number(beforeId);
    if (safeBefore !== null && (!Number.isInteger(safeBefore) || safeBefore < 1)) throw new AppError(422, 'before must be a positive message ID', 'INVALID_MESSAGE_CURSOR');
    const rows = await repository.listMessages(conversationId, safeLimit, safeBefore);
    const hasMore = rows.length > safeLimit;
    const page = rows.slice(0, safeLimit).reverse();
    return { messages: page.map(publicMessage), pagination: { limit: safeLimit, hasMore, nextBefore: hasMore ? Number(rows[safeLimit].id) : null } };
  }

  async function sendMessage(workspaceId, conversationId, userId, content) {
    await requireConversation(workspaceId, conversationId, userId);
    if (typeof content !== 'string' || content.trim().length < 1 || content.trim().length > MAX_MESSAGE_LENGTH) {
      throw new AppError(422, `Message must be 1 to ${MAX_MESSAGE_LENGTH} characters`, 'INVALID_MESSAGE');
    }
    const id = await repository.createMessage({ conversationId, senderId: userId, content: content.trim() });
    const row = await repository.findMessage(id, conversationId);
    const message = publicMessage(row || { id, conversation_id: conversationId, sender_id: userId, content: content.trim(), created_at: null });
    if (notificationService && repository.listConversationRecipientIds) {
      const recipients = await repository.listConversationRecipientIds(conversationId, workspaceId, userId);
      await Promise.all(recipients.map((recipientUserId) => notificationService.createNotification({ recipientUserId, type: 'chat_message_received', title: 'New chat message', message: `${message.senderName || 'A workspace member'} sent a message.`, relatedType: 'conversation', relatedId: conversationId, workspaceId, conversationId, dedupeKey: `chat_message_received:${message.id}:${recipientUserId}` })));
    }
    return { message };
  }

  return { getOrCreateGroup, getOrCreatePrivate, listConversations, getConversation, listMessages, sendMessage, requireConversation, MAX_MESSAGE_LENGTH };
}

module.exports = { createChatService, publicMessage, publicConversation, MAX_MESSAGE_LENGTH };
