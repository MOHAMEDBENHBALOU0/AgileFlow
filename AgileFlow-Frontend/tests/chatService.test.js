import { normalizeChatConversation, normalizeChatMessage } from '../src/services/chatService';

describe('chat service mappings', () => {
  test('normalizes conversation and participant IDs', () => {
    expect(normalizeChatConversation({ id: '4', workspaceId: '7', type: 'private', participants: [{ id: '3', name: 'Alex' }] })).toMatchObject({ id: 4, workspaceId: 7, participants: [{ id: 3, name: 'Alex' }] });
  });

  test('normalizes persisted messages for chronological rendering', () => {
    expect(normalizeChatMessage({ id: '9', conversationId: '4', senderId: '3', content: 'Hello', senderName: 'Alex' })).toMatchObject({ id: 9, conversationId: 4, senderId: 3, content: 'Hello' });
  });
});
