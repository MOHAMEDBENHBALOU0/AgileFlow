export function normalizeChatParticipant(participant) {
  return { ...participant, id: Number(participant.id), name: participant.name || participant.fullName || '' };
}

export function normalizeChatConversation(conversation) {
  return {
    ...conversation,
    id: Number(conversation.id),
    workspaceId: Number(conversation.workspaceId),
    type: conversation.type,
    participants: (conversation.participants || []).map(normalizeChatParticipant),
    lastMessage: conversation.lastMessage || null,
    lastMessageAt: conversation.lastMessageAt || null,
  };
}

export function normalizeChatMessage(message) {
  return {
    ...message,
    id: Number(message.id), conversationId: Number(message.conversationId), senderId: Number(message.senderId),
    senderName: message.senderName || '', content: message.content || '', createdAt: message.createdAt || null,
  };
}

export function getChatApiErrorMessage(error) {
  if (Array.isArray(error?.fields) && error.fields.length) return error.fields.map((field) => field.msg || field.message).filter(Boolean).join(' ');
  return error?.message || 'Chat is unavailable. Please try again.';
}
