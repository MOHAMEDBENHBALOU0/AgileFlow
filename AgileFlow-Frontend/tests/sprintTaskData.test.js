import React from 'react';
import { act, create } from 'react-test-renderer';
import { SprintProvider, useSprint } from '../src/context/SprintContext';
import { TaskProvider, useTask } from '../src/context/TaskContext';
import { useAuthentication } from '../src/context/AuthenticationContext';

jest.mock('../src/context/AuthenticationContext', () => ({ useAuthentication: jest.fn() }));
jest.mock('../src/context/ProjectContext', () => ({ useProject: () => ({ refreshProjects: jest.fn() }) }));
jest.mock('../src/context/WorkspaceContext', () => ({ useWorkspace: () => ({ workspaces: [] }) }));
jest.mock('socket.io-client', () => ({ io: () => ({ on: jest.fn(), off: jest.fn(), emit: jest.fn(), disconnect: jest.fn(), removeAllListeners: jest.fn() }) }));

const sprint = { id: 5, projectId: 9, name: 'Sprint 1', start_date: '2026-12-01', end_date: '2026-12-07', duration_weeks: 1, status: 'Active' };
const task = { id: 4, projectId: 9, title: 'Task', description: '', priority: 'High', status: 'To Do', start_date: '2026-12-02', deadline: '2026-12-06' };
const api = {
  listTasks: jest.fn(async () => ({ tasks: [{ ...task, createdAt: '2026-12-01T09:00:00Z', assignee: { id: 3, fullName: 'Alex' } }] })),
  listSprints: jest.fn(async () => ({ sprints: [sprint] })),
  listSprintTasks: jest.fn(async () => ({ tasks: [{ ...task, assigneeId: 3, assigneeName: 'Alex' }] })),
  updateSprintRetrospective: jest.fn(async () => ({ sprint: { ...sprint, retrospective_note: 'Note' } })),
};
let tasks;
let sprints;
function Probe() { tasks = useTask(); sprints = useSprint(); return null; }

test('sprint responses keep the task details and the sprint task ids', async () => {
  useAuthentication.mockReturnValue({ api, status: 'authenticated', user: { id: 3 }, token: null });
  let tree;
  await act(async () => { tree = create(<TaskProvider><SprintProvider><Probe /></SprintProvider></TaskProvider>); });
  await act(async () => { await tasks.refreshTasks(7, 9); });
  await act(async () => { await sprints.refreshSprints(7, 9); });
  expect(tasks.getTask(4)).toMatchObject({ deadline: '2026-12-06', startDate: '2026-12-02', createdAt: '2026-12-01T09:00:00Z' });

  await act(async () => { await sprints.updateRetrospective(7, 9, 5, 'Note'); });
  expect(sprints.sprints[0].retrospectiveNote).toBe('Note');
  expect(sprints.getTaskIdsInSprints(9)).toEqual([4]);
  await act(async () => { tree.unmount(); });
});
