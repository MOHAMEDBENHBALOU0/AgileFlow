const { createWorkspaceRepository } = require('../models/workspaceModel');
const { AppError } = require('../utils/appError');
const { createToken, hashToken } = require('../utils/authUtils');
const { removeUnusedAttachments, removeUnusedImages, storeUploadedImage } = require('./fileCleanup');

function isDuplicateError(error) {
  return error && error.code === 'ER_DUP_ENTRY';
}

function publicWorkspace(row) {
  return {
    id: Number(row.id),
    name: row.name,
    description: row.description,
    imageUrl: row.image_url,
    createdBy: Number(row.created_by),
    role: row.role,
    memberCount: row.member_count === undefined ? undefined : Number(row.member_count),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function publicMember(row) {
  return { id: Number(row.id), fullName: row.full_name, email: row.email, avatarUrl: row.avatar_url || null, role: row.role, joinedAt: row.joined_at };
}

function publicJoinCode(row) {
  return {
    id: Number(row.id),
    workspaceId: Number(row.workspace_id),
    createdBy: Number(row.created_by),
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    maxUses: Number(row.max_uses),
    usageCount: Number(row.usage_count),
    isActive: Boolean(row.is_active),
    createdAt: row.created_at
  };
}

function publicRequest(row) {
  return {
    id: Number(row.id),
    workspaceId: Number(row.workspace_id),
    userId: Number(row.user_id),
    joinCodeId: row.join_code_id === null ? null : Number(row.join_code_id),
    status: row.status,
    fullName: row.full_name,
    email: row.email,
    avatarUrl: row.avatar_url || null,
    createdAt: row.created_at
  };
}

function validateName(name) {
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 160) {
    throw new AppError(422, 'Workspace name must be 2 to 160 characters', 'INVALID_WORKSPACE_NAME');
  }
  return name.trim();
}

function validateMaxUses(maxUses) {
  const value = Number(maxUses);
  if (!Number.isInteger(value) || value < 1 || value > 1000000) {
    throw new AppError(422, 'maxUses must be an integer between 1 and 1000000', 'INVALID_MAX_USES');
  }
  return value;
}

function validateExpiry(expiresAt, now) {
  if (expiresAt === null || expiresAt === undefined || expiresAt === '') return null;
  const date = new Date(expiresAt);
  if (Number.isNaN(date.getTime()) || date <= now) throw new AppError(422, 'expiresAt must be a future date', 'INVALID_EXPIRY');
  return date;
}

function codeIsUsable(code, now) {
  return code && Boolean(code.is_active) && !code.revoked_at && (!code.expires_at || new Date(code.expires_at) > now) && Number(code.usage_count) < Number(code.max_uses);
}

function createWorkspaceService({ repository = createWorkspaceRepository(), clock = () => new Date(), notificationService = null, realtime = null } = {}) {
  async function announce(event) {
    if (!realtime) return;
    try { await realtime(event); } catch { /* realtime delivery must not fail the completed change */ }
  }

  // Ends the live connections as well: they were authorized when the person was still a member.
  async function endMembership(workspaceId, userId) {
    await repository.removeMember({ workspaceId, userId });
    await announce({ type: 'workspace:member_removed', workspaceId: Number(workspaceId), userId: Number(userId) });
  }

  async function createWorkspace(userId, input) {
    const name = validateName(input.name);
    const now = clock();
    try {
      const workspaceId = await repository.transaction(async (tx) => {
        const user = await tx.lockUser(userId);
        if (!user) throw new AppError(401, 'Authenticated user was not found', 'USER_NOT_FOUND');
        if (await tx.countUserMemberships(userId) >= 5) throw new AppError(409, 'A user can belong to at most 5 workspaces', 'WORKSPACE_LIMIT_REACHED');
        const id = await tx.createWorkspace({ name, description: input.description || null, imageUrl: input.imageUrl || null, createdBy: userId });
        await tx.addMember({ workspaceId: id, userId, role: 'Owner' });
        return id;
      });
      return { workspace: publicWorkspace({ id: workspaceId, name, description: input.description || null, image_url: input.imageUrl || null, created_by: userId, role: 'Owner', member_count: 1, created_at: now, updated_at: now }) };
    } catch (error) {
      if (isDuplicateError(error)) throw new AppError(409, 'Workspace membership already exists', 'DUPLICATE_MEMBERSHIP');
      throw error;
    }
  }

  async function listWorkspaces(userId) {
    return { workspaces: (await repository.listUserWorkspaces(userId)).map(publicWorkspace) };
  }

  async function getWorkspace(workspaceId) {
    const workspace = await repository.getWorkspace(workspaceId);
    if (!workspace) throw new AppError(404, 'Workspace not found', 'WORKSPACE_NOT_FOUND');
    return { workspace: publicWorkspace(workspace) };
  }

  async function updateWorkspace(workspaceId, input) {
    if (input.name !== undefined) validateName(input.name);
    const current = input.imageUrl === undefined ? null : await repository.getWorkspace(workspaceId);
    await repository.updateWorkspace({ workspaceId, name: input.name === undefined ? undefined : input.name.trim(), imageUrl: input.imageUrl });
    if (current) await removeUnusedImages(repository, [current.image_url]);
    return getWorkspace(workspaceId);
  }

  async function uploadWorkspaceImage(workspaceId, uploadedFile) {
    const { previous, result } = await storeUploadedImage(uploadedFile, async (imageUrl) => {
      const current = await repository.getWorkspace(workspaceId);
      if (!current) throw new AppError(404, 'Workspace not found', 'WORKSPACE_NOT_FOUND');
      await repository.updateWorkspace({ workspaceId, imageUrl });
      return { previous: current.image_url, result: await getWorkspace(workspaceId) };
    });
    await removeUnusedImages(repository, [previous]);
    return result;
  }

  async function listMembers(workspaceId) {
    return { members: (await repository.listMembers(workspaceId)).map(publicMember) };
  }

  async function updateMemberRole(workspaceId, targetUserId, role) {
    if (!['Admin', 'Member'].includes(role)) throw new AppError(422, 'Role must be Admin or Member', 'INVALID_ROLE');
    const target = await repository.findMembership(workspaceId, targetUserId);
    if (!target) throw new AppError(404, 'Workspace member not found', 'MEMBER_NOT_FOUND');
    if (target.role === 'Owner') throw new AppError(409, 'Ownership must be transferred separately', 'OWNER_ROLE_PROTECTED');
    await repository.updateMemberRole({ workspaceId, userId: targetUserId, role });
    return { message: 'Member role updated' };
  }

  async function removeMember(workspaceId, actorMembership, targetUserId) {
    const target = await repository.findMembership(workspaceId, targetUserId);
    if (!target) throw new AppError(404, 'Workspace member not found', 'MEMBER_NOT_FOUND');
    if (target.role === 'Owner') throw new AppError(409, 'Owner cannot be removed', 'OWNER_ROLE_PROTECTED');
    if (actorMembership.role === 'Admin' && target.role !== 'Member') throw new AppError(403, 'Admins can only remove Members', 'INSUFFICIENT_ROLE');
    await endMembership(workspaceId, targetUserId);
    return { message: 'Member removed' };
  }

  async function createJoinCode(workspaceId, userId, input) {
    const maxUses = validateMaxUses(input.maxUses);
    const expiresAt = validateExpiry(input.expiresAt, clock());
    const rawCode = createToken().slice(0, 12).toUpperCase();
    const id = await repository.createJoinCode({ workspaceId, codeHash: hashToken(rawCode), createdBy: userId, expiresAt, maxUses });
    return { joinCode: rawCode, id: Number(id), expiresAt, maxUses, usageCount: 0, isActive: true };
  }

  async function listJoinCodes(workspaceId) {
    return { joinCodes: (await repository.listJoinCodes(workspaceId)).map(publicJoinCode) };
  }

  async function updateJoinCode(workspaceId, joinCodeId, input) {
    return repository.transaction(async (tx) => {
      const current = await tx.findJoinCodeByIdForUpdate(joinCodeId);
      if (!current || Number(current.workspace_id) !== Number(workspaceId)) throw new AppError(404, 'Join Code not found', 'JOIN_CODE_NOT_FOUND');
      const maxUses = input.maxUses === undefined ? Number(current.max_uses) : validateMaxUses(input.maxUses);
      if (maxUses < Number(current.usage_count)) throw new AppError(422, 'maxUses cannot be less than current usage', 'INVALID_MAX_USES');
      const expiresAt = input.expiresAt === undefined ? current.expires_at : validateExpiry(input.expiresAt, clock());
      const isActive = input.isActive === undefined ? Boolean(current.is_active) : Boolean(input.isActive);
      await tx.updateJoinCode({ joinCodeId, expiresAt, maxUses, isActive });
      return { message: 'Join Code updated' };
    });
  }

  async function deactivateJoinCode(workspaceId, joinCodeId) {
    return updateJoinCode(workspaceId, joinCodeId, { isActive: false });
  }

  async function renewJoinCode(workspaceId, joinCodeId, input) {
    const result = await repository.transaction(async (tx) => {
      const current = await tx.findJoinCodeByIdForUpdate(joinCodeId);
      if (!current || Number(current.workspace_id) !== Number(workspaceId)) throw new AppError(404, 'Join Code not found', 'JOIN_CODE_NOT_FOUND');
      const maxUses = input.maxUses === undefined ? Number(current.max_uses) : validateMaxUses(input.maxUses);
      const expiresAt = validateExpiry(input.expiresAt, clock());
      const rawCode = createToken().slice(0, 12).toUpperCase();
      await tx.updateJoinCode({ joinCodeId, codeHash: hashToken(rawCode), expiresAt, maxUses, isActive: true, usageCount: 0 });
      return { joinCode: rawCode, id: Number(joinCodeId), expiresAt, maxUses, usageCount: 0, isActive: true };
    });
    return result;
  }

  async function submitJoinRequest(userId, codeValue) {
    if (typeof codeValue !== 'string' || codeValue.trim().length < 6) throw new AppError(422, 'A valid joinCode is required', 'INVALID_JOIN_CODE');
    return repository.transaction(async (tx) => {
      const code = await tx.findJoinCodeByHashForUpdate(hashToken(codeValue.trim().toUpperCase()));
      if (!code || !codeIsUsable(code, clock())) throw new AppError(400, 'Join Code is invalid, inactive, expired, or exhausted', 'INVALID_JOIN_CODE');
      // Locked before the checks, so two requests sent together cannot both pass them.
      await tx.lockUser(userId);
      const membership = await tx.findMembership(code.workspace_id, userId);
      if (membership) throw new AppError(409, 'You are already a member of this workspace', 'ALREADY_MEMBER');
      if (await tx.findPendingJoinRequest(code.workspace_id, userId)) throw new AppError(409, 'A join request is already pending', 'REQUEST_ALREADY_PENDING');
      await tx.createJoinRequest({ workspaceId: code.workspace_id, userId, joinCodeId: code.id });
      await tx.incrementJoinCodeUsage(code.id);
      return { message: 'Join request submitted and is pending Owner/Admin approval', workspaceId: Number(code.workspace_id) };
    });
  }

  async function listJoinRequests(workspaceId) {
    return { requests: (await repository.listPendingJoinRequests(workspaceId)).map(publicRequest) };
  }

  async function decideJoinRequest(workspaceId, requestId, actorUserId, decision) {
    if (!['Approved', 'Rejected'].includes(decision)) throw new AppError(422, 'Decision must be Approved or Rejected', 'INVALID_DECISION');
    const result = await repository.transaction(async (tx) => {
      const request = await tx.findJoinRequestForUpdate(requestId);
      if (!request || Number(request.workspace_id) !== Number(workspaceId)) throw new AppError(404, 'Join request not found', 'REQUEST_NOT_FOUND');
      if (request.status !== 'Pending') throw new AppError(409, 'Join request has already been decided', 'REQUEST_ALREADY_DECIDED');
      const earlier = { workspaceId, userId: request.user_id, status: decision, requestId };
      if (decision === 'Rejected') {
        await tx.removeEarlierDecision(earlier);
        await tx.updateJoinRequest({ requestId, status: decision, reviewedBy: actorUserId, reviewedAt: clock() });
        return { message: 'Join request rejected', recipientUserId: Number(request.user_id) };
      }
      const user = await tx.lockUser(request.user_id);
      if (!user) throw new AppError(404, 'Requesting user not found', 'USER_NOT_FOUND');
      if (await tx.countUserMemberships(request.user_id) >= 5) throw new AppError(409, 'The user already belongs to 5 workspaces', 'WORKSPACE_LIMIT_REACHED');
      if (await tx.findMembership(workspaceId, request.user_id)) throw new AppError(409, 'User is already a workspace member', 'ALREADY_MEMBER');
      await tx.addMember({ workspaceId, userId: request.user_id, role: 'Member', invitedBy: actorUserId });
      await tx.removeEarlierDecision(earlier);
      await tx.updateJoinRequest({ requestId, status: decision, reviewedBy: actorUserId, reviewedAt: clock() });
      return { message: 'Join request accepted', recipientUserId: Number(request.user_id) };
    });
    if (notificationService) await notificationService.createNotification({ recipientUserId: result.recipientUserId, type: decision === 'Approved' ? 'join_request_accepted' : 'join_request_rejected', title: `Join request ${decision.toLowerCase()}`, message: decision === 'Approved' ? 'Your Workspace join request was accepted.' : 'Your Workspace join request was rejected.', relatedType: 'workspace', relatedId: workspaceId, workspaceId, dedupeKey: `join_request_${decision.toLowerCase()}:${requestId}:${result.recipientUserId}` });
    return { message: result.message };
  }

  async function leaveWorkspace(workspaceId, userId) {
    const membership = await repository.findMembership(workspaceId, userId);
    if (!membership) throw new AppError(404, 'Workspace membership not found', 'MEMBERSHIP_NOT_FOUND');
    if (membership.role === 'Owner') throw new AppError(409, 'Owner must transfer ownership before leaving', 'OWNERSHIP_TRANSFER_REQUIRED');
    await endMembership(workspaceId, userId);
    return { message: 'You left the workspace' };
  }

  async function transferOwnership(workspaceId, currentOwnerId, newOwnerId) {
    if (!Number.isInteger(Number(newOwnerId))) throw new AppError(422, 'newOwnerId must be a valid user ID', 'INVALID_USER_ID');
    if (Number(currentOwnerId) === Number(newOwnerId)) throw new AppError(422, 'New owner must be another member', 'INVALID_OWNER');
    return repository.transaction(async (tx) => {
      if (!(await tx.lockWorkspace(workspaceId))) throw new AppError(404, 'Workspace not found', 'WORKSPACE_NOT_FOUND');
      const target = await tx.findMembership(workspaceId, newOwnerId);
      if (!target) throw new AppError(404, 'New owner must already be a workspace member', 'MEMBER_NOT_FOUND');
      await tx.transferOwnership({ workspaceId, currentOwnerId, newOwnerId });
      return { message: 'Workspace ownership transferred' };
    });
  }

  async function deleteWorkspace(workspaceId, actorUserId) {
    const assets = await repository.transaction(async (tx) => {
      if (!(await tx.lockWorkspace(workspaceId))) throw new AppError(404, 'Workspace not found', 'WORKSPACE_NOT_FOUND');
      // Checked again under the lock, in case the role changed since the request was authorized.
      const membership = await tx.findMembership(workspaceId, actorUserId);
      if (!membership || !['Owner', 'Admin'].includes(membership.role)) throw new AppError(403, 'Only an Owner or Admin can delete this workspace', 'INSUFFICIENT_ROLE');
      const owned = await tx.listWorkspaceAssets(workspaceId);
      if (!(await tx.deleteWorkspace(workspaceId))) throw new AppError(404, 'Workspace not found', 'WORKSPACE_NOT_FOUND');
      return owned;
    });
    await Promise.all([removeUnusedImages(repository, assets.imageUrls), removeUnusedAttachments(repository, assets.storageKeys)]);
    await announce({ type: 'workspace:deleted', workspaceId: Number(workspaceId), deletedBy: Number(actorUserId), memberIds: assets.memberIds });
    return { message: 'Workspace permanently deleted' };
  }

  return { createWorkspace, listWorkspaces, getWorkspace, updateWorkspace, uploadWorkspaceImage, listMembers, updateMemberRole, removeMember, createJoinCode, listJoinCodes, updateJoinCode, deactivateJoinCode, renewJoinCode, submitJoinRequest, listJoinRequests, decideJoinRequest, leaveWorkspace, transferOwnership, deleteWorkspace };
}

module.exports = { createWorkspaceService, codeIsUsable };
