function createAuthController(authService) {
  const run = (operation) => async (req, res, next) => {
    try {
      const result = await operation(req.body);
      return res.status(result.statusCode || 200).json(result.body || result);
    } catch (error) {
      return next(error);
    }
  };

  return {
    register: run(async ({ fullName, email, password }) => ({ statusCode: 201, body: await authService.register({ fullName, email, password }) })),
    verifyEmail: run((body) => authService.verifyEmail(body)),
    resendVerification: run((body) => authService.resendVerification(body)),
    login: run((body) => authService.login(body)),
    forgotPassword: run((body) => authService.forgotPassword(body)),
    resetPassword: run((body) => authService.resetPassword(body))
  };
}

module.exports = { createAuthController };
