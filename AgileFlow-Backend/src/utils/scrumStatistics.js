const DAY = 86400000;
// Keeps the chart of a forgotten sprint finite, while late work still counts.
const MAX_OVERRUN_DAYS = 366;
const VELOCITY_SPRINTS = 6;

const toDay = (value) => Date.parse(`${value}T00:00:00Z`) / DAY;
const toDate = (day) => new Date(day * DAY).toISOString().slice(0, 10);

/**
 * Tasks left at the end of each day, beside a straight line from the start to zero.
 * The first point is the start of the sprint. `remaining` is null for days that have not come yet.
 */
function buildBurndown(sprint, completionDays, today) {
  const start = toDay(sprint.start_date);
  const end = toDay(sprint.end_date);
  const total = Number(sprint.task_count || 0);
  const lastKnown = toDay(sprint.completed_on && sprint.completed_on < today ? sprint.completed_on : today);
  const doneDays = completionDays.map((day) => (day ? toDay(day) : start - 1));
  const remainingAfter = (day) => total - doneDays.filter((done) => done <= day).length;
  const first = remainingAfter(start - 1);
  const length = end - start + 1;
  const last = Math.max(end, Math.min(lastKnown, end + MAX_OVERRUN_DAYS));
  const points = [{ date: sprint.start_date, ideal: first, remaining: first }];
  for (let day = start; day <= last; day += 1) {
    const ideal = Math.max(0, first * (1 - (day - start + 1) / length));
    points.push({ date: toDate(day), ideal: Math.round(ideal * 100) / 100, remaining: day <= lastKnown ? remainingAfter(day) : null });
  }
  return points;
}

/** Finished work of the latest completed sprints, oldest first. */
function buildVelocity(sprints) {
  const finished = sprints
    .filter((sprint) => sprint.status === 'Completed')
    .sort((a, b) => new Date(a.completed_at || a.end_date) - new Date(b.completed_at || b.end_date) || a.id - b.id)
    .slice(-VELOCITY_SPRINTS)
    .map((sprint) => ({ id: Number(sprint.id), name: sprint.name, planned: Number(sprint.task_count || 0), completed: Number(sprint.completed_task_count || 0) }));
  const total = finished.reduce((sum, sprint) => sum + sprint.completed, 0);
  return { sprints: finished, average: finished.length ? Math.round((total / finished.length) * 10) / 10 : 0 };
}

module.exports = { buildBurndown, buildVelocity };
