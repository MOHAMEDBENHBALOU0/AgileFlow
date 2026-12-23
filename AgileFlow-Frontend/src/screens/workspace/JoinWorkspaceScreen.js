import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import Notice from '../../components/common/Notice';
import PremiumButton from '../../components/common/PremiumButton';
import PremiumCard from '../../components/common/PremiumCard';
import { ScreenLayout } from '../../components/common/ScreenLayout';
import ScreenState from '../../components/common/ScreenState';
import TextField from '../../components/common/TextField';
import { useWorkspace } from '../../context/WorkspaceContext';
import useActionFeedback from '../../hooks/useActionFeedback';

export default function JoinWorkspaceScreen({ navigation }) {
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [isPending, setIsPending] = useState(false);
  const [feedback, showFeedback] = useActionFeedback();
  const { submitJoinRequest, isMutating } = useWorkspace();

  const handleJoinRequest = async () => {
    if (isMutating) return;
    const code = joinCode.trim();
    if (!code) { setError('Enter the join code.'); return; }

    setError('');
    const result = await submitJoinRequest(code);
    if (!result.success) { setError(result.error); showFeedback('error'); return; }
    setIsPending(true);
  };

  return (
    <ScreenLayout form navigation={navigation} title="Join a workspace" subtitle="Use the code shared by a workspace owner or admin.">
      <PremiumCard>
        {isPending ? (
          <ScreenState
            type="success"
            title="Request sent"
            message="An owner or admin must accept your request before the workspace appears in your list."
            actionLabel="Back to workspaces"
            onAction={() => navigation.goBack()}
          />
        ) : (
          <>
            <TextField
              label="Join code"
              required
              icon="key"
              value={joinCode}
              onChangeText={(value) => { setJoinCode(value.toUpperCase()); setError(''); }}
              error={error}
              placeholder="e.g. TEAM-2026"
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="send"
              onSubmitEditing={handleJoinRequest}
              inputStyle={styles.code}
            />
            <Notice tone="indigo" message="Your request is reviewed first, so you will not be added right away." />
            <PremiumButton label="Send join request" loadingLabel="Sending…" loading={isMutating} feedback={feedback} feedbackLabel="Could not send" onPress={handleJoinRequest} />
          </>
        )}
      </PremiumCard>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({ code: { fontWeight: '600', letterSpacing: 1.2 } });
