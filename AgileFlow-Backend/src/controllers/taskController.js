function createTaskController(taskService) {
  const run = (operation) => async (req, res, next) => {
    try { const result = await operation(req); return res.status(result.statusCode || 200).json(result.body || result); } catch (error) { return next(error); }
  };
  const ids = (req) => ({ workspaceId: Number(req.params.workspaceId), projectId: Number(req.params.projectId), taskId: Number(req.params.taskId) });
  return {
    list: run((req) => { const { workspaceId, projectId } = ids(req); return taskService.listTasks(workspaceId, projectId); }),
    details: run((req) => { const { workspaceId, projectId, taskId } = ids(req); return taskService.getTask(workspaceId, projectId, taskId); }),
    create: run(async (req) => { const { workspaceId, projectId } = ids(req); return { statusCode: 201, body: await taskService.createTask(workspaceId, projectId, req.user.userId, req.workspaceMembership.role, req.body) }; }),
    update: run((req) => { const { workspaceId, projectId, taskId } = ids(req); return taskService.updateTask(workspaceId, projectId, taskId, req.user.userId, req.workspaceMembership.role, req.body); }),
    remove: run((req) => { const { workspaceId, projectId, taskId } = ids(req); return taskService.deleteTask(workspaceId, projectId, taskId, req.workspaceMembership.role); }),
    comments: run((req) => { const { workspaceId, projectId, taskId } = ids(req); return taskService.listComments(workspaceId, projectId, taskId); }),
    addComment: run((req) => { const { workspaceId, projectId, taskId } = ids(req); return taskService.addComment(workspaceId, projectId, taskId, req.user.userId, req.body.body); }),
    attachments: run((req) => { const { workspaceId, projectId, taskId } = ids(req); return taskService.listAttachments(workspaceId, projectId, taskId); }),
    addAttachment: run((req) => { const { workspaceId, projectId, taskId } = ids(req); return taskService.addAttachment(workspaceId, projectId, taskId, req.user.userId, req.body, req.file); }),
    removeAttachment: run((req) => { const { workspaceId, projectId, taskId } = ids(req); return taskService.deleteAttachment(workspaceId, projectId, taskId, Number(req.params.attachmentId), req.workspaceMembership.role); }),
    downloadAttachment: async (req, res, next) => {
      try {
        const { workspaceId, projectId, taskId } = ids(req);
        const result = await taskService.downloadAttachment(workspaceId, projectId, taskId, Number(req.params.attachmentId));
        return res.download(result.path, result.fileName, { cacheControl: false, headers: { 'Content-Type': result.mimeType || 'application/octet-stream', 'Cache-Control': 'private, no-store' } });
      } catch (error) { return next(error); }
    }
  };
}

module.exports = { createTaskController };
