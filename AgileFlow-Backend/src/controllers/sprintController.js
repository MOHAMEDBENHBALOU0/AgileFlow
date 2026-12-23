function createSprintController(sprintService) {
  const run = (operation) => async (req, res, next) => { try { const result = await operation(req); return res.status(result.statusCode || 200).json(result.body || result); } catch (error) { return next(error); } };
  const ids = (req) => ({ workspaceId: Number(req.params.workspaceId), projectId: Number(req.params.projectId), sprintId: Number(req.params.sprintId), taskId: Number(req.params.taskId) });
  return {
    statistics: run((req) => { const { workspaceId, projectId } = ids(req); return sprintService.statistics(workspaceId, projectId, req.query.sprintId ? Number(req.query.sprintId) : null); }),
    list: run((req) => { const { workspaceId, projectId } = ids(req); return sprintService.listSprints(workspaceId, projectId); }),
    details: run((req) => { const { workspaceId, projectId, sprintId } = ids(req); return sprintService.getSprint(workspaceId, projectId, sprintId); }),
    create: run(async (req) => { const { workspaceId, projectId } = ids(req); return { statusCode: 201, body: await sprintService.createSprint(workspaceId, projectId, req.user.userId, req.workspaceMembership.role, req.body) }; }),
    update: run((req) => { const { workspaceId, projectId, sprintId } = ids(req); return sprintService.updateSprint(workspaceId, projectId, sprintId, req.workspaceMembership.role, req.body); }),
    remove: run((req) => { const { workspaceId, projectId, sprintId } = ids(req); return sprintService.deleteSprint(workspaceId, projectId, sprintId, req.workspaceMembership.role); }),
    tasks: run((req) => { const { workspaceId, projectId, sprintId } = ids(req); return sprintService.listTasks(workspaceId, projectId, sprintId); }),
    addTask: run((req) => { const { workspaceId, projectId, sprintId, taskId } = ids(req); return sprintService.addTask(workspaceId, projectId, sprintId, taskId, req.user.userId, req.workspaceMembership.role); }),
    removeTask: run((req) => { const { workspaceId, projectId, sprintId, taskId } = ids(req); return sprintService.removeTask(workspaceId, projectId, sprintId, taskId, req.workspaceMembership.role); }),
    board: run((req) => { const { workspaceId, projectId, sprintId } = ids(req); return sprintService.board(workspaceId, projectId, sprintId); }),
    review: run((req) => { const { workspaceId, projectId, sprintId } = ids(req); return sprintService.review(workspaceId, projectId, sprintId); }),
    retrospective: run((req) => { const { workspaceId, projectId, sprintId } = ids(req); return sprintService.updateRetrospective(workspaceId, projectId, sprintId, req.workspaceMembership.role, req.body.retrospective_note); })
  };
}

module.exports = { createSprintController };
