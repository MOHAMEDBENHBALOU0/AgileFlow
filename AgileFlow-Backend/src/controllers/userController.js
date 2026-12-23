function createUserController(userService) {
  const run = (operation) => async (req, res, next) => {
    try { return res.status(200).json(await operation(req)); } catch (error) { return next(error); }
  };
  return {
    me: run((req) => userService.getProfile(req.user.userId)),
    uploadAvatar: run((req) => userService.uploadAvatar(req.user.userId, req.file))
  };
}

module.exports = { createUserController };
