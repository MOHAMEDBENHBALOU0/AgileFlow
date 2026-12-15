import React, { createContext, useContext, useMemo, useState } from 'react';
import { mockSprints } from '../data/mockSprints';
import { calculateProjectProgress, isValidDate } from '../utils/projectProgress';
import { useTask } from './TaskContext';

const SprintContext = createContext(null);

function getDurationInDays(startDate, endDate) {
  return Math.round((new Date(`${endDate}T00:00:00`) - new Date(`${startDate}T00:00:00`)) / 86400000) + 1;
}

export function getSprintDurationInWeeks(startDate, endDate) {
  if (!isValidDate(startDate) || !isValidDate(endDate) || endDate < startDate) return 0;
  return Math.ceil(getDurationInDays(startDate, endDate) / 7);
}

export function isValidSprintDuration(startDate, endDate) {
  if (!isValidDate(startDate) || !isValidDate(endDate) || endDate < startDate) return false;
  const days = getDurationInDays(startDate, endDate);
  return days >= 7 && days <= 28;
}

export function SprintProvider({ children }) {
  const [sprints, setSprints] = useState(mockSprints);
  const { tasks } = useTask();

  const getSprintsByProject = (projectId) => sprints.filter((sprint) => sprint.projectId === projectId);
  const getActiveSprint = (projectId) => sprints.find((sprint) => sprint.projectId === projectId && sprint.status === 'Active') || null;
  const getTaskIdsInSprints = (projectId) => getSprintsByProject(projectId).flatMap((sprint) => sprint.taskIds);

  const getSprintProgress = (sprintId) => {
    const sprint = sprints.find((item) => item.id === sprintId);
    if (!sprint) return 0;
    return calculateProjectProgress(tasks.filter((task) => sprint.taskIds.includes(task.id)));
  };

  const createSprint = (sprintData) => {
    if (getActiveSprint(sprintData.projectId)) return { success: false, error: 'Only one active Sprint is allowed per Project.' };
    if (!isValidSprintDuration(sprintData.startDate, sprintData.endDate)) return { success: false, error: 'Sprint duration must be between 1 and 4 weeks.' };
    const projectTaskIds = tasks.filter((task) => task.projectId === sprintData.projectId).map((task) => task.id);
    const taskIds = sprintData.taskIds.filter((taskId) => projectTaskIds.includes(taskId));
    const sprint = { ...sprintData, id: `sprint-${Date.now()}`, taskIds, duration: getSprintDurationInWeeks(sprintData.startDate, sprintData.endDate), status: 'Active', createdAt: new Date().toISOString() };
    setSprints((currentSprints) => [...currentSprints, sprint]);
    return { success: true, sprint };
  };

  const value = useMemo(() => ({ sprints, getSprintsByProject, getActiveSprint, getTaskIdsInSprints, getSprintProgress, createSprint }), [sprints, tasks]);
  return <SprintContext.Provider value={value}>{children}</SprintContext.Provider>;
}

export function useSprint() {
  const context = useContext(SprintContext);
  if (!context) throw new Error('useSprint must be used inside a SprintProvider');
  return context;
}
