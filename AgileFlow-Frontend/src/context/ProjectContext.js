import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuthentication } from './AuthenticationContext';
import { useWorkspace } from './WorkspaceContext';
import useRemovedWorkspaces from '../hooks/useRemovedWorkspaces';
import { toImageFile } from '../services/imageService';
import { getProjectApiErrorMessage, normalizeProject, toProjectPayload } from '../services/projectService';

const ProjectContext = createContext(null);

export function ProjectProvider({ children }) {
  const { api, status: authStatus } = useAuthentication();
  const { workspaces } = useWorkspace();
  const [projects, setProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState(null);

  useRemovedWorkspaces((removed) => setProjects((current) => current.filter((project) => !removed.includes(project.workspaceId))));

  const refreshProjects = useCallback(async (workspaceId) => {
    if (authStatus !== 'authenticated') return [];
    const targets = workspaceId == null ? workspaces : workspaces.filter((item) => item.id === Number(workspaceId));
    if (workspaceId != null && !targets.length) return [];
    setIsLoading(true);
    try {
      const results = await Promise.all(targets.map(async (workspace) => {
        const response = await api.listProjects(workspace.id);
        return (response.projects || []).map(normalizeProject);
      }));
      const loaded = results.flat();
      setProjects((current) => {
        const targetIds = new Set(targets.map((workspace) => workspace.id));
        return [...current.filter((project) => !targetIds.has(project.workspaceId)), ...loaded];
      });
      setError(null);
      return loaded;
    } catch (requestError) {
      setError(getProjectApiErrorMessage(requestError));
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [api, authStatus, workspaces]);

  useEffect(() => {
    if (authStatus === 'authenticated') refreshProjects();
    else if (authStatus === 'unauthenticated') setProjects([]);
  }, [authStatus, refreshProjects]);

  const getProjectForWorkspace = useCallback(
    (workspaceId) => projects.find((project) => project.workspaceId === Number(workspaceId)) || null,
    [projects]
  );

  const getProjectDetails = useCallback(async (workspaceId, projectId) => {
    const response = await api.getProject(workspaceId, projectId);
    const project = normalizeProject(response.project);
    setProjects((current) => [...current.filter((item) => item.id !== project.id), project]);
    return project;
  }, [api]);

  const createProject = useCallback(async (projectData) => {
    setIsMutating(true);
    try {
      const response = await api.createProject(projectData.workspaceId, toProjectPayload(projectData));
      const project = normalizeProject(response.project);
      await refreshProjects(projectData.workspaceId);
      return { success: true, project };
    } catch (requestError) {
      const message = getProjectApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api, refreshProjects]);

  const updateProject = useCallback(async (projectId, projectData) => {
    const existing = projects.find((project) => project.id === Number(projectId));
    if (!existing) return { success: false, error: 'Project could not be found.' };
    setIsMutating(true);
    try {
      const response = await api.updateProject(existing.workspaceId, projectId, toProjectPayload(projectData, true));
      const project = normalizeProject(response.project);
      await refreshProjects(existing.workspaceId);
      return { success: true, project };
    } catch (requestError) {
      const message = getProjectApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api, projects, refreshProjects]);

  const uploadProjectImage = useCallback(async (projectId, asset, workspaceId = null) => {
    // A just-created project is not in this closure yet, so its workspace can be passed in.
    const targetWorkspaceId = workspaceId ?? projects.find((project) => project.id === Number(projectId))?.workspaceId;
    if (!targetWorkspaceId) return { success: false, error: 'Project could not be found.' };
    const { file, error: imageError } = toImageFile(asset);
    if (imageError) return { success: false, error: imageError };
    setIsMutating(true);
    try {
      const response = await api.uploadProjectImage(targetWorkspaceId, projectId, file);
      const project = normalizeProject(response.project);
      setProjects((current) => [...current.filter((item) => item.id !== project.id), project]);
      return { success: true, project };
    } catch (requestError) {
      const message = getProjectApiErrorMessage(requestError); setError(message); return { success: false, error: message };
    } finally { setIsMutating(false); }
  }, [api, projects]);

  const value = useMemo(() => ({
    projects, isLoading, isMutating, error, refreshProjects, getProjectForWorkspace,
    getProjectDetails, createProject, updateProject, uploadProjectImage,
  }), [projects, isLoading, isMutating, error, refreshProjects, getProjectForWorkspace, getProjectDetails, createProject, updateProject, uploadProjectImage]);

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject() {
  const context = useContext(ProjectContext);
  if (!context) throw new Error('useProject must be used inside a ProjectProvider');
  return context;
}
