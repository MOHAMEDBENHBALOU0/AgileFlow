const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const { createProjectService } = require('../src/services/projectService');
const { createProjectRepository } = require('../src/models/projectModel');
const { env } = require('../src/config/env');
const fs = require('fs');
const path = require('path');
const { imageDirectory } = require('../src/config/imageUpload');

function setup() {
  const state = { workspaces: [{ id: 1 }], members: new Map([[1, 'Owner'], [2, 'Admin'], [3, 'Member']]), project: null, tasks: [], nextProject: 1 };
  const row = () => state.project && ({ ...state.project, task_count: state.tasks.length, completed_task_count: state.tasks.filter((task) => task.status === 'Done').length });
  const repository = {
    async findMembership(workspaceId, userId) { return Number(workspaceId) === 1 && state.members.has(Number(userId)) ? { workspace_id: 1, user_id: Number(userId), role: state.members.get(Number(userId)) } : null; },
    async lockWorkspace(id) { return state.workspaces.find((workspace) => workspace.id === Number(id)) || null; },
    async findProjectByWorkspace(id) { return state.project && state.project.workspace_id === Number(id) ? row() : null; },
    async findProjectById(projectId, workspaceId) { return state.project && state.project.id === Number(projectId) && state.project.workspace_id === Number(workspaceId) ? row() : null; },
    async createProject(input) { state.project = { id: state.nextProject++, workspace_id: Number(input.workspaceId), name: input.name, description: input.description || null, image_url: input.image || null, start_date: input.startDate, deadline: input.deadline || null, status: input.status || 'Active', priority: input.priority || 'Medium', created_by: input.createdBy, created_at: new Date('2026-01-01'), updated_at: new Date('2026-01-01') }; return state.project.id; },
    async updateProject({ fields }) { Object.entries(fields).forEach(([key, value]) => { const column = { image: 'image_url', startDate: 'start_date' }[key] || key; state.project[column] = value; }); },
    async transaction(work) { return work(repository); }
  };
  const projectService = createProjectService({ repository });
  return { state, service: projectService, app: createApp({ projectService, workspaceRepository: repository }) };
}

function auth(userId) { return `Bearer ${jwt.sign({ userId }, env.jwt.secret, { expiresIn: '1h' })}`; }
const validProject = { name: 'Mobile Release', description: 'Release project', image: '', start_date: '2026-01-15', deadline: '2026-06-30', status: 'active', priority: 'high' };

test('creates, lists, details and prevents a second project', async () => {
  const context = setup();
  const created = await request(context.app).post('/api/workspaces/1/projects').set('Authorization', auth(1)).send(validProject);
  assert.equal(created.status, 201);
  assert.equal(created.body.project.progress, 0);
  assert.equal((await request(context.app).get('/api/workspaces/1/projects').set('Authorization', auth(3))).body.projects.length, 1);
  assert.equal((await request(context.app).get('/api/workspaces/1/projects/1').set('Authorization', auth(3))).body.project.name, 'Mobile Release');
  const duplicate = await request(context.app).post('/api/workspaces/1/projects').set('Authorization', auth(1)).send(validProject);
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.body.code, 'PROJECT_ALREADY_EXISTS');
});

