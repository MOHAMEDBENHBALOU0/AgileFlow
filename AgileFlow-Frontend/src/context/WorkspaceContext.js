import React, { createContext, useContext, useMemo, useState } from 'react';
import { mockWorkspaces } from '../data/mockWorkspaces';

export const MAX_WORKSPACES = 5;

const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const [workspaces, setWorkspaces] = useState(mockWorkspaces);

  const createWorkspace = ({ name, description, imageUri }) => {
    if (workspaces.length >= MAX_WORKSPACES) {
      return { success: false, error: 'You can belong to a maximum of 5 Workspaces.' };
    }

    const workspace = {
      id: `workspace-${Date.now()}`,
      name,
      description: description || 'A new AgileFlow Workspace.',
      imageUri: imageUri || '',
      memberCount: 1,
      avatarColor: '#2563EB',
      members: [{ id: 'member-alex', name: 'Alex Morgan', role: 'Owner' }],
    };

    setWorkspaces((currentWorkspaces) => [...currentWorkspaces, workspace]);
    return { success: true, workspace };
  };

  const value = useMemo(
    () => ({ workspaces, createWorkspace, maxWorkspaces: MAX_WORKSPACES }),
    [workspaces]
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);

  if (!context) {
    throw new Error('useWorkspace must be used inside a WorkspaceProvider');
  }

  return context;
}
