import React, { useCallback, useEffect, useState } from 'react';
import { Text } from 'react-native';
import Notice from '../../components/common/Notice';
import PremiumButton from '../../components/common/PremiumButton';
import PremiumCard from '../../components/common/PremiumCard';
import { ScreenLayout, ScreenMessage } from '../../components/common/ScreenLayout';
import TextField from '../../components/common/TextField';
import { useSprint } from '../../context/SprintContext';
import useActionFeedback from '../../hooks/useActionFeedback';
import useProjectScope from '../../hooks/useProjectScope';
import { createStyles } from '../../context/ThemeContext';

export default function SprintRetrospectiveScreen({ navigation, route }) {
  const styles = useStyles();
  const { sprintId } = route.params || {};
  const { workspaceId, projectId, workspace, canManage } = useProjectScope(route);
  const { sprints, getSprintDetails, updateRetrospective, isMutating } = useSprint();
  const sprint = sprints.find((item) => item.id === Number(sprintId));
  const loadedSprintId = sprint?.id;
  const savedNote = sprint?.retrospectiveNote || '';
  const [note, setNote] = useState(savedNote);
  const [error, setError] = useState('');
  const [feedback, showFeedback] = useActionFeedback();
  const load = useCallback(() => {
    setError('');
    getSprintDetails(workspaceId, projectId, sprintId).catch((requestError) => setError(requestError?.message || 'Could not load the sprint.'));
  }, [getSprintDetails, workspaceId, projectId, sprintId]);
  useEffect(() => { if (loadedSprintId) setNote(savedNote); else load(); }, [loadedSprintId, savedNote, load]);

  if (!sprint) {
    return error
      ? <ScreenMessage navigation={navigation} type="error" title="Could not load the sprint" message={error} onRetry={load} />
      : <ScreenMessage navigation={navigation} type="loading" title="Loading sprint" />;
  }

  const save = async () => {
    setError('');
    const result = await updateRetrospective(workspaceId, projectId, sprintId, note);
    if (!result.success) setError(result.error);
    showFeedback(result.success ? 'success' : 'error');
  };
  // The backend only accepts notes from owners and admins.
  const isReadOnly = Boolean(workspace) && !canManage;

  return (
    <ScreenLayout form navigation={navigation} eyebrow="Retrospective" title={sprint.name} subtitle="One shared note for what the team learned.">
      <PremiumCard>
        <Notice message={error} />
        {isReadOnly ? (
          <>
            <Text style={styles.note}>{savedNote || 'No retrospective note has been saved.'}</Text>
            <Notice tone="indigo" message="Only a workspace owner or admin can edit this note." style={styles.hint} />
          </>
        ) : (
          <>
            <TextField label="Retrospective note" value={note} onChangeText={setNote} multiline showCount maxLength={10000} placeholder="What went well, what could improve, and what happens next?" inputStyle={styles.input} />
            <PremiumButton label="Save note" loadingLabel="Saving…" loading={isMutating} disabled={note === savedNote && !feedback} feedback={feedback} feedbackLabel={feedback === 'success' ? 'Saved' : 'Could not save'} onPress={save} />
          </>
        )}
      </PremiumCard>
    </ScreenLayout>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  input: { minHeight: 190 },
  note: { ...typography.body, color: colors.navySoft, marginBottom: 16 },
  hint: { marginBottom: 0 },
}));
