function createWorkspaceMembershipLoader(repository) {
  return async (req, res, next) => {
    try {
      const membership = await repository.findMembership(Number(req.params.workspaceId), req.user.userId);
      if (!membership) return res.status(404).json({ error: 'Workspace not found or access denied' });
      req.workspaceMembership = membership;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = { createWorkspaceMembershipLoader };