test('persists a validated project image through the upload service', async () => {
  const context = setup();
  await request(context.app).post('/api/workspaces/1/projects').set('Authorization', auth(1)).send(validProject);
  const filePath = path.join(imageDirectory, 'test-project.jpg');
  await fs.promises.writeFile(filePath, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
  const result = await context.service.uploadProjectImage(1, 1, { path: filePath, filename: 'stored.jpg', originalname: 'avatar.jpg' });
  assert.equal(result.project.image, '/media/images/stored.jpg');
  await fs.promises.unlink(filePath).catch(() => {});
});

test('persists and returns the deadline on create and details', async () => {
  const context = setup();
  const created = await request(context.app)
    .post('/api/workspaces/1/projects')
    .set('Authorization', auth(1))
    .send({ name: 'Deadline Project', start_date: '2026-12-15', deadline: '2027-03-15' });

  assert.equal(created.status, 201);
  assert.equal(created.body.project.deadline, '2027-03-15');

  const details = await request(context.app)
    .get('/api/workspaces/1/projects/1')
    .set('Authorization', auth(3));
  assert.equal(details.body.project.deadline, '2027-03-15');
});

test('creates a project when optional fields are omitted and applies schema defaults', async () => {
  const context = setup();
  const response = await request(context.app)
    .post('/api/workspaces/1/projects')
    .set('Authorization', auth(1))
    .send({ name: 'Defaults Project', start_date: '2026-12-15' });

  assert.equal(response.status, 201);
  assert.equal(response.body.project.description, null);
  assert.equal(response.body.project.image, null);
  assert.equal(response.body.project.deadline, null);
  assert.equal(response.body.project.status, 'active');
  assert.equal(response.body.project.priority, 'medium');
});

test('repository receives no undefined SQL bind parameters for a defaulted create', async () => {
  let captured;
  const repository = createProjectRepository({
    async execute(sql, params) {
      captured = { sql, params };
      return [{ insertId: 42 }];
    }
  });

  await repository.createProject({
    workspaceId: 1,
    name: 'SQL Defaults',
    description: null,
    image: null,
    startDate: '2026-12-15',
    deadline: null,
    status: 'Active',
    priority: 'Medium',
    createdBy: 1
  });

  assert.equal(captured.params.includes(undefined), false);
  assert.deepEqual(captured.params, [1, 'SQL Defaults', null, null, '2026-12-15', null, 'Active', 'Medium', 1]);
});

test('enforces owner/admin updates and member read-only access', async () => {
  const context = setup();
  await request(context.app).post('/api/workspaces/1/projects').set('Authorization', auth(1)).send(validProject);
  assert.equal((await request(context.app).patch('/api/workspaces/1/projects/1').set('Authorization', auth(3)).send({ name: 'Nope' })).status, 403);
  const updated = await request(context.app).patch('/api/workspaces/1/projects/1').set('Authorization', auth(2)).send({ name: 'Updated', status: 'on_hold', priority: 'low' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.project.status, 'on_hold');
  assert.equal(updated.body.project.priority, 'low');
});

test('updates and clears an optional deadline', async () => {
  const context = setup();
  await request(context.app)
    .post('/api/workspaces/1/projects')
    .set('Authorization', auth(1))
    .send({ name: 'Deadline Update', start_date: '2026-12-15' });

  const updated = await request(context.app)
    .patch('/api/workspaces/1/projects/1')
    .set('Authorization', auth(1))
    .send({ deadline: '2027-03-15' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.project.deadline, '2027-03-15');

  const cleared = await request(context.app)
    .patch('/api/workspaces/1/projects/1')
    .set('Authorization', auth(1))
    .send({ deadline: null });
  assert.equal(cleared.status, 200);
  assert.equal(cleared.body.project.deadline, null);
});

test('rejects invalid fields and keeps progress calculated from tasks', async () => {
  const context = setup();
  const invalid = await request(context.app).post('/api/workspaces/1/projects').set('Authorization', auth(1)).send({ ...validProject, deadline: '2026-01-01', progress: 80 });
  assert.equal(invalid.status, 422);
  assert.equal(invalid.body.code, 'PROGRESS_READ_ONLY');
  await request(context.app).post('/api/workspaces/1/projects').set('Authorization', auth(1)).send(validProject);
  context.state.tasks.push({ status: 'Done' }, { status: 'In Progress' }, { status: 'Done' });
  const details = await request(context.app).get('/api/workspaces/1/projects/1').set('Authorization', auth(3));
  assert.equal(details.body.project.progress, 67);
  const manual = await request(context.app).patch('/api/workspaces/1/projects/1').set('Authorization', auth(1)).send({ progress: 100 });
  assert.equal(manual.status, 422);
});

test('protects workspace authorization and validates dates', async () => {
  const context = setup();
  assert.equal((await request(context.app).get('/api/workspaces/999/projects').set('Authorization', auth(1))).status, 404);
  const invalid = await request(context.app).post('/api/workspaces/1/projects').set('Authorization', auth(1)).send({ ...validProject, start_date: '2026-02-30' });
  assert.equal(invalid.status, 422);
});
