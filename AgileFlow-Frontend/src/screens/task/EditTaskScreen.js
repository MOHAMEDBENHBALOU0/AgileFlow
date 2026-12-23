import React, { useEffect, useState } from 'react';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import TaskForm from '../../components/task/TaskForm';
import { useDialog } from '../../context/DialogContext';
import { useTask } from '../../context/TaskContext';
import useActionFeedback from '../../hooks/useActionFeedback';
import useProjectScope from '../../hooks/useProjectScope';
import { validateTask } from '../../utils/validation';

const toValues = (task) => ({ title: task.title, description: task.description || '', priority: task.priority, status: task.status, assigneeId: task.assigneeId, startDate: task.startDate, deadline: task.deadline || '' });

export default function EditTaskScreen({ navigation, route }) {
  const { projectId, workspaceId, project, workspace, canManage, isResolving } = useProjectScope(route);
  const { getTask, updateTask, isMutating, isLoading } = useTask();
  const { toast } = useDialog();
  const [feedback, showFeedback] = useActionFeedback();
  const task = getTask(route.params?.taskId);
  const [values, setValues] = useState(task ? toValues(task) : null);
  const [errors, setErrors] = useState({});

  // Fills the form once when the task arrives after the screen opened.
  useEffect(() => { if (task) setValues((current) => current || toValues(task)); }, [task]);

  if (!task || !workspace || !values) {
    return isResolving || isLoading || (task && workspace)
      ? <ScreenMessage navigation={navigation} type="loading" title="Loading task" />
      : <ScreenMessage navigation={navigation} title="Task not found" message="It may have been deleted." />;
  }
  if (!canManage) return <ScreenMessage navigation={navigation} type="locked" title="You cannot edit this task" message="Only a workspace owner or admin can edit tasks." />;

  const setValue = (key, value) => { setValues((current) => ({ ...current, [key]: value })); setErrors({}); };
  const handleSave = async () => {
    const problem = validateTask(values);
    setErrors(problem || {});
    if (problem) return;
    const result = await updateTask(task.id, { ...values, title: values.title.trim(), description: values.description.trim() }, Number(workspaceId), Number(projectId));
    if (!result.success) { setErrors({ form: result.error }); showFeedback('error'); return; }
    toast('Task updated.');
    navigation.goBack();
  };

  return (
    <ScreenLayout form navigation={navigation} title="Edit task" subtitle={project?.name}>
      <TaskForm values={values} members={workspace.members || []} setValue={setValue} errors={errors} submitLabel="Save changes" loadingLabel="Saving…" loading={isMutating} feedback={feedback} onSubmit={handleSave} onCancel={() => navigation.goBack()} />
    </ScreenLayout>
  );
}
