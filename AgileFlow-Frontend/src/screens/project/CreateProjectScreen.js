import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import ProjectForm from '../../components/project/ProjectForm';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useDialog } from '../../context/DialogContext';
import { useProject } from '../../context/ProjectContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import useActionFeedback from '../../hooks/useActionFeedback';
import { validateProject } from '../../utils/validation';

const initialValues = {
  name: '', description: '', image: '', startDate: '', deadline: '', status: 'Active', priority: 'Medium',
};

export default function CreateProjectScreen({ navigation, route }) {
  const workspaceId = route.params?.workspaceId;
  const { createProject, uploadProjectImage, getProjectForWorkspace, isMutating } = useProject();
  const { workspaces, listMembers } = useWorkspace();
  const { user } = useAuthentication();
  const { toast } = useDialog();
  const [feedback, showFeedback] = useActionFeedback();
  const workspace = workspaces.find((item) => Number(item.id) === Number(workspaceId));
  const membership = workspace?.members?.find((member) => Number(member.id) === Number(user?.id));
  const canManageProject = membership?.role === 'Owner' || membership?.role === 'Admin';
  const [permissionsReady, setPermissionsReady] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    setPermissionsReady(false);
    listMembers(workspaceId).catch(() => {}).finally(() => { if (active) setPermissionsReady(true); });
    return () => { active = false; };
  }, [listMembers, workspaceId]));
  const [values, setValues] = useState(initialValues);
  const [imageAsset, setImageAsset] = useState(null);
  const [errors, setErrors] = useState({});

  if (!permissionsReady && !canManageProject) return <ScreenMessage navigation={navigation} type="loading" title="Checking your access" />;
  if (!workspace || !canManageProject) {
    return <ScreenMessage navigation={navigation} type="locked" title="You cannot create a project here" message="Only a workspace owner or admin can create the project." />;
  }

  const setValue = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors({});
  };

  const handleCreate = async () => {
    const problem = getProjectForWorkspace(workspaceId) ? { form: 'This workspace already has a project.' } : validateProject(values);
    setErrors(problem || {});
    if (problem) return;

    const result = await createProject({ ...values, image: imageAsset ? '' : values.image, workspaceId, name: values.name.trim(), description: values.description.trim() });
    if (!result.success) { setErrors({ form: result.error }); showFeedback('error'); return; }

    // The project exists from here on, so a failed image must not invite a second create.
    let uploadError = '';
    if (imageAsset) {
      const upload = await uploadProjectImage(result.project.id, imageAsset, workspaceId);
      if (!upload.success) uploadError = upload.error;
    }
    if (uploadError) toast(`Project created, but the image was not uploaded. ${uploadError}`, 'danger');
    else toast('Project created.');
    navigation.replace('ProjectOverview', { workspaceId });
  };

  return (
    <ScreenLayout form navigation={navigation} title="Create project" subtitle={`The project of ${workspace.name}. Each workspace has one.`}>
      <ProjectForm values={values} setValue={setValue} onImageAssetChange={setImageAsset} errors={errors} submitLabel="Create project" loadingLabel="Creating…" loading={isMutating} feedback={feedback} onSubmit={handleCreate} onCancel={() => navigation.goBack()} />
    </ScreenLayout>
  );
}
