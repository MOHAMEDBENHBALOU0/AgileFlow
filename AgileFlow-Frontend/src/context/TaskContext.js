import React, { createContext, useContext, useMemo, useState } from 'react';
import { mockTasks } from '../data/mockTasks';

const TaskContext = createContext(null);

export function TaskProvider({ children }) {
  const [tasks, setTasks] = useState(mockTasks);

  const getTasksByProject = (projectId) => tasks.filter((task) => task.projectId === projectId);
  const getTask = (taskId) => tasks.find((task) => task.id === taskId) || null;

  const createTask = (taskData) => {
    const task = {
      ...taskData,
      id: `task-${Date.now()}`,
      comments: [],
      attachments: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setTasks((currentTasks) => [...currentTasks, task]);
    return { success: true, task };
  };

  const updateTask = (taskId, taskData) => {
    const existingTask = getTask(taskId);
    if (!existingTask) return { success: false, error: 'Task could not be found.' };

    const updatedTask = {
      ...existingTask,
      ...taskData,
      id: existingTask.id,
      projectId: existingTask.projectId,
      comments: existingTask.comments,
      attachments: existingTask.attachments,
      updatedAt: new Date().toISOString(),
    };
    setTasks((currentTasks) => currentTasks.map((task) => task.id === taskId ? updatedTask : task));
    return { success: true, task: updatedTask };
  };

  const deleteTask = (taskId) => {
    if (!getTask(taskId)) return { success: false, error: 'Task could not be found.' };
    setTasks((currentTasks) => currentTasks.filter((task) => task.id !== taskId));
    return { success: true };
  };

  const updateTaskStatus = (taskId, status) => updateTask(taskId, { status });

  const addComment = (taskId, comment) => {
    const existingTask = getTask(taskId);
    if (!existingTask) return { success: false, error: 'Task could not be found.' };
    const newComment = { ...comment, id: `comment-${Date.now()}`, createdAt: new Date().toISOString() };
    setTasks((currentTasks) => currentTasks.map((task) => task.id === taskId ? { ...task, comments: [...task.comments, newComment], updatedAt: new Date().toISOString() } : task));
    return { success: true, comment: newComment };
  };

  const addAttachment = (taskId, attachment) => {
    const existingTask = getTask(taskId);
    if (!existingTask) return { success: false, error: 'Task could not be found.' };
    const newAttachment = { ...attachment, id: `attachment-${Date.now()}`, createdAt: new Date().toISOString() };
    setTasks((currentTasks) => currentTasks.map((task) => task.id === taskId ? { ...task, attachments: [...task.attachments, newAttachment], updatedAt: new Date().toISOString() } : task));
    return { success: true, attachment: newAttachment };
  };

  const value = useMemo(() => ({ tasks, getTasksByProject, getTask, createTask, updateTask, deleteTask, addComment, addAttachment, updateTaskStatus }), [tasks]);
  return <TaskContext.Provider value={value}>{children}</TaskContext.Provider>;
}

export function useTask() {
  const context = useContext(TaskContext);
  if (!context) throw new Error('useTask must be used inside a TaskProvider');
  return context;
}
