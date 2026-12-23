function createWorkspaceController(workspaceService) {
  const run = (operation) => async (req, res, next) => {
    try {
      const result = await operation(req);
      return res.status(result.statusCode || 200).json(result.body || result);
    } catch (error) {
      return next(error);
    }
  };

  return {
    create: run(async (req) => ({ statusCode: 201, body: await workspaceService.createWorkspace(req.user.userId, req.body) })),
    list: run((req) => workspaceService.listWorkspaces(req.user.userId)),
    details: run((req) => workspaceService.getWorkspace(Number(req.params.workspaceId))),
    update: run((req) => workspaceService.updateWorkspace(Number(req.params.workspaceId), req.body)),
    uploadImage: run(async (req) => ({ statusCode: 200, body: await workspaceService.uploadWorkspaceImage(Number(req.params.workspaceId), req.file) })),
    members: run((req) => workspaceService.listMembers(Number(req.params.workspaceId))),
    updateMemberRole: run((req) => workspaceService.updateMemberRole(Number(req.params.workspaceId), Number(req.params.memberId), req.body.role)),
    removeMember: run((req) => workspaceService.removeMember(Number(req.params.workspaceId), req.workspaceMembership, Number(req.params.memberId))),
    createJoinCode: run((req) => workspaceService.createJoinCode(Number(req.params.workspaceId), req.user.userId, req.body)),
    listJoinCodes: run((req) => workspaceService.listJoinCodes(Number(req.params.workspaceId))),
    updateJoinCode: run((req) => workspaceService.updateJoinCode(Number(req.params.workspaceId), Number(req.params.joinCodeId), req.body)),
    deactivateJoinCode: run((req) => workspaceService.deactivateJoinCode(Number(req.params.workspaceId), Number(req.params.joinCodeId))),
    renewJoinCode: run((req) => workspaceService.renewJoinCode(Number(req.params.workspaceId), Number(req.params.joinCodeId), req.body)),
    submitJoinRequest: run(async (req) => ({ statusCode: 201, body: await workspaceService.submitJoinRequest(req.user.userId, req.body.joinCode) })),
    listJoinRequests: run((req) => workspaceService.listJoinRequests(Number(req.params.workspaceId))),
    decideJoinRequest: run((req) => workspaceService.decideJoinRequest(Number(req.params.workspaceId), Number(req.params.requestId), req.user.userId, req.body.decision)),
    leave: run((req) => workspaceService.leaveWorkspace(Number(req.params.workspaceId), req.user.userId)),
    transferOwnership: run((req) => workspaceService.transferOwnership(Number(req.params.workspaceId), req.user.userId, Number(req.body.newOwnerId))),
    deleteWorkspace: run((req) => workspaceService.deleteWorkspace(Number(req.params.workspaceId), req.user.userId))
  };
}

module.exports = { createWorkspaceController };
