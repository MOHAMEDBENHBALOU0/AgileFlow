function createNotificationController(notificationService) {
  const run = (operation) => async (req, res, next) => { try { return res.status(200).json(await operation(req)); } catch (error) { return next(error); } };
  return {
    list: run((req) => notificationService.list(req.user.userId, req.query)),
    unreadCount: run((req) => notificationService.unreadCount(req.user.userId)),
    markRead: run((req) => notificationService.markRead(req.user.userId, req.params.notificationId)),
    markAllRead: run((req) => notificationService.markAllRead(req.user.userId)),
    preferences: run((req) => notificationService.preferences(req.user.userId).then((preferences) => ({ preferences }))),
    updatePreferences: run((req) => notificationService.updatePreferences(req.user.userId, req.body)),
    registerPushToken: run((req) => notificationService.registerPushToken(req.user.userId, req.body.token, req.body.platform)),
    unregisterPushToken: run((req) => notificationService.unregisterPushToken(req.user.userId, req.body.token))
  };
}
module.exports = { createNotificationController };
