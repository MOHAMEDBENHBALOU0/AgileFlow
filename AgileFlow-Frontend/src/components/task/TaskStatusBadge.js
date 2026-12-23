import React from 'react';
import Badge from '../common/Badge';

export const taskStatuses = ['To Do', 'In Progress', 'In Review', 'Done'];
export const taskPriorities = ['Low', 'Medium', 'High'];

export const taskStatusLooks = {
  'To Do': { tone: 'neutral', icon: 'circle' },
  'In Progress': { tone: 'indigo', icon: 'progress' },
  'In Review': { tone: 'warning', icon: 'eye' },
  Done: { tone: 'success', icon: 'check-circle' },
};

export default function TaskStatusBadge({ status }) {
  const look = taskStatusLooks[status] || taskStatusLooks['To Do'];
  return <Badge label={status} tone={look.tone} icon={look.icon} />;
}
