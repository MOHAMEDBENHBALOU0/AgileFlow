const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { createApp } = require('../src/app');
const { createWorkspaceService } = require('../src/services/workspaceService');
const { env } = require('../src/config/env');
const fs = require('fs');
const path = require('path');
const { imageDirectory } = require('../src/config/imageUpload');

function createFakeWorkspaceRepository() {
  const state = { users: [], workspaces: [], members: [], codes: [], requests: [], nextWorkspace: 1, nextCode: 1, nextRequest: 1 };
  let queue = Promise.resolve();
  const now = () => new Date('2026-01-01T00:00:00.000Z');
  const repository = {
    addUser(user) { state.users.push({ id: user.id, full_name: user.fullName, email: user.email }); },
    async findMembership(workspaceId, userId) { return state.members.find((item) => item.workspace_id === Number(workspaceId) && item.user_id === Number(userId)) || null; },
    async lockUser(userId) { return state.users.find((user) => user.id === Number(userId)) || null; },
    async lockWorkspace(workspaceId) { return state.workspaces.find((workspace) => workspace.id === Number(workspaceId)) || null; },
    async countUserMemberships(userId) { return state.members.filter((item) => item.user_id === Number(userId)).length; },
    async createWorkspace(input) {
      const workspace = { id: state.nextWorkspace++, name: input.name, description: input.description, image_url: input.imageUrl, created_by: input.createdBy, created_at: now(), updated_at: now() };
      state.workspaces.push(workspace);
      return workspace.id;
    },
    async addMember(input) { state.members.push({ workspace_id: Number(input.workspaceId), user_id: Number(input.userId), role: input.role, joined_at: now() }); },
    async listUserWorkspaces(userId) {
      return state.members.filter((member) => member.user_id === Number(userId)).map((member) => {
        const workspace = state.workspaces.find((item) => item.id === member.workspace_id);
        return { ...workspace, role: member.role, member_count: state.members.filter((item) => item.workspace_id === workspace.id).length };
      });
    },
    async getWorkspace(workspaceId) {
      const workspace = state.workspaces.find((item) => item.id === Number(workspaceId));
      return workspace ? { ...workspace, member_count: state.members.filter((item) => item.workspace_id === workspace.id).length } : null;
    },
    async updateWorkspace({ workspaceId, name, imageUrl }) {
      const workspace = state.workspaces.find((item) => item.id === Number(workspaceId));
      if (name !== undefined) workspace.name = name;
      if (imageUrl !== undefined) workspace.image_url = imageUrl;
    },
    async listMembers(workspaceId) {
      return state.members.filter((member) => member.workspace_id === Number(workspaceId)).map((member) => ({ ...member, ...state.users.find((user) => user.id === member.user_id) }));
    },
    async updateMemberRole({ workspaceId, userId, role }) { state.members.find((item) => item.workspace_id === Number(workspaceId) && item.user_id === Number(userId)).role = role; },
    async removeMember({ workspaceId, userId }) { const index = state.members.findIndex((item) => item.workspace_id === Number(workspaceId) && item.user_id === Number(userId)); if (index >= 0) state.members.splice(index, 1); },
    async listWorkspaceAssets(workspaceId) { return { imageUrls: [], storageKeys: [], memberIds: state.members.filter((item) => item.workspace_id === Number(workspaceId)).map((item) => item.user_id) }; },
    async deleteWorkspace(workspaceId) { const index = state.workspaces.findIndex((item) => item.id === Number(workspaceId)); if (index < 0) return 0; state.workspaces.splice(index, 1); state.members = state.members.filter((item) => item.workspace_id !== Number(workspaceId)); state.codes = state.codes.filter((item) => item.workspace_id !== Number(workspaceId)); return 1; },
    async createJoinCode(input) { const code = { id: state.nextCode++, workspace_id: Number(input.workspaceId), created_by: input.createdBy, code_hash: input.codeHash, expires_at: input.expiresAt, revoked_at: null, max_uses: input.maxUses, usage_count: 0, is_active: true, created_at: now() }; state.codes.push(code); return code.id; },
    async listJoinCodes(workspaceId) { return state.codes.filter((item) => item.workspace_id === Number(workspaceId)); },
    async findJoinCodeByIdForUpdate(id) { return state.codes.find((item) => item.id === Number(id)) || null; },
    async findJoinCodeByHashForUpdate(hash) { return state.codes.find((item) => item.code_hash === hash) || null; },
    async updateJoinCode(input) { const code = state.codes.find((item) => item.id === Number(input.joinCodeId)); if (input.codeHash) code.code_hash = input.codeHash; code.expires_at = input.expiresAt; code.max_uses = input.maxUses; code.is_active = input.isActive; code.revoked_at = input.isActive ? null : now(); if (input.usageCount !== undefined) code.usage_count = input.usageCount; },
    async findPendingJoinRequest(workspaceId, userId) { return state.requests.find((item) => item.workspace_id === Number(workspaceId) && item.user_id === Number(userId) && item.status === 'Pending') || null; },
    async createJoinRequest(input) { const item = { id: state.nextRequest++, workspace_id: Number(input.workspaceId), user_id: Number(input.userId), join_code_id: input.joinCodeId, status: 'Pending', created_at: now() }; state.requests.push(item); return item.id; },
    async incrementJoinCodeUsage(id) { state.codes.find((item) => item.id === Number(id)).usage_count += 1; },
    async listPendingJoinRequests(workspaceId) { return state.requests.filter((item) => item.workspace_id === Number(workspaceId) && item.status === 'Pending').map((item) => { const user = state.users.find((candidate) => candidate.id === item.user_id); return { ...item, full_name: user.full_name, email: user.email }; }); },
    async findJoinRequestForUpdate(id) { return state.requests.find((item) => item.id === Number(id)) || null; },
    async removeEarlierDecision({ workspaceId, userId, status, requestId }) { state.requests = state.requests.filter((item) => item.id === Number(requestId) || item.workspace_id !== Number(workspaceId) || item.user_id !== Number(userId) || item.status !== status); },
    async updateJoinRequest({ requestId, status, reviewedBy, reviewedAt }) { const item = state.requests.find((request) => request.id === Number(requestId)); if (state.requests.some((other) => other !== item && other.workspace_id === item.workspace_id && other.user_id === item.user_id && other.status === status)) throw Object.assign(new Error('Duplicate entry'), { code: 'ER_DUP_ENTRY' }); item.status = status; item.reviewed_by = reviewedBy; item.reviewed_at = reviewedAt; },
    async transferOwnership({ workspaceId, currentOwnerId, newOwnerId }) { state.members.find((item) => item.workspace_id === Number(workspaceId) && item.user_id === Number(currentOwnerId)).role = 'Admin'; state.members.find((item) => item.workspace_id === Number(workspaceId) && item.user_id === Number(newOwnerId)).role = 'Owner'; },
    async transaction(work) { const run = queue.then(() => work(repository)); queue = run.catch(() => {}); return run; }
  };
  return { repository, state };
}

