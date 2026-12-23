import { useAuthentication } from '../context/AuthenticationContext';
import { useProject } from '../context/ProjectContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { canManageTasks, CURRENT_USER_ID } from '../utils/taskPermissions';

// Resolves the workspace, project and permissions named by the route params.
export default function useProjectScope(route) {
  const { projectId, workspaceId, currentUserId = CURRENT_USER_ID } = route.params || {};
  const { projects, isLoading: projectsLoading } = useProject();
  const { workspaces, isLoading: workspacesLoading } = useWorkspace();
  const { user } = useAuthentication();
  const effectiveUserId = currentUserId ?? user?.id;
  const workspace = workspaces.find((item) => item.id === Number(workspaceId));
  return {
    projectId,
    workspaceId,
    effectiveUserId,
    workspace,
    project: projects.find((item) => item.id === Number(projectId)),
    canManage: canManageTasks(workspace, effectiveUserId),
    isResolving: projectsLoading || workspacesLoading,
  };
}
