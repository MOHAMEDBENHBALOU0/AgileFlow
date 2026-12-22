import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuthentication } from './AuthenticationContext';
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

  const uploadWorkspaceImage = useCallback(async (workspaceId, uri, name = 'workspace.jpg', mimeType = 'image/jpeg') => {
    setIsMutating(true);
    try {
      const formData = new FormData();
      formData.append('image', { uri, name, type: mimeType });
      const response = await api.uploadWorkspaceImage(workspaceId, formData);
      const workspace = normalizeWorkspace(response.workspace);
      setWorkspaces((current) => current.map((item) => item.id === workspace.id ? { ...item, ...workspace, members: item.members || [] } : item));
      return { success: true, workspace };
    } catch (requestError) {
      const message = getApiErrorMessage(requestError); setError(message); return { success: false, error: message };
    } finally { setIsMutating(false); }
  }, [api]);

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
    refreshWorkspaces, createWorkspace, getWorkspaceDetails, updateWorkspace, uploadWorkspaceImage,
    listMembers, updateMemberRole, removeMember, listJoinCodes, createJoinCode, deactivateJoinCode,
    submitJoinRequest, listJoinRequests, decideJoinRequest,
  }), [workspaces, isLoading, isMutating, error, refreshWorkspaces, createWorkspace, getWorkspaceDetails, updateWorkspace, uploadWorkspaceImage, listMembers, updateMemberRole, removeMember, listJoinCodes, createJoinCode, deactivateJoinCode, submitJoinRequest, listJoinRequests, decideJoinRequest]);

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error('useWorkspace must be used inside a WorkspaceProvider');
  return context;
}
