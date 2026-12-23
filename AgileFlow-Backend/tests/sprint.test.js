const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const { createSprintService } = require('../src/services/sprintService');
const { env } = require('../src/config/env');
const { buildBurndown, buildVelocity } = require('../src/utils/scrumStatistics');

function setup() {
  const state = {
    project: { id: 1, workspace_id: 1 },
    members: new Map([[1, 'Owner'], [2, 'Admin'], [3, 'Member']]),
    sprints: [], tasks: [
      { id: 1, project_id: 1, title: 'Existing task', description: null, priority: 'Medium', status: 'To Do', assignee_id: 3, start_date: '2026-12-15', deadline: null },
      { id: 2, project_id: 1, title: 'Done task', description: null, priority: 'High', status: 'Done', assignee_id: 3, start_date: '2026-12-15', deadline: null },
      { id: 9, project_id: 99, title: 'Other project task', status: 'To Do', assignee_id: 3 }
    ],
    sprintTasks: [], nextSprint: 1
  };
  let queue = Promise.resolve();
  function sprintRow(sprint) {
    const linked = state.sprintTasks.filter((item) => item.sprint_id === sprint.id).map((item) => state.tasks.find((task) => task.id === item.task_id)).filter(Boolean);
    return { ...sprint, task_count: sprint.final_task_count ?? linked.length, completed_task_count: sprint.final_done_count ?? linked.filter((task) => task.status === 'Done').length };
  }
  function taskRow(task, link) { return { ...task, assignee_name: 'Member User', assignee_email: 'member@example.com', added_by: link.added_by, added_at: link.created_at }; }
  const repository = {
    async findProject(projectId, workspaceId) { return Number(projectId) === 1 && Number(workspaceId) === 1 ? state.project : null; },
    async findMembership(workspaceId, userId) { const role = Number(workspaceId) === 1 ? state.members.get(Number(userId)) : null; return role ? { workspace_id: 1, user_id: Number(userId), role } : null; },
    async findSprint(sprintId, projectId, workspaceId) { const sprint = state.sprints.find((item) => item.id === Number(sprintId) && item.project_id === Number(projectId) && Number(workspaceId) === 1); return sprint ? sprintRow(sprint) : null; },
    async listSprints(projectId, workspaceId) { return state.sprints.filter((item) => item.project_id === Number(projectId) && Number(workspaceId) === 1).map(sprintRow); },
    async findActiveSprintForUpdate(projectId) { const sprint = state.sprints.find((item) => item.project_id === Number(projectId) && item.status === 'Active'); return sprint ? { id: sprint.id } : null; },
    async createSprint(input) { const sprint = { id: state.nextSprint++, project_id: Number(input.projectId), name: input.name, goal: input.goal, start_date: input.startDate, end_date: input.endDate, duration_weeks: input.durationWeeks, status: input.status, retrospective_note: input.retrospectiveNote, created_by: input.createdBy, created_at: new Date(), updated_at: new Date() }; state.sprints.push(sprint); return sprint.id; },
    async updateSprint({ sprintId, fields }) { const sprint = state.sprints.find((item) => item.id === Number(sprintId)); Object.entries(fields).filter(([, value]) => value !== undefined).forEach(([key, value]) => { const column = { startDate: 'start_date', endDate: 'end_date', durationWeeks: 'duration_weeks', retrospectiveNote: 'retrospective_note' }[key] || key; sprint[column] = value; }); return 1; },
    async deleteSprint(sprintId) { state.sprints = state.sprints.filter((item) => item.id !== Number(sprintId)); state.sprintTasks = state.sprintTasks.filter((item) => item.sprint_id !== Number(sprintId)); return 1; },
    async listSprintTasks(sprintId, projectId, workspaceId) { return state.sprintTasks.filter((link) => link.sprint_id === Number(sprintId)).map((link) => state.tasks.find((task) => task.id === link.task_id)).filter((task) => task && task.project_id === Number(projectId) && Number(workspaceId) === 1).map((task, index) => taskRow(task, state.sprintTasks.find((link) => link.task_id === task.id) || { added_by: null, created_at: null })); },
    async findTask(taskId, projectId) { return state.tasks.find((task) => task.id === Number(taskId) && task.project_id === Number(projectId)) || null; },
    async findSprintTask(taskId) { const link = state.sprintTasks.find((item) => item.task_id === Number(taskId)); return link ? { ...link, sprint_status: state.sprints.find((item) => item.id === link.sprint_id).status } : null; },
    async completeSprint({ sprintId, taskCount, doneCount }) { Object.assign(state.sprints.find((item) => item.id === Number(sprintId)), { status: 'Completed', completed_at: new Date(), final_task_count: taskCount, final_done_count: doneCount }); state.sprintTasks = state.sprintTasks.filter((link) => link.sprint_id !== Number(sprintId) || state.tasks.find((task) => task.id === link.task_id).status === 'Done'); },
    async currentDate() { return '2026-12-20'; },
    async listCompletionDays() { return ['2026-12-16']; },
    async listMemberProgress() { return [{ id: 3, full_name: 'Member User', avatar_url: null, task_count: '3', completed_task_count: '1', active_task_count: '1' }, { id: 2, full_name: 'Admin User', avatar_url: null, task_count: 0, completed_task_count: 0, active_task_count: 0 }]; },
    async addSprintTask({ sprintId, taskId, addedBy }) { state.sprintTasks.push({ sprint_id: Number(sprintId), task_id: Number(taskId), added_by: Number(addedBy), created_at: new Date() }); },
    async removeSprintTask(sprintId, taskId) { const before = state.sprintTasks.length; state.sprintTasks = state.sprintTasks.filter((item) => !(item.sprint_id === Number(sprintId) && item.task_id === Number(taskId))); return before - state.sprintTasks.length; },
    async transaction(work) { const run = queue.then(() => work(repository)); queue = run.catch(() => {}); return run; }
  };
  const service = createSprintService({ repository });
  return { state, app: createApp({ sprintService: service, workspaceRepository: repository }) };
}

