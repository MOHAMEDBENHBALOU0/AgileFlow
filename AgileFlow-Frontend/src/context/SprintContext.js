import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useAuthentication } from './AuthenticationContext';
import { useTask } from './TaskContext';
import useRemovedWorkspaces from '../hooks/useRemovedWorkspaces';
import { getSprintApiErrorMessage, normalizeSprint, normalizeSprintBoard, normalizeSprintReview, normalizeSprintTask } from '../services/sprintService';
import { isValidDate } from '../utils/projectProgress';

const SprintContext = createContext(null);

function durationInDays(startDate, endDate) {
  const toUtcDay = (value) => {
    const [year, month, day] = value.split('-').map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtcDay(endDate) - toUtcDay(startDate)) / 86400000) + 1;
}

// Single-sprint responses carry no task ids, so keep the ones already loaded.
function upsertSprint(current, sprint) {
  const existing = current.find((item) => item.id === sprint.id);
  const taskIds = sprint.taskIds.length ? sprint.taskIds : existing?.taskIds || [];
  return [...current.filter((item) => item.id !== sprint.id), { ...existing, ...sprint, taskIds }];
}

export function getSprintDurationInWeeks(startDate, endDate) {
  if (!isValidDate(startDate) || !isValidDate(endDate) || endDate < startDate) return 0;
  return Math.ceil(durationInDays(startDate, endDate) / 7);
}

export function isValidSprintDuration(startDate, endDate) {
  if (!isValidDate(startDate) || !isValidDate(endDate) || endDate < startDate) return false;
  const days = durationInDays(startDate, endDate);
  return days >= 7 && days <= 28;
}

