function createChatController(chatService) {
  const run = (operation) => async (req, res, next) => {
    try { return res.status(200).json(await operation(req)); } catch (error) { return next(error); }
  };
  const workspaceId = (req) => Number(req.params.workspaceId);
  const conversationId = (req) => Number(req.params.conversationId);
  return {
    list: run((req) => chatService.listConversations(workspaceId(req), req.user.userId)),
    group: run((req) => chatService.getOrCreateGroup(workspaceId(req), req.user.userId)),
    private: run((req) => chatService.getOrCreatePrivate(workspaceId(req), req.user.userId, req.body.user_id)),
    details: run((req) => chatService.getConversation(workspaceId(req), conversationId(req), req.user.userId)),
    messages: run((req) => chatService.listMessages(workspaceId(req), conversationId(req), req.user.userId, { limit: req.query.limit, beforeId: req.query.before })),
    sendMessage: run((req) => chatService.sendMessage(workspaceId(req), conversationId(req), req.user.userId, req.body.content))
  };
}

module.exports = { createChatController };
