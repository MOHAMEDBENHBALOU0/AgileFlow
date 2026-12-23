import React from 'react';
import { Text, View } from 'react-native';
import AppIcon from '../common/AppIcon';
import PersonAvatar from '../common/PersonAvatar';
import Chips from '../common/Chips';
import DateField from '../common/DateField';
import FormActions from '../common/FormActions';
import PremiumCard from '../common/PremiumCard';
import PressableScale from '../common/PressableScale';
import TextField from '../common/TextField';
import { taskPriorities, taskStatuses, taskStatusLooks } from './TaskStatusBadge';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

const statusOptions = taskStatuses.map((status) => ({ value: status, label: status, icon: taskStatusLooks[status].icon }));

export default function TaskForm({ values, members, setValue, errors = {}, submitLabel, loadingLabel, loading, feedback, onSubmit, onCancel }) {
  const { colors, typography } = useTheme();
  const styles = useStyles();
  const set = (key) => (value) => setValue(key, value);
  return (
    <PremiumCard>
      <TextField label="Title" required value={values.title} onChangeText={set('title')} error={errors.title} placeholder="e.g. Prepare release notes" maxLength={100} />
      <TextField label="Description" value={values.description} onChangeText={set('description')} placeholder="What needs to be done?" multiline showCount maxLength={300} />
      <Chips label="Priority" options={taskPriorities} value={values.priority} onChange={set('priority')} />
      <Chips label="Status" options={statusOptions} value={values.status} onChange={set('status')} />

      <Text style={styles.label}>Assignee<Text style={styles.required}> *</Text></Text>
      <View accessibilityRole="radiogroup" style={styles.members}>
        {members.map((member) => {
          const selected = values.assigneeId === member.id;
          return (
            <PressableScale key={member.id} scaleTo={0.985} accessibilityRole="radio" accessibilityLabel={`${member.name}, ${member.role}`} accessibilityState={{ checked: selected }} style={[styles.member, selected && styles.selected]} onPress={() => setValue('assigneeId', member.id)}>
              <PersonAvatar userId={member.id} avatarUrl={member.avatarUrl} name={member.name} size={34} />
              <View style={styles.memberCopy}>
                <Text style={typography.strong} numberOfLines={1}>{member.name}</Text>
                <Text style={typography.caption}>{member.role}</Text>
              </View>
              <AppIcon name={selected ? 'check-circle' : 'circle'} size={21} color={selected ? colors.indigo : colors.borderStrong} />
            </PressableScale>
          );
        })}
        {!members.length ? <Text style={typography.muted}>No members are available.</Text> : null}
        {errors.assigneeId ? <Text accessibilityLiveRegion="polite" style={styles.error}>{errors.assigneeId}</Text> : null}
      </View>

      <DateField label="Start date" required value={values.startDate} onChange={set('startDate')} error={errors.startDate} placeholder="Select start date" />
      <DateField label="Deadline" value={values.deadline} onChange={set('deadline')} error={errors.deadline} placeholder="No deadline" optional />
      <FormActions errors={errors} submitLabel={submitLabel} loadingLabel={loadingLabel} loading={loading} feedback={feedback} onSubmit={onSubmit} onCancel={onCancel} />
    </PremiumCard>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  label: { ...typography.label, marginBottom: 8 },
  required: { color: colors.indigo },
  members: { gap: 8, marginBottom: spacing.md },
  member: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, borderCurve: 'continuous', backgroundColor: colors.surfaceMuted, paddingHorizontal: 12, paddingVertical: 9 },
  memberCopy: { flex: 1 },
  selected: { borderColor: colors.accent, backgroundColor: colors.indigoSoft },
  error: { ...typography.caption, color: colors.danger },
}));
