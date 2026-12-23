import React, { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import ProjectForm from '../../components/project/ProjectForm';
import { useAuthentication } from '../../context/AuthenticationContext';
import { useDialog } from '../../context/DialogContext';
import { useProject } from '../../context/ProjectContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import useActionFeedback from '../../hooks/useActionFeedback';
import { validateProject } from '../../utils/validation';

const toValues = (project) => ({
  name: project.name, description: project.description || '', image: project.image || '', startDate: project.startDate, deadline: project.deadline || '', status: project.status, priority: project.priority,
});

export default function EditProjectScreen({ navigation, route }) {
  const { projects, updateProject, uploadProjectImage, isMutating, isLoading } = useProject();
  const project = projects.find((item) => Number(item.id) === Number(route.params?.projectId));
  const { workspaces, listMembers } = useWorkspace();
  const { user } = useAuthentication();
  const { toast } = useDialog();
  const [feedback, showFeedback] = useActionFeedback();
  const workspace = workspaces.find((item) => Number(item.id) === Number(route.params?.workspaceId || project?.workspaceId));
  const membership = workspace?.members?.find((member) => Number(member.id) === Number(user?.id));
  const canManageProject = membership?.role === 'Owner' || membership?.role === 'Admin';
  const [permissionsReady, setPermissionsReady] = useState(false);
  useFocusEffect(useCallback(() => {
    let active = true;
    setPermissionsReady(false);
    if (workspace?.id) listMembers(workspace.id).catch(() => {}).finally(() => { if (active) setPermissionsReady(true); });
    else setPermissionsReady(true);
    return () => { active = false; };
  }, [listMembers, workspace?.id]));
  const [values, setValues] = useState(project ? toValues(project) : null);
  const [errors, setErrors] = useState({});
  const [imageAsset, setImageAsset] = useState(null);

  // Fills the form once when the project arrives after the screen opened.
  useEffect(() => { if (project) setValues((current) => current || toValues(project)); }, [project]);

  if (!project || !values) {
    return isLoading || project
      ? <ScreenMessage navigation={navigation} type="loading" title="Loading project" />
      : <ScreenMessage navigation={navigation} title="Project not found" message="It may have been removed, or you may no longer have access." />;
  }
  if (!permissionsReady && !canManageProject) return <ScreenMessage navigation={navigation} type="loading" title="Checking your access" />;
  if (!canManageProject) return <ScreenMessage navigation={navigation} type="locked" title="You cannot edit this project" message="Only a workspace owner or admin can edit it." />;

  const setValue = (key, value) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors({});
  };

  const handleSave = async () => {
    const problem = validateProject(values);
    setErrors(problem || {});
    if (problem) return;

    // An unchanged image is left out, so its stored path is not replaced by this phone's full address.
    const image = imageAsset || values.image === project.image ? undefined : values.image;
    const result = await updateProject(project.id, { ...values, image, name: values.name.trim(), description: values.description.trim() });
    let failure = result.success ? '' : result.error;
    if (!failure && imageAsset) {
      const upload = await uploadProjectImage(project.id, imageAsset);
      if (!upload.success) failure = upload.error;
    }
    if (failure) { setErrors({ form: failure }); showFeedback('error'); return; }
    toast('Project updated.');
    navigation.goBack();
  };

  return (
    <ScreenLayout form navigation={navigation} title="Edit project" subtitle={project.name}>
      <ProjectForm values={values} setValue={setValue} onImageAssetChange={setImageAsset} errors={errors} submitLabel="Save changes" loadingLabel="Saving…" loading={isMutating} feedback={feedback} onSubmit={handleSave} onCancel={() => navigation.goBack()} />
    </ScreenLayout>
  );
}
