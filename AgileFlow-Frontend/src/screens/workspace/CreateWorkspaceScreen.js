import React, { useState } from 'react';
import FormActions from '../../components/common/FormActions';
import ImagePickerField from '../../components/common/ImagePickerField';
import Notice from '../../components/common/Notice';
import PremiumCard from '../../components/common/PremiumCard';
import { ScreenLayout } from '../../components/common/ScreenLayout';
import TextField from '../../components/common/TextField';
import { useDialog } from '../../context/DialogContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import useActionFeedback from '../../hooks/useActionFeedback';

export default function CreateWorkspaceScreen({ navigation }) {
  const { createWorkspace, uploadWorkspaceImage, maxWorkspaces, isMutating } = useWorkspace();
  const { toast } = useDialog();
  const [feedback, showFeedback] = useActionFeedback();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUri, setImageUri] = useState('');
  const [imageAsset, setImageAsset] = useState(null);
  const [nameError, setNameError] = useState('');
  const [error, setError] = useState('');

  const handleCreate = async () => {
    const trimmedName = name.trim();
    setError('');
    if (!trimmedName) { setNameError('Workspace name is required.'); return; }

    const result = await createWorkspace({ name: trimmedName, description: description.trim(), imageUri: imageAsset ? '' : imageUri.trim() });
    if (!result.success) { setError(result.error); showFeedback('error'); return; }

    // The workspace exists from here on, so a failed image must not invite a second create.
    let uploadError = '';
    if (imageAsset) {
      const upload = await uploadWorkspaceImage(result.workspace.id, imageAsset);
      if (!upload.success) uploadError = upload.error;
    }
    if (uploadError) toast(`Workspace created, but the image was not uploaded. ${uploadError}`, 'danger');
    else toast(`${trimmedName} is ready.`);
    navigation.goBack();
  };

  return (
    <ScreenLayout form navigation={navigation} title="Create workspace" subtitle="Set up a shared space for your team.">
      <PremiumCard>
        <TextField label="Workspace name" required value={name} onChangeText={(value) => { setName(value); setNameError(''); }} error={nameError} placeholder="e.g. Product Launch" autoCapitalize="words" maxLength={60} />
        <TextField label="Description" value={description} onChangeText={setDescription} placeholder="What is this workspace for?" multiline showCount maxLength={180} />
        <ImagePickerField label="Workspace image (optional)" value={imageUri} onChange={(value) => { setImageUri(value); setImageAsset(null); }} onAssetChange={setImageAsset} fallbackLetter={name || 'W'} />
        <Notice tone="indigo" message={`You can belong to up to ${maxWorkspaces} workspaces.`} />
        <FormActions errors={{ form: error || nameError }} submitLabel="Create workspace" loadingLabel="Creating…" loading={isMutating} feedback={feedback} onSubmit={handleCreate} onCancel={() => navigation.goBack()} />
      </PremiumCard>
    </ScreenLayout>
  );
}