function auth(userId) { return `Bearer ${jwt.sign({ userId }, env.jwt.secret, { expiresIn: '1h' })}`; }
const sprint = { name: 'Sprint 1', goal: 'Deliver login', start_date: '2026-12-15', end_date: '2027-01-12', duration_weeks: 4, status: 'Planned' };

test('creates, lists, updates, details, and deletes sprints with permissions', async () => {
  const context = setup();
  const created = await request(context.app).post('/api/workspaces/1/projects/1/sprints').set('Authorization', auth(1)).send(sprint);
  assert.equal(created.status, 201);
  assert.equal(created.body.sprint.status, 'Planned');
  assert.equal((await request(context.app).get('/api/workspaces/1/projects/1/sprints').set('Authorization', auth(3))).body.sprints.length, 1);
  const updated = await request(context.app).patch('/api/workspaces/1/projects/1/sprints/1').set('Authorization', auth(2)).send({ name: 'Updated Sprint', status: 'Active' });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.sprint.name, 'Updated Sprint');
  assert.equal((await request(context.app).get('/api/workspaces/1/projects/1/sprints/1').set('Authorization', auth(3))).body.sprint.status, 'Active');
  assert.equal((await request(context.app).delete('/api/workspaces/1/projects/1/sprints/1').set('Authorization', auth(3))).status, 403);
  assert.equal((await request(context.app).delete('/api/workspaces/1/projects/1/sprints/1').set('Authorization', auth(1))).status, 200);
});

test('allows only one active sprint, including concurrent activation attempts', async () => {
  const context = setup();
  await request(context.app).post('/api/workspaces/1/projects/1/sprints').set('Authorization', auth(1)).send({ ...sprint, name: 'First' });
  await request(context.app).post('/api/workspaces/1/projects/1/sprints').set('Authorization', auth(1)).send({ ...sprint, name: 'Second' });
  const results = await Promise.all([
    request(context.app).patch('/api/workspaces/1/projects/1/sprints/1').set('Authorization', auth(1)).send({ status: 'Active' }),
    request(context.app).patch('/api/workspaces/1/projects/1/sprints/2').set('Authorization', auth(1)).send({ status: 'Active' })
  ]);
  assert.equal(results.filter((result) => result.status === 200).length, 1);
  assert.equal(results.filter((result) => result.status === 409).length, 1);
  assert.equal(context.state.sprints.filter((item) => item.status === 'Active').length, 1);
});

test('adds existing project tasks, rejects mismatches and duplicate sprint assignment', async () => {
  const context = setup();
  await request(context.app).post('/api/workspaces/1/projects/1/sprints').set('Authorization', auth(1)).send(sprint);
  assert.equal((await request(context.app).post('/api/workspaces/1/projects/1/sprints/1/tasks/1').set('Authorization', auth(2))).status, 200);
  assert.equal((await request(context.app).post('/api/workspaces/1/projects/1/sprints/1/tasks/1').set('Authorization', auth(2))).status, 409);
  assert.equal((await request(context.app).post('/api/workspaces/1/projects/1/sprints/1/tasks/9').set('Authorization', auth(2))).status, 404);
  assert.equal((await request(context.app).get('/api/workspaces/1/projects/1/sprints/1/tasks').set('Authorization', auth(3))).body.tasks[0].id, 1);
  assert.equal((await request(context.app).delete('/api/workspaces/1/projects/1/sprints/1/tasks/1').set('Authorization', auth(3))).status, 403);
  assert.equal((await request(context.app).delete('/api/workspaces/1/projects/1/sprints/1/tasks/1').set('Authorization', auth(1))).status, 200);
});

