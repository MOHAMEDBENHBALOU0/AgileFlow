import { useState } from 'react';
import { useDialog } from '../context/DialogContext';
import { useTask } from '../context/TaskContext';

// Changes a task status, tracks which task is saving and reports a failure.
export default function useStatusChange(workspaceId, projectId) {
  const { updateTaskStatus } = useTask();
  const { toast } = useDialog();
  const [savingId, setSavingId] = useState(null);

  const changeStatus = async (task, status) => {
    if (savingId || task.status === status) return;
    setSavingId(task.id);
    const result = await updateTaskStatus(task.id, status, workspaceId, projectId);
    setSavingId(null);
    if (result.success) toast(`Moved to ${status}.`);
    else toast(result.error, 'danger');
  };

  return { savingId, changeStatus };
}
