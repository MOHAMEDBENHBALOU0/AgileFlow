import React from 'react';
import { Text, View } from 'react-native';
import AppIcon from '../common/AppIcon';
import PersonAvatar from '../common/PersonAvatar';
import PremiumCard from '../common/PremiumCard';
import PriorityIndicator from '../project/PriorityIndicator';
import TaskStatusBadge from './TaskStatusBadge';
import { formatCalendarDate, isPastDate } from '../../utils/formatters';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme';

// The one task card, used by lists, backlogs and boards. `children` adds actions.
export default function TaskCard({ task, member, onPress, showStatus = true, compact = false, children }) {
  const { colors, typography } = useTheme();
  const styles = useStyles();
  const assignee = task.assignee?.name || member?.name || member?.fullName || 'Unknown assignee';
  const overdue = task.status !== 'Done' && isPastDate(task.deadline);
  return (
    <PremiumCard style={[styles.card, compact && styles.compact]} onPress={onPress} accessibilityLabel={`${task.title}, ${task.status}, ${task.priority} priority, assigned to ${assignee}`}>
      <Text style={typography.strong} numberOfLines={2}>{task.title}</Text>
      <View style={styles.row}>
        {showStatus ? <TaskStatusBadge status={task.status} /> : null}
        <PriorityIndicator priority={task.priority} compact />
        {task.deadline ? (
          <View style={styles.inline}>
            <AppIcon name={overdue ? 'alert-circle' : 'calendar'} size={13} color={overdue ? colors.danger : colors.textMuted} />
            <Text style={[typography.caption, overdue && styles.overdue]}>{overdue ? 'Overdue, ' : ''}{formatCalendarDate(task.deadline)}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.footer}>
        <PersonAvatar userId={task.assigneeId ?? task.assignee?.id} avatarUrl={task.assignee?.avatarUrl} name={assignee} size={24} />
        <Text style={styles.assignee} numberOfLines={1}>{assignee}</Text>
        {children}
      </View>
    </PremiumCard>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  card: { marginBottom: 10 },
  compact: { padding: 13 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8, marginTop: 10 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  overdue: { color: colors.danger },
  footer: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: spacing.sm },
  assignee: { ...typography.caption, flex: 1 },
}));
