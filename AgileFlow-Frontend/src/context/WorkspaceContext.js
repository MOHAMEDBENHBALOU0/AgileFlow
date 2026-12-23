import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuthentication } from './AuthenticationContext';
import { toImageFile } from '../services/imageService';
import { getApiErrorMessage, normalizeJoinCode, normalizeJoinRequest, normalizeMember, normalizeWorkspace } from '../services/workspaceService';

export const MAX_WORKSPACES = 5;
const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const { api, status: authStatus } = useAuthentication();
  const [workspaces, setWorkspaces] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState(null);

  const refreshWorkspaces = useCallback(async () => {
    if (authStatus !== 'authenticated') return [];
    setIsLoading(true);
    try {
      const response = await api.listWorkspaces();
      const records = (response.workspaces || []).map(normalizeWorkspace);
      const recordsWithMembers = await Promise.all(records.map(async (workspace) => {
        try {
          const membersResponse = await api.listWorkspaceMembers(workspace.id);
          return { ...workspace, members: (membersResponse.members || []).map(normalizeMember) };
        } catch {
          return { ...workspace, members: [] };
        }
      }));
      setWorkspaces(recordsWithMembers);
      setError(null);
      return recordsWithMembers;
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [api, authStatus]);

  useEffect(() => {
    if (authStatus === 'authenticated') refreshWorkspaces();
    else if (authStatus === 'unauthenticated') setWorkspaces([]);
  }, [authStatus, refreshWorkspaces]);

  const createWorkspace = useCallback(async ({ name, description, imageUri }) => {
    setIsMutating(true);
    try {
      const response = await api.createWorkspace({
        name,
        description: description || null,
        imageUrl: imageUri || null,
      });
      const workspace = normalizeWorkspace(response.workspace);
      await refreshWorkspaces();
      return { success: true, workspace };
    } catch (requestError) {
      const message = getApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api, refreshWorkspaces]);

  const getWorkspaceDetails = useCallback(async (workspaceId) => {
    const response = await api.getWorkspace(workspaceId);
    const workspace = normalizeWorkspace(response.workspace);
    setWorkspaces((current) => current.map((item) => item.id === workspace.id ? { ...item, ...workspace, members: workspace.members || item.members || [] } : item));
    return workspace;
  }, [api]);

  const updateWorkspace = useCallback(async (workspaceId, data) => {
    setIsMutating(true);
    try {
      const response = await api.updateWorkspace(workspaceId, {
        ...(data.name === undefined ? {} : { name: data.name }),
        ...(data.imageUri === undefined ? {} : { imageUrl: data.imageUri || null }),
      });
      const workspace = normalizeWorkspace(response.workspace);
      setWorkspaces((current) => current.map((item) => item.id === workspace.id ? { ...item, ...workspace, members: workspace.members || item.members || [] } : item));
      return { success: true, workspace };
    } catch (requestError) {
      const message = getApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api]);

  const uploadWorkspaceImage = useCallback(async (workspaceId, asset) => {
    const { file, error: imageError } = toImageFile(asset);
    if (imageError) return { success: false, error: imageError };
    setIsMutating(true);
    try {
      const response = await api.uploadWorkspaceImage(workspaceId, file);
      const workspace = normalizeWorkspace(response.workspace);
      setWorkspaces((current) => current.map((item) => item.id === workspace.id ? { ...item, ...workspace, members: item.members || [] } : item));
      return { success: true, workspace };
    } catch (requestError) {
      const message = getApiErrorMessage(requestError); setError(message); return { success: false, error: message };
    } finally { setIsMutating(false); }
  }, [api]);

  // Forgets a workspace. The other contexts notice and drop its projects, tasks and chats.
  const dropWorkspace = useCallback((workspaceId) => {
    setWorkspaces((current) => (current.some((item) => item.id === Number(workspaceId)) ? current.filter((item) => item.id !== Number(workspaceId)) : current));
  }, []);

  const deleteWorkspace = useCallback(async (workspaceId) => {
    setIsMutating(true);
    try {
      await api.deleteWorkspace(workspaceId);
      dropWorkspace(workspaceId);
      return { success: true };
    } catch (requestError) {
      return { success: false, error: getApiErrorMessage(requestError) };
    } finally { setIsMutating(false); }
  }, [api, dropWorkspace]);

  const listMembers = useCallback(async (workspaceId) => {
    const response = await api.listWorkspaceMembers(workspaceId);
    const members = (response.members || []).map(normalizeMember);
    setWorkspaces((current) => current.map((item) => item.id === Number(workspaceId) ? { ...item, members } : item));
    return members;
  }, [api]);

  const updateMemberRole = useCallback(async (workspaceId, memberId, role) => {
    setIsMutating(true);
    try {
      await api.updateWorkspaceMemberRole(workspaceId, memberId, role);
      await refreshWorkspaces();
      return { success: true };
    } catch (requestError) {
      const message = getApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally { setIsMutating(false); }
  }, [api, refreshWorkspaces]);

  const removeMember = useCallback(async (workspaceId, memberId) => {
    setIsMutating(true);
    try {
      await api.removeWorkspaceMember(workspaceId, memberId);
      await refreshWorkspaces();
      return { success: true };
    } catch (requestError) {
      const message = getApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally { setIsMutating(false); }
  }, [api, refreshWorkspaces]);

  const listJoinCodes = useCallback(async (workspaceId) => {
    const response = await api.listJoinCodes(workspaceId);
    return (response.joinCodes || []).map(normalizeJoinCode);
  }, [api]);

  const createJoinCode = useCallback(async (workspaceId, data) => {
    setIsMutating(true);
    try {
      const response = await api.createJoinCode(workspaceId, data);
      return { success: true, joinCode: response.joinCode, code: response };
    } catch (requestError) {
      const message = getApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally { setIsMutating(false); }
  }, [api]);

  const deactivateJoinCode = useCallback(async (workspaceId, joinCodeId) => {
    setIsMutating(true);
    try {
      await api.deactivateJoinCode(workspaceId, joinCodeId);
      return { success: true };
    } catch (requestError) {
      const message = getApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally { setIsMutating(false); }
  }, [api]);

  const submitJoinRequest = useCallback(async (joinCode) => {
    setIsMutating(true);
    try {
      const response = await api.submitJoinRequest(joinCode);
      return { success: true, ...response };
    } catch (requestError) {
      const message = getApiErrorMessage(requestError);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api]);

  const listJoinRequests = useCallback(async (workspaceId) => {
    const response = await api.listJoinRequests(workspaceId);
    return (response.requests || []).map(normalizeJoinRequest);
  }, [api]);

  const decideJoinRequest = useCallback(async (workspaceId, requestId, decision) => {
    setIsMutating(true);
    try {
      const response = await api.decideJoinRequest(workspaceId, requestId, decision);
      await refreshWorkspaces();
      return { success: true, ...response };
    } catch (requestError) {
      const message = getApiErrorMessage(requestError);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api, refreshWorkspaces]);

  const value = useMemo(() => ({
    workspaces, maxWorkspaces: MAX_WORKSPACES, isLoading, isMutating, error,
    refreshWorkspaces, createWorkspace, getWorkspaceDetails, updateWorkspace, uploadWorkspaceImage, dropWorkspace, deleteWorkspace,
    listMembers, updateMemberRole, removeMember, listJoinCodes, createJoinCode, deactivateJoinCode,
    submitJoinRequest, listJoinRequests, decideJoinRequest,
  }), [workspaces, isLoading, isMutating, error, refreshWorkspaces, createWorkspace, getWorkspaceDetails, updateWorkspace, uploadWorkspaceImage, dropWorkspace, deleteWorkspace, listMembers, updateMemberRole, removeMember, listJoinCodes, createJoinCode, deactivateJoinCode, submitJoinRequest, listJoinRequests, decideJoinRequest]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error('useWorkspace must be used inside a WorkspaceProvider');
  return context;
}
