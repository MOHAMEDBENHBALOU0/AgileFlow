import { normalizeSprint, normalizeSprintBoard, normalizeSprintReview, normalizeSprintTask } from '../src/services/sprintService';

describe('sprint service mappings', () => {
  test('normalizes sprint dates, duration, IDs and retrospective note', () => {
    expect(normalizeSprint({ id: '5', projectId: '9', start_date: '2026-12-01', end_date: '2026-12-14', duration_weeks: '2', status: 'Active', retrospective_note: null })).toMatchObject({ id: 5, projectId: 9, startDate: '2026-12-01', endDate: '2026-12-14', duration: 2, retrospectiveNote: null, taskIds: [] });
  });

  test('normalizes shared sprint task and board records', () => {
    const task = normalizeSprintTask({ id: '4', projectId: '9', assigneeId: '3', assigneeName: 'Alex', status: 'Done' });
    expect(task).toMatchObject({ id: 4, projectId: 9, assigneeId: 3, assignee: { id: 3, name: 'Alex' } });
    expect(normalizeSprintBoard({ Done: [{ id: '4', projectId: '9', assigneeId: '3' }] }).Done[0].id).toBe(4);
  });

  test('uses backend review progress without recalculation', () => {
    expect(normalizeSprintReview({ sprintId: '5', total_tasks: '3', completed_tasks: '2', remaining_tasks: '1', progress_percentage: '67', retrospective_note: 'Note' })).toMatchObject({ sprintId: 5, totalTasks: 3, completedTasks: 2, remainingTasks: 1, progressPercentage: 67, retrospectiveNote: 'Note' });
  });
});
