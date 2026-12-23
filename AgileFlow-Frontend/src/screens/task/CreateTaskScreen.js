import React, { useState } from 'react';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import TaskForm from '../../components/task/TaskForm';
import { useDialog } from '../../context/DialogContext';
import { useTask } from '../../context/TaskContext';
import useActionFeedback from '../../hooks/useActionFeedback';
import useProjectScope from '../../hooks/useProjectScope';
import { validateTask } from '../../utils/validation';

const initialValues = { title: '', description: '', priority: 'Medium', status: 'To Do', assigneeId: '', startDate: '', deadline: '' };

export default function CreateTaskScreen({ navigation, route }) {
  const { projectId, workspaceId, project, workspace, canManage, isResolving } = useProjectScope(route);
  const { createTask, isMutating } = useTask();
  const { toast } = useDialog();
  const [feedback, showFeedback] = useActionFeedback();
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const setValue = (key, value) => { setValues((current) => ({ ...current, [key]: value })); setErrors({}); };

  if (!workspace && isResolving) return <ScreenMessage navigation={navigation} type="loading" title="Loading project" />;
  if (!workspace || !canManage) return <ScreenMessage navigation={navigation} type="locked" title="You cannot create tasks here" message="Only a workspace owner or admin can create tasks." />;

  const handleCreate = async () => {
    const problem = validateTask(values);
    setErrors(problem || {});
    if (problem) return;
    const result = await createTask({ ...values, projectId: Number(projectId), workspaceId: Number(workspaceId), title: values.title.trim(), description: values.description.trim() });
    if (!result.success) { setErrors({ form: result.error }); showFeedback('error'); return; }
    toast('Task created.');
    navigation.goBack();
  };

  return (
    <ScreenLayout form navigation={navigation} title="Create task" subtitle={project?.name}>
      <TaskForm values={values} members={workspace.members || []} setValue={setValue} errors={errors} submitLabel="Create task" loadingLabel="Creating…" loading={isMutating} feedback={feedback} onSubmit={handleCreate} onCancel={() => navigation.goBack()} />
    </ScreenLayout>
  );
}
