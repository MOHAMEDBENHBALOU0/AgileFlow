import React, { createContext, useContext, useMemo, useState } from 'react';
import { mockProjects } from '../data/mockProjects';
import { calculateProjectProgress } from '../utils/projectProgress';
import { useTask } from './TaskContext';

const ProjectContext = createContext(null);

function withCalculatedProgress(project) {
  return {
    ...project,
    tasks: project.tasks || [],
    progress: calculateProjectProgress(project.tasks || []),
  };
}

export function ProjectProvider({ children }) {
  const [projectRecords, setProjectRecords] = useState(mockProjects.map(withCalculatedProgress));
  const { getTasksByProject } = useTask();
  const projects = projectRecords.map((project) => {
    const tasks = getTasksByProject(project.id);
    return { ...project, tasks, progress: calculateProjectProgress(tasks) };
  });

  const getProjectForWorkspace = (workspaceId) =>
    projects.find((project) => project.workspaceId === workspaceId) || null;

  const createProject = (projectData) => {
    if (getProjectForWorkspace(projectData.workspaceId)) {
      return { success: false, error: 'This Workspace already has a Project.' };
    }

    const project = withCalculatedProgress({
      ...projectData,
      id: `project-${Date.now()}`,
    });
    setProjectRecords((currentProjects) => [...currentProjects, project]);
    return { success: true, project };
  };

  const updateProject = (projectId, projectData) => {
    const existingProject = projectRecords.find((project) => project.id === projectId);
    if (!existingProject) {
      return { success: false, error: 'Project could not be found.' };
    }

    const updatedProject = withCalculatedProgress({
      ...projectData,
      id: existingProject.id,
      workspaceId: existingProject.workspaceId,
      tasks: existingProject.tasks,
    });
    setProjectRecords((currentProjects) =>
      currentProjects.map((project) => (project.id === projectId ? updatedProject : project))
    );
    return { success: true, project: updatedProject };
  };

  const value = useMemo(
    () => ({ projects, getProjectForWorkspace, createProject, updateProject }),
    [projects, projectRecords]
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

export function useProject() {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error('useProject must be used inside a ProjectProvider');
  }
  return context;
}
