import { useEffect, useRef } from 'react';
import { useWorkspace } from '../context/WorkspaceContext';

// Calls back with the ids of workspaces that were in the list and no longer are, so each
// context can drop what it cached for them.
export default function useRemovedWorkspaces(onRemoved) {
  const { workspaces = [] } = useWorkspace();
  const known = useRef([]);
  const callback = useRef(onRemoved);
  useEffect(() => { callback.current = onRemoved; });
  useEffect(() => {
    const ids = workspaces.map((workspace) => Number(workspace.id));
    const removed = known.current.filter((id) => !ids.includes(id));
    known.current = ids;
    if (removed.length) callback.current(removed);
  }, [workspaces]);
}
