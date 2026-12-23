const fs = require('fs');
const os = require('os');
const path = require('path');
// Set before the app loads, so test uploads never land in the real uploads folder.
process.env.UPLOAD_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'agileflow-task-test-'));
const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const { createTaskService, publicTask } = require('../src/services/taskService');
const { env } = require('../src/config/env');

test.after(() => fs.rmSync(process.env.UPLOAD_DIR, { recursive: true, force: true }));

function setup() {
  const state = {
    project: { id: 1, workspace_id: 1 },
    members: new Map([[1, 'Owner'], [2, 'Admin'], [3, 'Member'], [4, 'Member']]),
    tasks: [], comments: [], attachments: [], nextTask: 1, nextComment: 1, nextAttachment: 1
  };
  const users = { 1: ['Owner User', 'owner@example.com'], 2: ['Admin User', 'admin@example.com'], 3: ['Member User', 'member@example.com'], 4: ['Other User', 'other@example.com'] };
  function taskRow(task) {
    const user = users[task.assignee_id];
    return { ...task, assignee_name: user[0], assignee_email: user[1] };
  }
  const repository = {
    async findProject(projectId, workspaceId) { return Number(projectId) === 1 && Number(workspaceId) === 1 ? state.project : null; },
    async findMembership(workspaceId, userId) { const role = Number(workspaceId) === 1 ? state.members.get(Number(userId)) : null; return role ? { workspace_id: 1, user_id: Number(userId), role } : null; },
    async listTasks(projectId, workspaceId) { return state.tasks.filter((task) => task.project_id === Number(projectId) && Number(workspaceId) === 1).map(taskRow); },
    async findTask(taskId, projectId, workspaceId) { const task = state.tasks.find((item) => item.id === Number(taskId) && item.project_id === Number(projectId) && Number(workspaceId) === 1); return task ? taskRow(task) : null; },
    async createTask(input) { const task = { id: state.nextTask++, project_id: Number(input.projectId), title: input.title, description: input.description, priority: input.priority, status: input.status, assignee_id: input.assigneeId, start_date: input.startDate, deadline: input.deadline, created_at: new Date(), updated_at: new Date() }; state.tasks.push(task); return task.id; },
    async updateTask({ taskId, fields }) { const task = state.tasks.find((item) => item.id === Number(taskId)); Object.entries(fields).forEach(([key, value]) => { const column = { assigneeId: 'assignee_id', startDate: 'start_date' }[key] || key; task[column] = value; }); return 1; },
    async deleteTask(taskId) { const index = state.tasks.findIndex((item) => item.id === Number(taskId)); if (index < 0) return 0; state.tasks.splice(index, 1); return 1; },
    async listComments(taskId) { return state.comments.filter((item) => item.task_id === Number(taskId)); },
    async createComment({ taskId, authorId, body }) { const comment = { id: state.nextComment++, task_id: Number(taskId), author_id: Number(authorId), body, created_at: new Date(), updated_at: new Date(), author_name: users[authorId][0] }; state.comments.push(comment); return comment.id; },
    async listAttachments(taskId) { return state.attachments.filter((item) => item.task_id === Number(taskId)); },
    async createAttachment(input) { const attachment = { id: state.nextAttachment++, task_id: Number(input.taskId), uploaded_by: Number(input.uploadedBy), file_name: input.fileName, mime_type: input.mimeType, storage_key: input.storageKey, file_size: input.fileSize, created_at: new Date(), uploader_name: users[input.uploadedBy][0] }; state.attachments.push(attachment); return attachment.id; },
    async findAttachment(attachmentId, taskId) { return state.attachments.find((item) => item.id === Number(attachmentId) && item.task_id === Number(taskId)) || null; },
    async deleteAttachment(attachmentId, taskId) { const index = state.attachments.findIndex((item) => item.id === Number(attachmentId) && item.task_id === Number(taskId)); if (index < 0) return 0; state.attachments.splice(index, 1); return 1; },
    async transaction(work) { return work(repository); }
  };
  const realtimeEvents = [];
  const service = createTaskService({ repository, realtime: async (event) => realtimeEvents.push(event) });
  return { state, realtimeEvents, app: createApp({ taskService: service, workspaceRepository: repository }) };
}

function auth(userId) { return `Bearer ${jwt.sign({ userId }, env.jwt.secret, { expiresIn: '1h' })}`; }
const baseTask = { title: 'Implement login flow', description: 'Build the login screen API integration', priority: 'High', status: 'To Do', assignee_id: 3, start_date: '2026-12-15', deadline: '2027-01-15' };

test('serializes task DATE values as calendar dates and preserves null deadlines', () => {
  const result = publicTask({
    id: 1, project_id: 1, title: 'Calendar date', description: null, priority: 'Medium', status: 'To Do',
    assignee_id: 3, assignee_name: 'Member User', assignee_email: 'member@example.com',
    start_date: new Date(2026, 11, 21, 23, 30), deadline: null, created_at: null, updated_at: null,
  });
  assert.equal(result.start_date, '2026-12-21');
  assert.equal(result.deadline, null);
});