function setup() {
  const fake = createFakeWorkspaceRepository();
  [1, 2, 3, 4, 5, 6, 7].forEach((id) => fake.repository.addUser({ id, fullName: `User ${id}`, email: `user${id}@example.com` }));
  let current = new Date('2026-01-01T00:00:00.000Z');
  const service = createWorkspaceService({ repository: fake.repository, clock: () => current });
  return { ...fake, service, setNow: (value) => { current = new Date(value); }, app: createApp({ workspaceService: service, workspaceRepository: fake.repository }) };
}

function auth(userId) {
  return `Bearer ${jwt.sign({ userId }, env.jwt.secret, { expiresIn: '1h' })}`;
}

test('creates, lists, protects and enforces the five-workspace limit', async () => {
  const context = setup();
  assert.equal((await request(context.app).post('/api/workspaces').set('Authorization', auth(1)).send({ name: 'Private' })).status, 201);
  assert.equal((await request(context.app).get('/api/workspaces').set('Authorization', auth(1))).body.workspaces.length, 1);
  assert.equal((await request(context.app).get('/api/workspaces')).status, 401);
  for (let index = 0; index < 4; index += 1) await context.service.createWorkspace(1, { name: `Workspace ${index}` });
  const sixth = await context.service.createWorkspace(1, { name: 'Workspace Six' }).catch((error) => error);
  assert.equal(sixth.code, 'WORKSPACE_LIMIT_REACHED');
  const workspace = await context.service.createWorkspace(2, { name: 'Shared' });
  const workspaceId = workspace.workspace.id;
  context.repository.addMember({ workspaceId, userId: 3, role: 'Member' });
  assert.equal((await request(context.app).patch(`/api/workspaces/${workspaceId}`).set('Authorization', auth(3)).send({ name: 'Nope' })).status, 403);
  assert.equal((await request(context.app).patch(`/api/workspaces/${workspaceId}`).set('Authorization', auth(2)).send({ name: 'Updated' })).status, 200);
});