test('groups the same task records on the board and calculates review progress', async () => {
  const context = setup();
  await request(context.app).post('/api/workspaces/1/projects/1/sprints').set('Authorization', auth(1)).send(sprint);
  await request(context.app).post('/api/workspaces/1/projects/1/sprints/1/tasks/1').set('Authorization', auth(1));
  await request(context.app).post('/api/workspaces/1/projects/1/sprints/1/tasks/2').set('Authorization', auth(1));
  const board = await request(context.app).get('/api/workspaces/1/projects/1/sprints/1/board').set('Authorization', auth(3));
  assert.equal(board.body.board['To Do'][0].id, 1);
  assert.equal(board.body.board.Done[0].id, 2);
  const review = await request(context.app).get('/api/workspaces/1/projects/1/sprints/1/review').set('Authorization', auth(3));
  assert.deepEqual(review.body.review, { sprintId: 1, total_tasks: 2, completed_tasks: 1, remaining_tasks: 1, progress_percentage: 50, retrospective_note: null });
  context.state.tasks.find((task) => task.id === 1).status = 'Done';
  const synchronized = await request(context.app).get('/api/workspaces/1/projects/1/sprints/1/board').set('Authorization', auth(3));
  assert.equal(synchronized.body.board.Done.length, 2);
});

test('supports retrospective create, read, update, clear, and permissions', async () => {
  const context = setup();
  await request(context.app).post('/api/workspaces/1/projects/1/sprints').set('Authorization', auth(1)).send(sprint);
  assert.equal((await request(context.app).patch('/api/workspaces/1/projects/1/sprints/1/retrospective').set('Authorization', auth(3)).send({ retrospective_note: 'No' })).status, 403);
  const saved = await request(context.app).patch('/api/workspaces/1/projects/1/sprints/1/retrospective').set('Authorization', auth(2)).send({ retrospective_note: 'Keep the review focused.' });
  assert.equal(saved.body.sprint.retrospective_note, 'Keep the review focused.');
  assert.equal((await request(context.app).get('/api/workspaces/1/projects/1/sprints/1').set('Authorization', auth(3))).body.sprint.retrospective_note, 'Keep the review focused.');
  assert.equal((await request(context.app).get('/api/workspaces/1/projects/1/sprints/1/review').set('Authorization', auth(3))).body.review.retrospective_note, 'Keep the review focused.');
  const cleared = await request(context.app).patch('/api/workspaces/1/projects/1/sprints/1/retrospective').set('Authorization', auth(1)).send({ retrospective_note: null });
  assert.equal(cleared.body.sprint.retrospective_note, null);
  const clearedWithEmptyString = await request(context.app).patch('/api/workspaces/1/projects/1/sprints/1/retrospective').set('Authorization', auth(1)).send({ retrospective_note: '' });
  assert.equal(clearedWithEmptyString.body.sprint.retrospective_note, null);
});

test('rejects invalid sprint input and empty sprint review reports zero', async () => {
  const context = setup();
  assert.equal((await request(context.app).post('/api/workspaces/1/projects/1/sprints').set('Authorization', auth(1)).send({ ...sprint, duration_weeks: 5 })).status, 422);
  assert.equal((await request(context.app).post('/api/workspaces/1/projects/1/sprints').set('Authorization', auth(1)).send({ ...sprint, end_date: '2026-01-01' })).status, 422);
  await request(context.app).post('/api/workspaces/1/projects/1/sprints').set('Authorization', auth(1)).send(sprint);
  const review = await request(context.app).get('/api/workspaces/1/projects/1/sprints/1/review').set('Authorization', auth(3));
  assert.equal(review.body.review.progress_percentage, 0);
  assert.equal(review.body.review.total_tasks, 0);
});