export function SprintProvider({ children }) {
  const { api, status: authStatus } = useAuthentication();
  const { mergeTasks } = useTask();
  const [sprints, setSprints] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState(null);

  useRemovedWorkspaces((removed) => setSprints((current) => current.filter((sprint) => !removed.includes(sprint.workspaceId))));

  const getSprintsByProject = useCallback((projectId) => sprints.filter((sprint) => sprint.projectId === Number(projectId)), [sprints]);
  const getActiveSprint = useCallback((projectId) => getSprintsByProject(projectId).find((sprint) => sprint.status === 'Active') || null, [getSprintsByProject]);
  const getTaskIdsInSprints = useCallback((projectId) => getSprintsByProject(projectId).flatMap((sprint) => sprint.taskIds || []), [getSprintsByProject]);
  const getSprintProgress = useCallback((sprintId) => sprints.find((sprint) => sprint.id === Number(sprintId))?.progressPercentage || 0, [sprints]);

  const refreshSprints = useCallback(async (workspaceId, projectId) => {
    if (authStatus !== 'authenticated') return [];
    setIsLoading(true);
    try {
      const response = await api.listSprints(workspaceId, projectId);
      const records = (response.sprints || []).map(normalizeSprint);
      const recordsWithTasks = await Promise.all(records.map(async (sprint) => {
        const taskResponse = await api.listSprintTasks(workspaceId, projectId, sprint.id);
        const sprintTasks = (taskResponse.tasks || []).map((task) => normalizeSprintTask({ ...task, workspaceId: Number(workspaceId) }));
        mergeTasks(sprintTasks);
        return { ...sprint, workspaceId: Number(workspaceId), taskIds: sprintTasks.map((task) => task.id) };
      }));
      setSprints((current) => [...current.filter((sprint) => sprint.projectId !== Number(projectId)), ...recordsWithTasks]);
      setError(null);
      return recordsWithTasks;
    } catch (requestError) {
      setError(getSprintApiErrorMessage(requestError));
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [api, authStatus, mergeTasks]);

  const getSprintDetails = useCallback(async (workspaceId, projectId, sprintId) => {
    setIsLoading(true);
    try {
      const response = await api.getSprint(workspaceId, projectId, sprintId);
      const sprint = normalizeSprint(response.sprint);
      setSprints((current) => upsertSprint(current, sprint));
      return sprint;
    } finally {
      setIsLoading(false);
    }
  }, [api]);

  const createSprint = useCallback(async (workspaceId, projectId, sprintData) => {
    setIsMutating(true);
    try {
      const response = await api.createSprint(workspaceId, projectId, {
        name: sprintData.name,
        goal: sprintData.goal || null,
        start_date: sprintData.startDate,
        end_date: sprintData.endDate,
        duration_weeks: Number(sprintData.durationWeeks || getSprintDurationInWeeks(sprintData.startDate, sprintData.endDate)),
        status: sprintData.status || 'Active',
      });
      const sprint = normalizeSprint(response.sprint);
      await refreshSprints(workspaceId, projectId);
      return { success: true, sprint };
    } catch (requestError) {
      const message = getSprintApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api, refreshSprints]);

  const updateSprint = useCallback(async (workspaceId, projectId, sprintId, sprintData) => {
    setIsMutating(true);
    try {
      const response = await api.updateSprint(workspaceId, projectId, sprintId, sprintData);
      const sprint = normalizeSprint(response.sprint);
      setSprints((current) => upsertSprint(current, sprint));
      return { success: true, sprint };
    } catch (requestError) {
      const message = getSprintApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api]);

  // Unfinished tasks leave the sprint on the server, so the task lists are loaded again.
  const completeSprint = useCallback(async (workspaceId, projectId, sprintId) => {
    const result = await updateSprint(workspaceId, projectId, sprintId, { status: 'Completed' });
    await refreshSprints(workspaceId, projectId);
    return result;
  }, [updateSprint, refreshSprints]);

  const loadStatistics = useCallback(async (workspaceId, projectId, sprintId) => {
    const { statistics } = await api.getScrumStatistics(workspaceId, projectId, sprintId);
    return { ...statistics, sprint: statistics.sprint && normalizeSprint(statistics.sprint) };
  }, [api]);

  const deleteSprint = useCallback(async (workspaceId, projectId, sprintId) => {
    setIsMutating(true);
    try {
      await api.deleteSprint(workspaceId, projectId, sprintId);
      setSprints((current) => current.filter((sprint) => sprint.id !== Number(sprintId)));
      return { success: true };
    } catch (requestError) {
      const message = getSprintApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api]);

  const loadSprintTasks = useCallback(async (workspaceId, projectId, sprintId) => {
    setIsLoading(true);
    try {
      const response = await api.listSprintTasks(workspaceId, projectId, sprintId);
      const tasks = (response.tasks || []).map((task) => normalizeSprintTask({ ...task, workspaceId: Number(workspaceId) }));
      mergeTasks(tasks);
      setSprints((current) => current.map((sprint) => sprint.id === Number(sprintId) ? { ...sprint, taskIds: tasks.map((task) => task.id) } : sprint));
      return tasks;
    } finally {
      setIsLoading(false);
    }
  }, [api, mergeTasks]);

  const addTaskToSprint = useCallback(async (workspaceId, projectId, sprintId, taskId) => {
    setIsMutating(true);
    try {
      await api.addSprintTask(workspaceId, projectId, sprintId, taskId);
      await loadSprintTasks(workspaceId, projectId, sprintId);
      await refreshSprints(workspaceId, projectId);
      return { success: true };
    } catch (requestError) {
      const message = getSprintApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api, loadSprintTasks, refreshSprints]);

  const removeTaskFromSprint = useCallback(async (workspaceId, projectId, sprintId, taskId) => {
    setIsMutating(true);
    try {
      await api.removeSprintTask(workspaceId, projectId, sprintId, taskId);
      await loadSprintTasks(workspaceId, projectId, sprintId);
      await refreshSprints(workspaceId, projectId);
      return { success: true };
    } catch (requestError) {
      const message = getSprintApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api, loadSprintTasks, refreshSprints]);

  const loadBoard = useCallback(async (workspaceId, projectId, sprintId) => {
    setIsLoading(true);
    try {
      const response = await api.getSprintBoard(workspaceId, projectId, sprintId);
      const board = normalizeSprintBoard(response.board);
      const boardTasks = Object.values(board).flat();
      mergeTasks(boardTasks);
      setSprints((current) => current.map((sprint) => sprint.id === Number(sprintId) ? { ...sprint, taskIds: boardTasks.map((task) => task.id) } : sprint));
      return board;
    } finally {
      setIsLoading(false);
    }
  }, [api, mergeTasks]);

  const loadReview = useCallback(async (workspaceId, projectId, sprintId) => {
    setIsLoading(true);
    try {
      const response = await api.getSprintReview(workspaceId, projectId, sprintId);
      return normalizeSprintReview(response.review);
    } finally {
      setIsLoading(false);
    }
  }, [api]);

  const updateRetrospective = useCallback(async (workspaceId, projectId, sprintId, note) => {
    setIsMutating(true);
    try {
      const response = await api.updateSprintRetrospective(workspaceId, projectId, sprintId, note || null);
      const sprint = normalizeSprint(response.sprint);
      setSprints((current) => upsertSprint(current, sprint));
      return { success: true, sprint };
    } catch (requestError) {
      const message = getSprintApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api]);

  const value = useMemo(() => ({ sprints, isLoading, isMutating, error, refreshSprints, getSprintDetails, getSprintsByProject, getActiveSprint, getTaskIdsInSprints, getSprintProgress, createSprint, updateSprint, completeSprint, loadStatistics, deleteSprint, loadSprintTasks, addTaskToSprint, removeTaskFromSprint, loadBoard, loadReview, updateRetrospective }), [sprints, isLoading, isMutating, error, refreshSprints, getSprintDetails, getSprintsByProject, getActiveSprint, getTaskIdsInSprints, getSprintProgress, createSprint, updateSprint, completeSprint, loadStatistics, deleteSprint, loadSprintTasks, addTaskToSprint, removeTaskFromSprint, loadBoard, loadReview, updateRetrospective]);
  return <SprintContext.Provider value={value}>{children}</SprintContext.Provider>;
}

export function useSprint() {
  const context = useContext(SprintContext);
  if (!context) throw new Error('useSprint must be used inside a SprintProvider');
  return context;
}