test('persists a validated workspace image through the upload service', async () => {
  const context = setup();
  const workspace = await context.service.createWorkspace(1, { name: 'Images' });
  const filePath = path.join(imageDirectory, 'test-workspace.png');
  await fs.promises.writeFile(filePath, Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const result = await context.service.uploadWorkspaceImage(workspace.workspace.id, { path: filePath, filename: 'stored.png', originalname: 'avatar.png' });
  assert.equal(result.workspace.imageUrl, '/media/images/stored.png');
  assert.equal((await context.repository.getWorkspace(workspace.workspace.id)).image_url, '/media/images/stored.png');
  await fs.promises.unlink(filePath).catch(() => {});
});

test('creates join requests, tracks max uses, expires codes and accepts requests', async () => {
  const context = setup();
  const workspace = await context.service.createWorkspace(1, { name: 'Joinable' });
  const workspaceId = workspace.workspace.id;
  const codeResponse = await context.service.createJoinCode(workspaceId, 1, { maxUses: 1, expiresAt: '2026-02-01T00:00:00.000Z' });
  assert.equal(codeResponse.usageCount, 0);
  const submitted = await context.service.submitJoinRequest(2, codeResponse.joinCode);
  assert.equal(submitted.workspaceId, workspaceId);
  const exhausted = await context.service.submitJoinRequest(3, codeResponse.joinCode).catch((error) => error);
  assert.equal(exhausted.code, 'INVALID_JOIN_CODE');
  const requests = await context.service.listJoinRequests(workspaceId);
  assert.equal(requests.requests.length, 1);
  assert.equal((await context.service.decideJoinRequest(workspaceId, requests.requests[0].id, 1, 'Approved')).message, 'Join request accepted');
  assert.equal((await context.repository.findMembership(workspaceId, 2)).role, 'Member');
  const expiredCode = await context.service.createJoinCode(workspaceId, 1, { maxUses: 3, expiresAt: '2026-02-01T00:00:00.000Z' });
  context.setNow('2026-03-01T00:00:00.000Z');
  assert.equal((await context.service.submitJoinRequest(4, expiredCode.joinCode).catch((error) => error)).code, 'INVALID_JOIN_CODE');
});

test('enforces owner-only administration, transfer, leaving and deletion', async () => {
  const context = setup();
  const workspace = await context.service.createWorkspace(1, { name: 'Administration' });
  const workspaceId = workspace.workspace.id;
  context.repository.addMember({ workspaceId, userId: 2, role: 'Member' });
  assert.equal((await request(context.app).patch(`/api/workspaces/${workspaceId}/members/2/role`).set('Authorization', auth(2)).send({ role: 'Admin' })).status, 403);
  assert.equal((await context.service.updateMemberRole(workspaceId, 2, 'Admin')).message, 'Member role updated');
  assert.equal((await context.service.leaveWorkspace(workspaceId, 1).catch((error) => error)).code, 'OWNERSHIP_TRANSFER_REQUIRED');
  assert.equal((await context.service.transferOwnership(workspaceId, 1, 2)).message, 'Workspace ownership transferred');
  assert.equal((await context.service.leaveWorkspace(workspaceId, 1)).message, 'You left the workspace');
  assert.equal((await context.service.deleteWorkspace(workspaceId, 1).catch((error) => error)).code, 'INSUFFICIENT_ROLE');
  assert.equal((await context.service.deleteWorkspace(workspaceId, 2)).message, 'Workspace permanently deleted');
  assert.equal((await context.service.getWorkspace(workspaceId).catch((error) => error)).code, 'WORKSPACE_NOT_FOUND');
});

test('lets an Admin but not a Member delete a workspace, and tells the members', async () => {
  const context = setup();
  const events = [];
  const service = createWorkspaceService({ repository: context.repository, realtime: (event) => events.push(event) });
  const app = createApp({ workspaceService: service, workspaceRepository: context.repository });
  const { workspace } = await service.createWorkspace(1, { name: 'Shared' });
  context.repository.addMember({ workspaceId: workspace.id, userId: 2, role: 'Admin' });
  context.repository.addMember({ workspaceId: workspace.id, userId: 3, role: 'Member' });
  assert.equal((await request(app).delete(`/api/workspaces/${workspace.id}`)).status, 401);
  assert.equal((await request(app).delete(`/api/workspaces/${workspace.id}`).set('Authorization', auth(3))).status, 403);
  assert.equal((await request(app).delete(`/api/workspaces/${workspace.id}`).set('Authorization', auth(4))).status, 404);
  assert.equal(events.length, 0);
  assert.equal((await request(app).delete(`/api/workspaces/${workspace.id}`).set('Authorization', auth(2))).status, 200);
  assert.deepEqual(events, [{ type: 'workspace:deleted', workspaceId: workspace.id, deletedBy: 2, memberIds: [1, 2, 3] }]);
});

test('returns the new code when a join code is renewed', async () => {
  const context = setup();
  const { workspace } = await context.service.createWorkspace(1, { name: 'Codes' });
  const code = await context.service.createJoinCode(workspace.id, 1, { maxUses: 1 });
  const renewed = await context.service.renewJoinCode(workspace.id, code.id, {});
  assert.ok(renewed.joinCode && renewed.joinCode !== code.joinCode);
});

test('refuses and accepts the same person repeatedly, and answers repeated decisions with 409', async () => {
  const context = setup();
  const { workspace } = await context.service.createWorkspace(1, { name: 'Again' });
  const { joinCode } = await context.service.createJoinCode(workspace.id, 1, { maxUses: 10 });
  const submit = () => request(context.app).post('/api/workspaces/join-requests').set('Authorization', auth(2)).send({ joinCode });
  const decide = (id, decision) => request(context.app).post(`/api/workspaces/${workspace.id}/join-requests/${id}/decision`).set('Authorization', auth(1)).send({ decision });
  for (const decision of ['Rejected', 'Rejected', 'Approved', 'Approved']) {
    assert.equal((await submit()).status, 201);
    assert.equal((await submit()).body.code, 'REQUEST_ALREADY_PENDING');
    const [pending] = (await context.service.listJoinRequests(workspace.id)).requests;
    assert.equal((await decide(pending.id, decision)).status, 200, decision);
    for (const repeated of ['Approved', 'Rejected']) {
      const response = await decide(pending.id, repeated);
      assert.deepEqual([response.status, response.body.code], [409, 'REQUEST_ALREADY_DECIDED']);
    }
    const memberships = context.state.members.filter((item) => item.user_id === 2);
    assert.deepEqual(memberships.map((item) => item.role), decision === 'Approved' ? ['Member'] : []);
    if (decision === 'Approved') assert.equal((await request(context.app).delete(`/api/workspaces/${workspace.id}/members/2`).set('Authorization', auth(1))).status, 200);
  }
});

test('announces a removal and a departure, but not a refused one', async () => {
  const context = setup();
  const events = [];
  const service = createWorkspaceService({ repository: context.repository, realtime: (event) => { events.push(event); throw new Error('socket server down'); } });
  const { workspace } = await service.createWorkspace(1, { name: 'Shared' });
  for (const userId of [2, 3]) context.repository.addMember({ workspaceId: workspace.id, userId, role: 'Member' });
  assert.equal((await service.removeMember(workspace.id, { role: 'Owner' }, 1).catch((error) => error)).code, 'OWNER_ROLE_PROTECTED');
  assert.equal((await service.leaveWorkspace(workspace.id, 1).catch((error) => error)).code, 'OWNERSHIP_TRANSFER_REQUIRED');
  assert.deepEqual(events, []);
  assert.equal((await service.removeMember(workspace.id, { role: 'Owner' }, 2)).message, 'Member removed');
  assert.equal((await service.leaveWorkspace(workspace.id, 3)).message, 'You left the workspace');
  assert.deepEqual(events, [2, 3].map((userId) => ({ type: 'workspace:member_removed', workspaceId: workspace.id, userId })));
});
