export function normalizeSprint(sprint) {
  return {
    ...sprint,
    id: Number(sprint.id),
    projectId: Number(sprint.projectId),
    startDate: sprint.start_date || sprint.startDate || '',
    endDate: sprint.end_date || sprint.endDate || '',
    duration: Number(sprint.duration_weeks ?? sprint.duration ?? 0),
    taskCount: Number(sprint.taskCount || 0),
    completedTaskCount: Number(sprint.completedTaskCount || 0),
    progressPercentage: Number(sprint.progressPercentage || 0),
    taskIds: (sprint.taskIds || []).map(Number),
    retrospectiveNote: sprint.retrospective_note ?? sprint.retrospectiveNote ?? null,
  };
}

export function normalizeSprintTask(task) {
  return {
    ...task,
    id: Number(task.id),
    projectId: Number(task.projectId),
    assigneeId: Number(task.assigneeId),
    assignee: task.assignee || { id: Number(task.assigneeId), name: task.assigneeName || '', avatarUrl: task.assigneeAvatarUrl || null },
    start_date: task.start_date || null,
    startDate: task.start_date || task.startDate || '',
    deadline: task.deadline || '',
  };
}

// Work that can still be planned. A task reopened after its sprint ended counts again.
export function selectBacklog(tasks, sprints) {
  return tasks.filter((task) => !sprints.some((sprint) => (sprint.taskIds || []).includes(task.id) && (sprint.status !== 'Completed' || task.status === 'Done')));
}

export function normalizeSprintBoard(board) {
  return Object.fromEntries(Object.entries(board || {}).map(([status, tasks]) => [
    status,
    (tasks || []).map(normalizeSprintTask),
  ]));
}

export function normalizeSprintReview(review) {
  return {
    ...review,
    sprintId: Number(review.sprintId),
    totalTasks: Number(review.total_tasks || 0),
    completedTasks: Number(review.completed_tasks || 0),
    remainingTasks: Number(review.remaining_tasks || 0),
    progressPercentage: Number(review.progress_percentage || 0),
    retrospectiveNote: review.retrospective_note ?? null,
  };
}

export function getSprintApiErrorMessage(error) {
  if (Array.isArray(error?.fields) && error.fields.length) {
    return error.fields.map((field) => field.msg || field.message).filter(Boolean).join(' ');
  }
  return error?.message || 'Something went wrong. Please try again.';
}
