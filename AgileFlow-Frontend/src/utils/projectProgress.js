export function calculateProjectProgress(tasks = []) {
  if (!tasks.length) {
    return 0;
  }

  const completedTasks = tasks.filter((task) => task.status === 'Done').length;
  return Math.round((completedTasks / tasks.length) * 100);
}

export function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
