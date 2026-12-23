import React from 'react';
import { act, create } from 'react-test-renderer';
import { TaskProvider, useTask } from '../src/context/TaskContext';
import { useAuthentication } from '../src/context/AuthenticationContext';
import { useProject } from '../src/context/ProjectContext';
import { useWorkspace } from '../src/context/WorkspaceContext';

jest.mock('../src/context/AuthenticationContext', () => ({ useAuthentication: jest.fn() }));
jest.mock('../src/context/ProjectContext', () => ({ useProject: jest.fn() }));
jest.mock('../src/context/WorkspaceContext', () => ({ useWorkspace: jest.fn() }));

const api = {
  listTasks: jest.fn(), getTask: jest.fn(), createTask: jest.fn(), updateTask: jest.fn(), deleteTask: jest.fn(),
  listTaskComments: jest.fn(), addTaskComment: jest.fn(), listTaskAttachments: jest.fn(), uploadTaskAttachment: jest.fn(),
  downloadTaskAttachment: jest.fn(), deleteTaskAttachment: jest.fn(),
};
const refreshProjects = jest.fn().mockResolvedValue([]);
let taskContext;
function Probe() { taskContext = useTask(); return null; }

describe('TaskContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthentication.mockReturnValue({ api, status: 'authenticated' });
    useProject.mockReturnValue({ refreshProjects });
    useWorkspace.mockReturnValue({ workspaces: [] });
    api.listTasks.mockResolvedValue({ tasks: [{ id: 4, projectId: 9, title: 'Task', priority: 'High', status: 'To Do', assignee: { id: 3, fullName: 'Alex' }, start_date: '2026-12-01', deadline: null }] });
    api.listTaskComments.mockResolvedValue({ comments: [] });
    api.listTaskAttachments.mockResolvedValue({ attachments: [] });
  });

  test('loads backend tasks into the shared context', async () => {
    await act(async () => { create(<TaskProvider><Probe /></TaskProvider>); });
    await act(async () => { await taskContext.refreshTasks(7, 9); });
    expect(taskContext.getTask(4)).toMatchObject({ id: 4, workspaceId: 7, projectId: 9, assigneeId: 3 });
  });

  test('creates, updates status, and deletes through the API', async () => {
    api.createTask.mockResolvedValue({ task: { id: 4, projectId: 9, title: 'Task', status: 'To Do', priority: 'Medium', assignee: { id: 3, fullName: 'Alex' }, start_date: '2026-12-01' } });
    api.updateTask.mockResolvedValue({ task: { id: 4, projectId: 9, title: 'Task', status: 'Done', priority: 'Medium', assignee: { id: 3, fullName: 'Alex' }, start_date: '2026-12-01' } });
    api.deleteTask.mockResolvedValue({ message: 'Task deleted' });
    await act(async () => { create(<TaskProvider><Probe /></TaskProvider>); });
    await act(async () => { await taskContext.createTask({ workspaceId: 7, projectId: 9, title: 'Task', assigneeId: 3, startDate: '2026-12-01', status: 'To Do', priority: 'Medium' }); });
    await act(async () => { await taskContext.updateTaskStatus(4, 'Done', 7, 9); });
    await act(async () => { await taskContext.deleteTask(4, 7, 9); });
    expect(api.createTask).toHaveBeenCalledWith(7, 9, expect.objectContaining({ assignee_id: 3 }));
    expect(api.updateTask).toHaveBeenCalledWith(7, 9, 4, { status: 'Done' });
    expect(api.deleteTask).toHaveBeenCalledWith(7, 9, 4);
    expect(refreshProjects).toHaveBeenCalledWith(7);
  });

  test('loads comments and uploads binary attachment data, then refreshes metadata', async () => {
    api.addTaskComment.mockResolvedValue({ comment: { id: 2, taskId: 4, authorId: 3, authorName: 'Alex', body: 'Hello' } });
    api.uploadTaskAttachment.mockResolvedValue({ attachment: { id: 8, taskId: 4, fileName: 'spec.pdf', mimeType: 'application/pdf', fileSize: 12 } });
    await act(async () => { create(<TaskProvider><Probe /></TaskProvider>); });
    await act(async () => { await taskContext.refreshTasks(7, 9); });
    await act(async () => { await taskContext.loadComments(4, 7, 9); await taskContext.loadAttachments(4, 7, 9); });
    await act(async () => { await taskContext.addComment(4, { text: 'Hello' }, 7, 9); await taskContext.addAttachment(4, { name: 'spec.pdf', type: 'application/pdf', fileSize: 12, uri: 'file:///spec.pdf' }, 7, 9); });
    expect(api.addTaskComment).toHaveBeenCalledWith(7, 9, 4, 'Hello');
    expect(api.uploadTaskAttachment).toHaveBeenCalledWith(7, 9, 4, { uri: 'file:///spec.pdf', name: 'spec.pdf', mimeType: 'application/pdf' }, { onProgress: undefined });
    expect(api.listTaskAttachments).toHaveBeenCalledTimes(2);
    expect(taskContext.getTask(4).comments[0].text).toBe('Hello');
  });

  test('does not duplicate a comment when the same persisted comment is received again', async () => {
    api.addTaskComment.mockResolvedValue({ comment: { id: 2, taskId: 4, authorId: 3, authorName: 'Alex', body: 'Hello' } });
    await act(async () => { create(<TaskProvider><Probe /></TaskProvider>); });
    await act(async () => { await taskContext.refreshTasks(7, 9); });
    await act(async () => { await taskContext.addComment(4, { text: 'Hello' }, 7, 9); });
    await act(async () => { await taskContext.addComment(4, { text: 'Hello' }, 7, 9); });
    expect(taskContext.getTask(4).comments).toHaveLength(1);
  });

  test('returns a user-facing error and no fake task when the API fails', async () => {
    api.listTasks.mockRejectedValue(new Error('Task service unavailable'));
    await act(async () => { create(<TaskProvider><Probe /></TaskProvider>); });
    await act(async () => { await taskContext.refreshTasks(7, 9); });
    expect(taskContext.tasks).toEqual([]);
    expect(taskContext.error).toBe('Task service unavailable');
  });
});