test('returns the same YYYY-MM-DD task dates from list and details endpoints', async () => {
  const context = setup();
  await request(context.app).post('/api/workspaces/1/projects/1/tasks').set('Authorization', auth(1)).send(baseTask);
  context.state.tasks[0].start_date = new Date(2026, 11, 21, 23, 30);
  context.state.tasks[0].deadline = null;
  const list = await request(context.app).get('/api/workspaces/1/projects/1/tasks').set('Authorization', auth(2));
  const details = await request(context.app).get('/api/workspaces/1/projects/1/tasks/1').set('Authorization', auth(2));
  assert.equal(list.body.tasks[0].start_date, '2026-12-21');
  assert.equal(list.body.tasks[0].deadline, null);
  assert.equal(details.body.task.start_date, '2026-12-21');
  assert.equal(details.body.task.deadline, null);
});

test('Owner/Admin can create, edit, assign, and delete tasks', async () => {
  const context = setup();
  const created = await request(context.app).post('/api/workspaces/1/projects/1/tasks').set('Authorization', auth(1)).send(baseTask);
  assert.equal(created.status, 201);
  assert.equal(created.body.task.assignee.id, 3);
  assert.equal(created.body.task.deadline, '2027-01-15');

  const updated = await request(context.app).patch('/api/workspaces/1/projects/1/tasks/1').set('Authorization', auth(2)).send({ title: 'Updated login flow', assignee_id: 4, priority: 'Medium' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.task.title, 'Updated login flow');
  assert.equal(updated.body.task.assignee.id, 4);
  assert.equal((await request(context.app).delete('/api/workspaces/1/projects/1/tasks/1').set('Authorization', auth(1))).status, 200);
});

test('Members can only change status of their own assigned tasks', async () => {
  const context = setup();
  await request(context.app).post('/api/workspaces/1/projects/1/tasks').set('Authorization', auth(1)).send(baseTask);
  const statusUpdate = await request(context.app).patch('/api/workspaces/1/projects/1/tasks/1').set('Authorization', auth(3)).send({ status: 'Done' });
  assert.equal(statusUpdate.status, 200);
  assert.equal(statusUpdate.body.task.status, 'Done');
  assert.equal((await request(context.app).patch('/api/workspaces/1/projects/1/tasks/1').set('Authorization', auth(3)).send({ title: 'Not allowed' })).status, 403);
  assert.equal((await request(context.app).patch('/api/workspaces/1/projects/1/tasks/1').set('Authorization', auth(4)).send({ status: 'Done' })).status, 403);
});

test('publishes task status and comment events after persistence', async () => {
  const context = setup();
  await request(context.app).post('/api/workspaces/1/projects/1/tasks').set('Authorization', auth(1)).send(baseTask);
  await request(context.app).patch('/api/workspaces/1/projects/1/tasks/1').set('Authorization', auth(3)).send({ status: 'Done' });
  await request(context.app).post('/api/workspaces/1/projects/1/tasks/1/comments').set('Authorization', auth(3)).send({ body: 'Ready.' });
  assert.equal(context.realtimeEvents[0].type, 'task:updated');
  assert.equal(context.realtimeEvents[0].task.status, 'Done');
  assert.equal(context.realtimeEvents[1].type, 'task:comment_added');
  assert.equal(context.realtimeEvents[1].comment.body, 'Ready.');
});

test('validates assignees, required fields, dates, and workspace/project scope', async () => {
  const context = setup();
  assert.equal((await request(context.app).post('/api/workspaces/1/projects/1/tasks').set('Authorization', auth(1)).send({ ...baseTask, assignee_id: 99 })).status, 422);
  assert.equal((await request(context.app).post('/api/workspaces/1/projects/1/tasks').set('Authorization', auth(1)).send({ ...baseTask, title: '' })).status, 422);
  assert.equal((await request(context.app).post('/api/workspaces/1/projects/1/tasks').set('Authorization', auth(1)).send({ ...baseTask, deadline: '2026-01-01' })).status, 422);
  assert.equal((await request(context.app).get('/api/workspaces/1/projects/999/tasks').set('Authorization', auth(1))).status, 404);
});

test('members can comment and add attachment metadata without binary upload', async () => {
  const context = setup();
  await request(context.app).post('/api/workspaces/1/projects/1/tasks').set('Authorization', auth(1)).send(baseTask);
  const comment = await request(context.app).post('/api/workspaces/1/projects/1/tasks/1/comments').set('Authorization', auth(3)).send({ body: 'Implementation is ready for review.' });
  assert.equal(comment.status, 200);
  assert.equal(comment.body.comment.authorId, 3);
  const attachment = await request(context.app).post('/api/workspaces/1/projects/1/tasks/1/attachments').set('Authorization', auth(3)).send({ file_name: 'design.pdf', mime_type: 'application/pdf', storage_key: 'attachments/design.pdf', file_size: 1024 });
  assert.equal(attachment.status, 200);
  assert.equal(attachment.body.attachment.fileName, 'design.pdf');
  assert.equal((await request(context.app).get('/api/workspaces/1/projects/1/tasks/1/comments').set('Authorization', auth(2))).body.comments.length, 1);
  assert.equal((await request(context.app).get('/api/workspaces/1/projects/1/tasks/1/attachments').set('Authorization', auth(2))).body.attachments.length, 1);
  assert.equal((await request(context.app).delete('/api/workspaces/1/projects/1/tasks/1/attachments/1').set('Authorization', auth(3))).status, 403);
  assert.equal((await request(context.app).delete('/api/workspaces/1/projects/1/tasks/1/attachments/1').set('Authorization', auth(2))).status, 200);
});

test('uploads, downloads, and deletes a validated attachment file', async () => {
  const context = setup();
  await request(context.app).post('/api/workspaces/1/projects/1/tasks').set('Authorization', auth(1)).send(baseTask);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const uploaded = await request(context.app)
    .post('/api/workspaces/1/projects/1/tasks/1/attachments')
    .set('Authorization', auth(3))
    .attach('file', png, { filename: '../avatar.png', contentType: 'image/png' });
  assert.equal(uploaded.status, 200);
  assert.equal(uploaded.body.attachment.fileName, 'avatar.png');
  assert.equal(uploaded.body.attachment.mimeType, 'image/png');
  const attachmentId = uploaded.body.attachment.id;

  const downloaded = await request(context.app)
    .get(`/api/workspaces/1/projects/1/tasks/1/attachments/${attachmentId}/download`)
    .set('Authorization', auth(3));
  assert.equal(downloaded.status, 200);
  assert.equal(downloaded.headers['content-type'], 'image/png');
  assert.deepEqual(downloaded.body, png);

  assert.equal((await request(context.app).delete(`/api/workspaces/1/projects/1/tasks/1/attachments/${attachmentId}`).set('Authorization', auth(2))).status, 200);
  assert.equal((await request(context.app).get(`/api/workspaces/1/projects/1/tasks/1/attachments/${attachmentId}/download`).set('Authorization', auth(2))).status, 404);
});

test('accepts a generic Android MIME when the extension and file signature are valid', async () => {
  const context = setup();
  await request(context.app).post('/api/workspaces/1/projects/1/tasks').set('Authorization', auth(1)).send(baseTask);
  const pdf = Buffer.from('%PDF-1.7\nvalid');
  const uploaded = await request(context.app)
    .post('/api/workspaces/1/projects/1/tasks/1/attachments')
    .set('Authorization', auth(3))
    .attach('file', pdf, { filename: 'report.pdf', contentType: 'application/octet-stream' });
  assert.equal(uploaded.status, 200);
  assert.equal(uploaded.body.attachment.mimeType, 'application/pdf');
});

test('rejects unsupported extensions and files over the 10 MiB limit', async () => {
  const context = setup();
  await request(context.app).post('/api/workspaces/1/projects/1/tasks').set('Authorization', auth(1)).send(baseTask);
  const unsupported = await request(context.app)
    .post('/api/workspaces/1/projects/1/tasks/1/attachments')
    .set('Authorization', auth(3))
    .attach('file', Buffer.from('not allowed'), { filename: 'script.exe', contentType: 'application/octet-stream' });
  assert.equal(unsupported.status, 422);
  assert.equal(unsupported.body.code, 'INVALID_FILE_TYPE');

  const tooLarge = await request(context.app)
    .post('/api/workspaces/1/projects/1/tasks/1/attachments')
    .set('Authorization', auth(3))
    .attach('file', Buffer.alloc(10 * 1024 * 1024 + 1), { filename: 'large.txt', contentType: 'text/plain' });
  assert.equal(tooLarge.status, 413);
  assert.equal(tooLarge.body.code, 'FILE_TOO_LARGE');
});

test('rejects a mismatched attachment MIME/content pair', async () => {
  const context = setup();
  await request(context.app).post('/api/workspaces/1/projects/1/tasks').set('Authorization', auth(1)).send(baseTask);
  const rejected = await request(context.app)
    .post('/api/workspaces/1/projects/1/tasks/1/attachments')
    .set('Authorization', auth(3))
    .attach('file', Buffer.from('%PDF-not-a-real-image'), { filename: 'bad.png', contentType: 'image/png' });
  assert.equal(rejected.status, 422);
  assert.equal(rejected.body.code, 'INVALID_FILE_TYPE');
});
