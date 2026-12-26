import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config/env';
import { useAuthentication } from './AuthenticationContext';
import { useProject } from './ProjectContext';
import { useWorkspace } from './WorkspaceContext';
import useRemovedWorkspaces from '../hooks/useRemovedWorkspaces';
import { leaveWorkspaceScreens } from '../navigation/navigationRef';
import { toSafeFileName } from '../utils/fileNames';
import { getTaskApiErrorMessage, normalizeAttachment, normalizeComment, normalizeTask, toTaskPayload } from '../services/taskService';

const TaskContext = createContext(null);
const SOCKET_URL = API_BASE_URL.replace(/\/api\/?$/, '');

export function TaskProvider({ children }) {
  const { api, status: authStatus } = useAuthentication();
  const { refreshProjects } = useProject();
  const { workspaces = [], dropWorkspace } = useWorkspace();
  const workspaceIds = useMemo(() => workspaces.map((workspace) => Number(workspace.id)).filter(Number.isInteger).sort((a, b) => a - b), [workspaces]);
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState(null);
  const [taskConnectionState, setTaskConnectionState] = useState('offline');
  const taskSocketRef = useRef(null);
  const workspaceIdsRef = useRef(workspaceIds);
  const joinedRoomsRef = useRef(new Set());

  useRemovedWorkspaces((removed) => setTasks((current) => current.filter((task) => !removed.includes(task.workspaceId))));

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
      return existing ? current.map((item) => (item.id === task.id ? mergedTask : item)) : [...current, mergedTask];
    });
    return mergedTask;
  }, []);

  const mergeTasks = useCallback((records) => {
    const normalizedRecords = records || [];
    // Sprint endpoints return a shorter task, so keep what is already loaded.
    setTasks((current) => {
      const incoming = new Map(normalizedRecords.map((record) => [record.id, record]));
      const known = new Set(current.map((task) => task.id));
      return [
        ...current.map((task) => (incoming.has(task.id) ? { ...task, ...incoming.get(task.id) } : task)),
        ...normalizedRecords.filter((record) => !known.has(record.id)),
      ];
    });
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

  const addAttachment = useCallback(async (taskId, attachment, workspaceId, projectId, onProgress) => {
    if (!attachment?.uri) return { success: false, error: 'Choose a local file before uploading.' };
    if (isMutating) return { success: false, error: 'Another attachment operation is already in progress.' };
    setIsMutating(true);
    try {
      const file = { uri: attachment.uri, name: attachment.name, mimeType: attachment.mimeType || attachment.type || 'application/octet-stream' };
      const response = await api.uploadTaskAttachment(workspaceId, projectId, taskId, file, { onProgress });
      const newAttachment = normalizeAttachment(response.attachment);
      // The file is stored by now, so a failed refresh must not be reported as a failed upload.
      await loadAttachments(taskId, workspaceId, projectId).catch(() => {
        setTasks((current) => current.map((task) => (task.id === Number(taskId) ? { ...task, attachments: [...(task.attachments || []), newAttachment] } : task)));
      });
      return { success: true, attachment: newAttachment };
    } catch (requestError) {
      const message = getTaskApiErrorMessage(requestError);
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsMutating(false);
    }
  }, [api, isMutating, loadAttachments]);

  // Resolves to the address of the local copy. The id keeps files with the same name apart.
  const downloadAttachment = useCallback((taskId, attachment, workspaceId, projectId, onProgress) => (
    api.downloadTaskAttachment(workspaceId, projectId, taskId, attachment.id, `${attachment.id}-${toSafeFileName(attachment.name)}`, { onProgress })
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

  // For a workspace that was deleted, or that this user no longer belongs to.
  const forgetWorkspace = useCallback((workspaceId) => {
    dropWorkspace?.(workspaceId);
    leaveWorkspaceScreens(workspaceId);
  }, [dropWorkspace]);

  // Joins and leaves only what changed, so a refreshed workspace list does not reopen the connection.
  const syncWorkspaceRooms = useCallback(() => {
    const socket = taskSocketRef.current;
    if (!socket?.connected) return;
    const joined = joinedRoomsRef.current;
    const wanted = workspaceIdsRef.current;
    [...joined].filter((workspaceId) => !wanted.includes(workspaceId)).forEach((workspaceId) => {
      joined.delete(workspaceId);
      socket.emit('task:workspace_leave', { workspaceId });
    });
    wanted.filter((workspaceId) => !joined.has(workspaceId)).forEach((workspaceId) => {
      joined.add(workspaceId);
      socket.emit('task:workspace_join', { workspaceId }, (result) => {
        if (!result || result.ok || result.code === 'JOIN_CANCELLED') return;
        joined.delete(workspaceId);
        // Removed while this phone was offline, so the live event was missed.
        if (result.code === 'WORKSPACE_ACCESS_DENIED') forgetWorkspace(workspaceId);
        else setTaskConnectionState('offline');
      });
    });
  }, [forgetWorkspace]);

  useEffect(() => {
    if (authStatus !== 'authenticated') {
      taskSocketRef.current?.disconnect(); taskSocketRef.current = null;
      setTaskConnectionState('offline');
      return undefined;
    }
    const socket = io(SOCKET_URL, { autoConnect: false });
    taskSocketRef.current = socket;
    let isMounted = true;
    socket.on('connect', () => {
      setTaskConnectionState('online');
      joinedRoomsRef.current = new Set();
      syncWorkspaceRooms();
    });
    socket.on('disconnect', () => setTaskConnectionState('offline'));
    socket.on('connect_error', () => setTaskConnectionState('offline'));
    socket.on('task:updated', (event) => {
      if (!event?.task) return;
      upsertTask(normalizeTask({ ...event.task, workspaceId: Number(event.workspaceId) }));
    });
    // Someone else deleted a workspace this user belongs to, or removed them from it.
    socket.on('workspace:deleted', (event) => forgetWorkspace(event?.workspaceId));
    socket.on('workspace:member_removed', (event) => forgetWorkspace(event?.workspaceId));
    socket.on('task:comment_added', (event) => {
      if (!event?.comment) return;
      const comment = normalizeComment(event.comment);
      setTasks((current) => current.map((task) => {
        if (task.id !== Number(event.taskId)) return task;
        const comments = task.comments || [];
        return comments.some((item) => item.id === comment.id) ? task : { ...task, comments: [...comments, comment] };
      }));
    });
    // The session can end while the token is read, and this socket must then stay closed.
    (async () => { const token = await api.getAuthToken?.(); if (token && isMounted) { socket.auth = { token }; socket.connect(); } })();
    return () => {
      isMounted = false;
      socket.disconnect(); taskSocketRef.current = null;
    };
  }, [api, authStatus, forgetWorkspace, syncWorkspaceRooms, upsertTask]);

  useEffect(() => {
    workspaceIdsRef.current = workspaceIds;
    syncWorkspaceRooms();
  }, [syncWorkspaceRooms, workspaceIds]);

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
