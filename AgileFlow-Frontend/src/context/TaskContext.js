import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config/env';
import { useAuthentication } from './AuthenticationContext';
import { useProject } from './ProjectContext';
import { useWorkspace } from './WorkspaceContext';
import { getTaskApiErrorMessage, normalizeAttachment, normalizeComment, normalizeTask, toTaskPayload } from '../services/taskService';

const TaskContext = createContext(null);
const SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, '');

export function TaskProvider({ children }) {
  const { api, status: authStatus } = useAuthentication();
  const { refreshProjects } = useProject();
  const { workspaces = [] } = useWorkspace();
  const workspaceIds = useMemo(() => workspaces.map((workspace) => Number(workspace.id)).filter(Number.isInteger).sort((a, b) => a - b), [workspaces]);
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState(null);
  const [taskConnectionState, setTaskConnectionState] = useState('offline');
  const taskSocketRef = useRef(null);

  const getTasksByProject = useCallback((projectId) => (
    tasks.filter((task) => task.projectId === Number(projectId))
  ), [tasks]);

  const getTask = useCallback((taskId) => (
    tasks.find((task) => task.id === Number(taskId)) || null
  ), [tasks]);

  const upsertTask = useCallback((task) => {
    let mergedTask = task;
    setTasks((current) => {
      const existing = current.find((item) => item.id === task.id);
      mergedTask = existing ? {
        ...existing,
        ...task,
        comments: task.comments?.length ? task.comments : existing.comments || [],
        attachments: task.attachments?.length ? task.attachments : existing.attachments || [],
      } : task;
      return [...current.filter((item) => item.id !== task.id), mergedTask];
    });
    return mergedTask;
  }, []);

  const mergeTasks = useCallback((records) => {
    const normalizedRecords = records || [];
    setTasks((current) => [
      ...current.filter((task) => !normalizedRecords.some((record) => record.id === task.id)),
      ...normalizedRecords,
    ]);
    return normalizedRecords;
  }, []);

  const refreshTasks = useCallback(async (workspaceId, projectId) => {
    if (authStatus !== 'authenticated') return [];
    setIsLoading(true);
    try {
      const response = await api.listTasks(workspaceId, projectId);
      const records = (response.tasks || []).map((task) => normalizeTask({ ...task, workspaceId: Number(workspaceId) }));
      setTasks((current) => [...current.filter((task) => task.projectId !== Number(projectId)), ...records]);
      setError(null);
      return records;
    } catch (requestError) {
      setError(getTaskApiErrorMessage(requestError));
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [api, authStatus]);

  const getTaskDetails = useCallback(async (workspaceId, projectId, taskId) => {
    const response = await api.getTask(workspaceId, projectId, taskId);
    return upsertTask(normalizeTask({ ...response.task, workspaceId: Number(workspaceId) }));
  }, [api, upsertTask]);

  const createTask = useCallback(async (taskData) => {
    setIsMutating(true);
    try {
      const response = await api.createTask(taskData.workspaceId, taskData.projectId, toTaskPayload(taskData));
      const task = upsertTask(normalizeTask({ ...response.task, workspaceId: Number(taskData.workspaceId) }));
      await refreshProjects(taskData.workspaceId);
      return { success: true, task };
    } catch (requestError) {
      const message = getTaskApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api, refreshProjects, upsertTask]);

  const updateTask = useCallback(async (taskId, taskData, workspaceId, projectId) => {
    const existing = getTask(taskId);
    const resolvedWorkspaceId = workspaceId ?? taskData.workspaceId;
    const resolvedProjectId = projectId ?? taskData.projectId ?? existing?.projectId;
    if (!existing && (resolvedWorkspaceId == null || resolvedProjectId == null)) {
      return { success: false, error: 'Task could not be found.' };
    }
    setIsMutating(true);
    try {
      const response = await api.updateTask(resolvedWorkspaceId, resolvedProjectId, taskId, toTaskPayload(taskData, true));
      const task = upsertTask(normalizeTask({ ...response.task, workspaceId: Number(resolvedWorkspaceId) }));
      await refreshProjects(resolvedWorkspaceId);
      return { success: true, task };
    } catch (requestError) {
      const message = getTaskApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api, getTask, refreshProjects, upsertTask]);

  const deleteTask = useCallback(async (taskId, workspaceId, projectId) => {
    const existing = getTask(taskId);
    const resolvedWorkspaceId = workspaceId ?? existing?.workspaceId;
    const resolvedProjectId = projectId ?? existing?.projectId;
    if (!existing && (resolvedWorkspaceId == null || resolvedProjectId == null)) return { success: false, error: 'Task could not be found.' };
    setIsMutating(true);
    try {
      await api.deleteTask(resolvedWorkspaceId, resolvedProjectId, taskId);
      setTasks((current) => current.filter((task) => task.id !== Number(taskId)));
      await refreshProjects(resolvedWorkspaceId);
      return { success: true };
    } catch (requestError) {
      const message = getTaskApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api, getTask, refreshProjects]);

  const updateTaskStatus = useCallback((taskId, status, workspaceId, projectId) => (
    updateTask(taskId, { status }, workspaceId, projectId)
  ), [updateTask]);

  const loadComments = useCallback(async (taskId, workspaceId, projectId) => {
    const response = await api.listTaskComments(workspaceId, projectId, taskId);
    const comments = (response.comments || []).map(normalizeComment);
    setTasks((current) => current.map((task) => task.id === Number(taskId) ? { ...task, comments } : task));
    return comments;
  }, [api]);

  const addComment = useCallback(async (taskId, comment, workspaceId, projectId) => {
    try {
      const response = await api.addTaskComment(workspaceId, projectId, taskId, comment.text || comment.body);
      const newComment = normalizeComment(response.comment);
      setTasks((current) => current.map((task) => {
        if (task.id !== Number(taskId)) return task;
        const comments = task.comments || [];
        return comments.some((item) => item.id === newComment.id)
          ? { ...task, comments }
          : { ...task, comments: [...comments, newComment] };
      }));
      return { success: true, comment: newComment };
    } catch (requestError) {
      const message = getTaskApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    }
  }, [api]);

  const loadAttachments = useCallback(async (taskId, workspaceId, projectId) => {
    const response = await api.listTaskAttachments(workspaceId, projectId, taskId);
    const attachments = (response.attachments || []).map(normalizeAttachment);
    setTasks((current) => current.map((task) => task.id === Number(taskId) ? { ...task, attachments } : task));
    return attachments;
  }, [api]);

  const addAttachment = useCallback(async (taskId, attachment, workspaceId, projectId) => {
    if (!attachment?.uri) return { success: false, error: 'Choose a local file before uploading.' };
    if (isMutating) return { success: false, error: 'Another attachment operation is already in progress.' };
    setIsMutating(true);
    try {
      const formData = new FormData();
      formData.append('file', {
        uri: attachment.uri,
        name: attachment.name,
        type: attachment.mimeType || attachment.type || 'application/octet-stream',
      });
      const response = await api.uploadTaskAttachment(workspaceId, projectId, taskId, formData);
      const newAttachment = normalizeAttachment(response.attachment);
      await loadAttachments(taskId, workspaceId, projectId);
      return { success: true, attachment: newAttachment };
    } catch (requestError) {
      const message = getTaskApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api, isMutating, loadAttachments]);

  const downloadAttachment = useCallback((taskId, attachmentId, workspaceId, projectId) => (
    api.downloadTaskAttachment(workspaceId, projectId, taskId, attachmentId)
  ), [api]);

  const deleteAttachment = useCallback(async (taskId, attachmentId, workspaceId, projectId) => {
    setIsMutating(true);
    try {
      await api.deleteTaskAttachment(workspaceId, projectId, taskId, attachmentId);
      await loadAttachments(taskId, workspaceId, projectId);
      return { success: true };
    } catch (requestError) {
      const message = getTaskApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api, loadAttachments]);

  // Kept as a compatibility hook for TaskDetails. Task events are now
  // delivered through the authorized workspace room, not per-task rooms.
  const subscribeToTask = useCallback(() => () => {}, []);

  useEffect(() => {
    if (authStatus !== 'authenticated') {
      taskSocketRef.current?.disconnect(); taskSocketRef.current = null;
      setTaskConnectionState('offline');
      return undefined;
    }
    const socket = io(SOCKET_URL, { autoConnect: false });
    taskSocketRef.current = socket;
    const joinWorkspaceRooms = () => {
      workspaceIds.forEach((workspaceId) => socket.emit('task:workspace_join', { workspaceId }, (result) => {
        if (result && !result.ok) setTaskConnectionState('offline');
      }));
    };
    socket.on('connect', () => {
      setTaskConnectionState('online');
      joinWorkspaceRooms();
    });
    socket.on('disconnect', () => setTaskConnectionState('offline'));
    socket.on('connect_error', () => setTaskConnectionState('offline'));
    socket.on('task:updated', (event) => {
      if (!event?.task) return;
      upsertTask(normalizeTask({ ...event.task, workspaceId: Number(event.workspaceId) }));
    });
    socket.on('task:comment_added', (event) => {
      if (!event?.comment) return;
      const comment = normalizeComment(event.comment);
      setTasks((current) => current.map((task) => {
        if (task.id !== Number(event.taskId)) return task;
        const comments = task.comments || [];
        return comments.some((item) => item.id === comment.id) ? task : { ...task, comments: [...comments, comment] };
      }));
    });
    (async () => { const token = await api.getAuthToken?.(); if (token) { socket.auth = { token }; socket.connect(); } })();
    return () => {
      workspaceIds.forEach((workspaceId) => socket.emit('task:workspace_leave', { workspaceId }));
      socket.disconnect(); taskSocketRef.current = null;
    };
  }, [api, authStatus, upsertTask, workspaceIds]);

  const value = useMemo(() => ({
    tasks, isLoading, isMutating, error, refreshTasks, mergeTasks, getTasksByProject, getTask, getTaskDetails,
    createTask, updateTask, deleteTask, updateTaskStatus, loadComments, addComment, loadAttachments, addAttachment, downloadAttachment, deleteAttachment, subscribeToTask, taskConnectionState,
  }), [tasks, isLoading, isMutating, error, refreshTasks, mergeTasks, getTasksByProject, getTask, getTaskDetails, createTask, updateTask, deleteTask, updateTaskStatus, loadComments, addComment, loadAttachments, addAttachment, downloadAttachment, deleteAttachment, subscribeToTask, taskConnectionState]);

  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>;
}

export function useTask() {
  const context = useContext(TaskContext);
  if (!context) throw new Error('useTask must be used inside a TaskProvider');
  return context;
}
