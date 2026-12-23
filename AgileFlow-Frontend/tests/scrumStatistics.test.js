import React from 'react';
import { act, create } from 'react-test-renderer';
import BurndownChart, { toLine } from '../src/components/scrum/BurndownChart';
import ProductBacklogScreen from '../src/screens/scrum/ProductBacklogScreen';
import SprintBacklogScreen from '../src/screens/scrum/SprintBacklogScreen';
import ScrumStatisticsScreen from '../src/screens/scrum/ScrumStatisticsScreen';
import { selectBacklog } from '../src/services/sprintService';

const mockSprint = {};
const mockScope = { projectId: 9, workspaceId: 7, project: { id: 9, name: 'App' }, workspace: { id: 7 }, effectiveUserId: 3, canManage: false, isResolving: false };
const mockConfirm = jest.fn();
const mockToast = jest.fn();
let mockTasks = [];
jest.mock('@react-navigation/native', () => ({ ...jest.requireActual('@react-navigation/native'), useFocusEffect: (effect) => require('react').useEffect(effect, [effect]) }));
jest.mock('../src/hooks/useProjectScope', () => () => mockScope);
jest.mock('../src/context/SprintContext', () => ({ useSprint: () => mockSprint }));
jest.mock('../src/context/TaskContext', () => ({ useTask: () => ({ tasks: mockTasks, getTasksByProject: () => mockTasks, refreshTasks: async () => {} }) }));
jest.mock('../src/context/DialogContext', () => ({ useDialog: () => ({ confirm: mockConfirm, toast: mockToast }) }));
jest.mock('../src/components/common/PersonAvatar', () => () => null);
jest.mock('../src/components/common/ScreenLayout', () => {
  const { View, Text } = require('react-native');
  return { ScreenLayout: ({ children }) => <View>{children}</View>, ScreenMessage: ({ title }) => <Text>{title}</Text> };
});
jest.mock('../src/components/task/TaskCard', () => () => null);

const active = { id: 1, name: 'Sprint 1', status: 'Active', taskIds: [1, 2], startDate: '2026-12-01', endDate: '2026-12-14' };
const navigation = { navigate: jest.fn(), replace: jest.fn() };
const render = async (Screen, params = {}) => { let tree; await act(async () => { tree = create(<Screen navigation={navigation} route={{ params }} />); }); return tree; };
const button = (tree, label) => tree.root.findAll((node) => node.props.label === label && node.props.onPress)[0];
const text = (tree) => JSON.stringify(tree.toJSON());

beforeEach(() => {
  jest.clearAllMocks();
  mockScope.canManage = false;
  mockTasks = [{ id: 1, status: 'Done' }, { id: 2, status: 'To Do' }];
  Object.assign(mockSprint, { sprints: [active], getSprintsByProject: () => mockSprint.sprints, getActiveSprint: () => mockSprint.sprints.find((item) => item.status === 'Active') || null, getSprintProgress: () => 50, refreshSprints: async () => {}, loadSprintTasks: async () => {}, completeSprint: jest.fn(async () => ({ success: true })), loadStatistics: jest.fn() });
});

test('a member can open the active sprint, but not plan one', async () => {
  const tree = await render(ProductBacklogScreen);
  await act(async () => { button(tree, 'View active sprint').props.onPress(); });
  expect(navigation.navigate).toHaveBeenCalledWith('SprintBacklog', expect.objectContaining({ sprintId: 1 }));
  mockSprint.sprints = [];
  const empty = await render(ProductBacklogScreen);
  expect(button(empty, 'Plan a sprint')).toBeUndefined();
  expect(text(empty)).toContain('An owner or admin starts the next sprint.');
});

test('only a manager can complete a sprint, after a confirmation that names the open tasks', async () => {
  expect(button(await render(SprintBacklogScreen, { sprintId: 1 }), 'Complete sprint')).toBeUndefined();
  mockScope.canManage = true;
  const tree = await render(SprintBacklogScreen, { sprintId: 1 });
  mockConfirm.mockResolvedValueOnce(false);
  await act(async () => { await button(tree, 'Complete sprint').props.onPress(); });
  expect(mockSprint.completeSprint).not.toHaveBeenCalled();
  mockConfirm.mockResolvedValueOnce(true);
  await act(async () => { await button(tree, 'Complete sprint').props.onPress(); });
  expect(mockConfirm.mock.calls[1][0].message).toMatch(/^1 unfinished task goes back/);
  expect(mockSprint.completeSprint).toHaveBeenCalledWith(7, 9, 1);
  expect(navigation.replace).toHaveBeenCalledWith('SprintReview', expect.objectContaining({ sprintId: 1 }));
  mockSprint.sprints = [{ ...active, status: 'Completed' }];
  expect(button(await render(SprintBacklogScreen, { sprintId: 1 }), 'Complete sprint')).toBeUndefined();
});

test('the backlog holds unplanned and reopened tasks, not finished ones of an old sprint', () => {
  const tasks = [{ id: 1, status: 'Done' }, { id: 2, status: 'To Do' }, { id: 3, status: 'To Do' }, { id: 4, status: 'To Do' }];
  const sprints = [{ status: 'Completed', taskIds: [1, 2] }, { status: 'Active', taskIds: [3] }];
  expect(selectBacklog(tasks, sprints).map((task) => task.id)).toEqual([2, 4]);
});

test('chart lines start and end on their values and stop at unknown days', () => {
  const { dots, segments } = toLine([4, 2, null], 100, 80, 4);
  expect(dots).toEqual([{ x: 0, y: 0 }, { x: 50, y: 40 }]);
  expect(segments).toHaveLength(1);
  const [line] = segments;
  const half = { x: (Math.cos(line.angle) * line.length) / 2, y: (Math.sin(line.angle) * line.length) / 2 };
  expect(line.left + line.length / 2 - half.x).toBeCloseTo(0);
  expect(line.top + half.y).toBeCloseTo(40);
});

test.each([[1, /1 task left, behind the ideal pace/, 0], [0, /All tasks are done/, 0], [1, /1 task left, ahead of/, 3]])('burndown says in words where the team stands (%s left)', async (remaining, message, ideal) => {
  let tree;
  await act(async () => { tree = create(<BurndownChart points={[{ date: '2026-12-01', ideal: 4, remaining: 4 }, { date: '2026-12-02', ideal, remaining }]} />); });
  expect(tree.root.findAll((node) => message.test(node.props.accessibilityLabel || '')).length).toBeGreaterThan(0);
});

test('the statistics screen shows real figures, empty states and errors', async () => {
  mockSprint.loadStatistics.mockResolvedValueOnce({ sprint: null, burndown: [], velocity: { sprints: [], average: 0 }, members: [{ id: 3, name: 'Mia', taskCount: 4, completedTaskCount: 1, activeTaskCount: 2, progressPercentage: 25 }, { id: 4, name: 'Adam', taskCount: 0 }] });
  const tree = await render(ScrumStatisticsScreen);
  for (const part of ['No sprint yet', 'No completed sprint yet', 'Mia', 'No tasks assigned']) expect(text(tree)).toContain(part);
  mockSprint.loadStatistics.mockRejectedValueOnce(new Error('down'));
  expect(text(await render(ScrumStatisticsScreen))).toContain('Could not load the statistics');
});
