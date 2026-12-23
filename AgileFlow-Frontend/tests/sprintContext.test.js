import React from 'react';
import { act, create } from 'react-test-renderer';
import { SprintProvider, useSprint } from '../src/context/SprintContext';
import { useAuthentication } from '../src/context/AuthenticationContext';
import { useTask } from '../src/context/TaskContext';

jest.mock('../src/context/AuthenticationContext', () => ({ useAuthentication: jest.fn() }));
jest.mock('../src/context/TaskContext', () => ({ useTask: jest.fn() }));
jest.mock('../src/context/WorkspaceContext', () => ({ useWorkspace: () => ({ workspaces: [] }) }));

const api = {
  listSprints: jest.fn(), getSprint: jest.fn(), createSprint: jest.fn(), updateSprint: jest.fn(), deleteSprint: jest.fn(),
  listSprintTasks: jest.fn(), addSprintTask: jest.fn(), removeSprintTask: jest.fn(), getSprintBoard: jest.fn(), getSprintReview: jest.fn(), updateSprintRetrospective: jest.fn(),
};
const mergeTasks = jest.fn();
let sprintContext;
function Probe() { sprintContext = useSprint(); return null; }

describe('SprintContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthentication.mockReturnValue({ api, status: 'authenticated' });
    useTask.mockReturnValue({ mergeTasks });
    api.listSprints.mockResolvedValue({ sprints: [{ id: 5, projectId: 9, name: 'Sprint 1', start_date: '2026-12-01', end_date: '2026-12-07', duration_weeks: 1, status: 'Active', progressPercentage: 0 }] });
    api.listSprintTasks.mockResolvedValue({ tasks: [{ id: 4, projectId: 9, title: 'Task', assigneeId: 3, assigneeName: 'Alex', status: 'To Do' }] });
  });

  test('loads sprints and hydrates assigned task IDs from the backend', async () => {
    await act(async () => { create(<SprintProvider><Probe /></SprintProvider>); });
    await act(async () => { await sprintContext.refreshSprints(7, 9); });
    expect(sprintContext.sprints[0]).toMatchObject({ id: 5, projectId: 9, taskIds: [4], duration: 1 });
    expect(mergeTasks).toHaveBeenCalled();
    expect(sprintContext.getTaskIdsInSprints(9)).toEqual([4]);
  });

  test('creates, assigns, removes and deletes Sprint records through APIs', async () => {
    api.createSprint.mockResolvedValue({ sprint: { id: 5, projectId: 9, name: 'Sprint 1', start_date: '2026-12-01', end_date: '2026-12-07', duration_weeks: 1, status: 'Active' } });
    api.addSprintTask.mockResolvedValue({ message: 'Task added to sprint' });
    api.removeSprintTask.mockResolvedValue({ message: 'Task removed from sprint' });
    api.deleteSprint.mockResolvedValue({ message: 'Sprint deleted' });
    await act(async () => { create(<SprintProvider><Probe /></SprintProvider>); });
    let result;
    await act(async () => { result = await sprintContext.createSprint(7, 9, { name: 'Sprint 1', goal: 'Goal', startDate: '2026-12-01', endDate: '2026-12-07', status: 'Active' }); });
    expect(result.success).toBe(true);
    await act(async () => { await sprintContext.addTaskToSprint(7, 9, 5, 4); await sprintContext.removeTaskFromSprint(7, 9, 5, 4); await sprintContext.deleteSprint(7, 9, 5); });
    expect(api.createSprint).toHaveBeenCalledWith(7, 9, expect.objectContaining({ start_date: '2026-12-01', end_date: '2026-12-07', duration_weeks: 1, status: 'Active' }));
    expect(api.addSprintTask).toHaveBeenCalledWith(7, 9, 5, 4);
    expect(api.removeSprintTask).toHaveBeenCalledWith(7, 9, 5, 4);
    expect(api.deleteSprint).toHaveBeenCalledWith(7, 9, 5);
  });

  test('loads board/review and saves the single retrospective note', async () => {
    api.getSprintBoard.mockResolvedValue({ board: { 'To Do': [{ id: 4, projectId: 9, assigneeId: 3, status: 'To Do' }], Done: [] } });
    api.getSprintReview.mockResolvedValue({ review: { sprintId: 5, total_tasks: 1, completed_tasks: 0, remaining_tasks: 1, progress_percentage: 0, retrospective_note: null } });
    api.updateSprintRetrospective.mockResolvedValue({ sprint: { id: 5, projectId: 9, name: 'Sprint 1', retrospective_note: 'General note' } });
    await act(async () => { create(<SprintProvider><Probe /></SprintProvider>); });
    await act(async () => { await sprintContext.loadBoard(7, 9, 5); });
    const review = await sprintContext.loadReview(7, 9, 5);
    const result = await sprintContext.updateRetrospective(7, 9, 5, 'General note');
    expect(review.progressPercentage).toBe(0);
    expect(result.success).toBe(true);
    expect(api.updateSprintRetrospective).toHaveBeenCalledWith(7, 9, 5, 'General note');
  });

  test('returns a consistent API error without fake Sprint state', async () => {
    api.listSprints.mockRejectedValue(new Error('Sprint service unavailable'));
    await act(async () => { create(<SprintProvider><Probe /></SprintProvider>); });
    await act(async () => { await sprintContext.refreshSprints(7, 9); });
    expect(sprintContext.sprints).toEqual([]);
    expect(sprintContext.error).toBe('Sprint service unavailable');
  });
});