test('completing a sprint keeps its result, frees unfinished tasks and lets the next sprint start', async () => {
  const context = setup();
  const as = (userId, method, url, body) => request(context.app)[method](`/api/workspaces/1/projects/1${url}`).set('Authorization', auth(userId)).send(body);
  await as(1, 'post', '/sprints', { ...sprint, status: 'Active' });
  await as(1, 'post', '/sprints/1/tasks/1'); await as(1, 'post', '/sprints/1/tasks/2');
  assert.equal((await as(3, 'patch', '/sprints/1', { status: 'Completed' })).status, 403);
  const done = await as(2, 'patch', '/sprints/1', { status: 'Completed' });
  assert.equal(done.status, 200);
  assert.deepEqual([done.body.sprint.status, done.body.sprint.taskCount, done.body.sprint.completedTaskCount, done.body.sprint.progressPercentage], ['Completed', 2, 1, 50]);
  assert.equal((await as(3, 'get', '/sprints/1/review')).body.review.remaining_tasks, 1);
  assert.deepEqual((await as(3, 'get', '/sprints/1/tasks')).body.tasks.map((task) => task.id), [2]);

  for (const response of [await as(1, 'patch', '/sprints/1', { status: 'Active' }), await as(1, 'patch', '/sprints/1', { status: 'Completed' }), await as(1, 'post', '/sprints/1/tasks/1'), await as(1, 'delete', '/sprints/1/tasks/2')]) {
    assert.deepEqual([response.status, response.body.code], [409, 'SPRINT_COMPLETED']);
  }
  assert.equal((await as(1, 'patch', '/sprints/1/retrospective', { retrospective_note: 'Good' })).status, 200);

  assert.equal((await as(1, 'post', '/sprints', { ...sprint, name: 'Sprint 2', status: 'Active' })).status, 201);
  assert.equal((await as(1, 'post', '/sprints/2/tasks/1')).status, 200);
  assert.equal((await as(1, 'post', '/sprints/2/tasks/2')).status, 409, 'finished work stays with its sprint');
  context.state.tasks.find((task) => task.id === 2).status = 'In Progress';
  assert.equal((await as(1, 'post', '/sprints/2/tasks/2')).status, 200, 'reopened work can be planned again');
  assert.equal((await as(3, 'get', '/sprints/1')).body.sprint.completedTaskCount, 1, 'the old result does not change');
});

test('only an active sprint can be completed, and none can be created completed', async () => {
  const context = setup();
  const send = (method, url, body) => request(context.app)[method](`/api/workspaces/1/projects/1/sprints${url}`).set('Authorization', auth(1)).send(body);
  await send('post', '', sprint);
  assert.equal((await send('patch', '/1', { status: 'Completed' })).body.code, 'SPRINT_NOT_ACTIVE');
  assert.equal((await send('post', '', { ...sprint, status: 'Completed' })).status, 422);
});

test('statistics are readable by members and choose the active sprint first', async () => {
  const context = setup();
  const get = (query = '') => request(context.app).get(`/api/workspaces/1/projects/1/statistics${query}`).set('Authorization', auth(3));
  const empty = (await get()).body.statistics;
  assert.deepEqual([empty.sprint, empty.burndown, empty.velocity], [null, [], { sprints: [], average: 0 }]);
  assert.deepEqual(empty.members.map((item) => [item.name, item.progressPercentage]), [['Member User', 33], ['Admin User', 0]]);
  await request(context.app).post('/api/workspaces/1/projects/1/sprints').set('Authorization', auth(1)).send({ ...sprint, status: 'Active' });
  assert.equal((await get()).body.statistics.sprint.id, 1);
  assert.equal((await get('?sprintId=77')).status, 404);
  assert.equal((await get('?sprintId=x')).status, 422);
  assert.equal((await request(context.app).get('/api/workspaces/1/projects/1/statistics').set('Authorization', auth(9))).status, 404);
});

test('burndown follows finished tasks day by day', () => {
  const base = { start_date: '2026-12-01', end_date: '2026-12-04', task_count: 4 };
  const points = buildBurndown(base, ['2026-12-01', '2026-12-02', '2026-12-02'], '2026-12-02');
  assert.deepEqual(points.map((point) => point.remaining), [4, 3, 1, null, null]);
  assert.deepEqual(points.map((point) => point.ideal), [4, 3, 2, 1, 0]);
  assert.deepEqual(buildBurndown(base, ['2026-11-30', null], '2026-11-30').map((point) => point.remaining), [2, null, null, null, null], 'work done before the start is not counted');
  assert.equal(buildBurndown(base, [], '2026-12-06').length, 7, 'a late sprint stays visible');
  assert.equal(buildBurndown(base, [], '2028-12-06').length, 371, 'but not forever');
  assert.deepEqual(buildBurndown({ ...base, completed_on: '2026-12-02' }, ['2026-12-01'], '2026-12-04').map((point) => point.remaining), [4, 3, 3, null, null], 'it stops when the sprint is completed');
});

test('velocity uses the six latest completed sprints, oldest first', () => {
  const rows = Array.from({ length: 8 }, (_, index) => ({ id: index + 1, name: `S${index + 1}`, status: 'Completed', completed_at: `2026-0${index + 1}-01T00:00:00Z`, task_count: 10, completed_task_count: index + 1 }));
  const velocity = buildVelocity([...rows.reverse(), { id: 9, status: 'Active', task_count: 3, completed_task_count: 3 }]);
  assert.deepEqual(velocity.sprints.map((item) => item.id), [3, 4, 5, 6, 7, 8]);
  assert.equal(velocity.average, 5.5);
});
