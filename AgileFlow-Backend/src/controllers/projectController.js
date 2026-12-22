function createProjectController(projectService) {
  const run = (operation) => async (req, res, next) => {
    try { const result = await operation(req); return res.status(result.statusCode || 200).json(result.body || result); } catch (error) { return next(error); }
  };
  return {
    create: run(async (req) => ({ statusCode: 201, body: await projectService.createProject(Number(req.params.workspaceId), req.user.userId, req.body) })),
    list: run((req) => projectService.listProjects(Number(req.params.workspaceId))),
    details: run((req) => projectService.getProject(Number(req.params.workspaceId), Number(req.params.projectId))),
    update: run((req) => projectService.updateProject(Number(req.params.workspaceId), Number(req.params.projectId), req.body)),
    uploadImage: run(async (req) => ({ statusCode: 200, body: await projectService.uploadProjectImage(Number(req.params.workspaceId), Number(req.params.projectId), req.file) }))
  };
}

module.exports = { createProjectController };
