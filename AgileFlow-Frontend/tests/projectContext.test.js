import React from 'react';
import { act, create } from 'react-test-renderer';
import { ProjectProvider, useProject } from '../src/context/ProjectContext';
import { useAuthentication } from '../src/context/AuthenticationContext';
import { useWorkspace } from '../src/context/WorkspaceContext';

jest.mock('../src/context/AuthenticationContext', () => ({ useAuthentication: jest.fn() }));
jest.mock('../src/context/WorkspaceContext', () => ({ useWorkspace: jest.fn() }));

const api = { listProjects: jest.fn(), getProject: jest.fn(), createProject: jest.fn(), updateProject: jest.fn() };
let projectContext;
function Probe() { projectContext = useProject(); return null; }

describe('ProjectContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuthentication.mockReturnValue({ api, status: 'authenticated' });
    useWorkspace.mockReturnValue({ workspaces: [{ id: 7, name: 'Workspace' }] });
    api.listProjects.mockResolvedValue({ projects: [{ id: 21, workspaceId: 7, name: 'Project', description: null, image: null, start_date: '2026-01-01', deadline: null, status: 'on_hold', priority: 'high', progress: 42 }] });
  });

  test('loads real projects and keeps backend progress', async () => {
    await act(async () => { create(<ProjectProvider><Probe /></ProjectProvider>); });
    expect(projectContext.projects[0]).toMatchObject({ id: 21, workspaceId: 7, startDate: '2026-01-01', status: 'On Hold', priority: 'High', progress: 42 });
  });

  test('creates a project using backend enum/date fields', async () => {
    api.createProject.mockResolvedValue({ project: { id: 22, workspaceId: 7, name: 'New', start_date: '2026-02-01', status: 'active', priority: 'medium', progress: 0 } });
    await act(async () => { create(<ProjectProvider><Probe /></ProjectProvider>); });
    const result = await projectContext.createProject({ workspaceId: 7, name: 'New', startDate: '2026-02-01', status: 'Active', priority: 'Medium' });
    expect(api.createProject).toHaveBeenCalledWith(7, expect.objectContaining({ start_date: '2026-02-01', status: 'active', priority: 'medium' }));
    expect(result.success).toBe(true);
  });

  test('updates a project and refreshes its workspace', async () => {
    api.updateProject.mockResolvedValue({ project: { id: 21, workspaceId: 7, name: 'Updated', start_date: '2026-01-01', status: 'completed', priority: 'low', progress: 100 } });
    await act(async () => { create(<ProjectProvider><Probe /></ProjectProvider>); });
    const result = await projectContext.updateProject(21, { name: 'Updated', status: 'Completed', priority: 'Low' });
    expect(api.updateProject).toHaveBeenCalledWith(7, 21, expect.objectContaining({ status: 'completed', priority: 'low' }));
    expect(result.success).toBe(true);
  });

  test('reports API errors and preserves an empty state', async () => {
    api.listProjects.mockRejectedValue(new Error('Project service unavailable'));
    await act(async () => { create(<ProjectProvider><Probe /></ProjectProvider>); });
    expect(projectContext.projects).toEqual([]);
    expect(projectContext.error).toBe('Project service unavailable');
  });
});
