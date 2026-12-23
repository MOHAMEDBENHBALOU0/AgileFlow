import React from 'react';
import { RefreshControl, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import AppIcon from '../common/AppIcon';
import IconButton from '../common/IconButton';
import PremiumButton from '../common/PremiumButton';
import TaskCard from './TaskCard';
import { taskStatuses, taskStatusLooks } from './TaskStatusBadge';
import { useDialog } from '../../context/DialogContext';
import { canUpdateTaskStatus } from '../../utils/taskPermissions';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { layout, radii } from '../../theme';

const COLUMN_GAP = 12;

// Status columns shared by the Kanban board and the Sprint board.
export default function TaskBoard({ tasks, columns = taskStatuses, workspace, userId, savingId, onOpen, onMove, refreshing = false, onRefresh }) {
  const { colors, tones } = useTheme();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const { choose } = useDialog();
  const columnWidth = Math.min(310, Math.round(width * 0.8));

  const chooseStatus = async (task) => {
    const status = await choose({
      title: 'Move task',
      message: task.title,
      options: taskStatuses.filter((item) => item !== task.status).map((item) => ({ value: item, label: item, ...taskStatusLooks[item] })),
    });
    if (status) onMove(task, status);
  };

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={columnWidth + COLUMN_GAP} snapToAlignment="start" style={styles.board} contentContainerStyle={styles.content}>
      {columns.map((column) => {
        const columnTasks = tasks.filter((task) => task.status === column);
        const look = taskStatusLooks[column];
        return (
          <View key={column} style={[styles.column, { width: columnWidth }]}>
            <View style={styles.header}>
              <AppIcon name={look.icon} size={16} color={tones[look.tone].fg} />
              <Text accessibilityRole="header" style={styles.title}>{column}</Text>
              <Text style={styles.count}>{columnTasks.length}</Text>
            </View>
            <ScrollView
              nestedScrollEnabled
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.cards}
              refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.indigo} colors={[colors.accent]} progressBackgroundColor={colors.surfaceRaised} /> : undefined}
            >
              {columnTasks.length ? columnTasks.map((task) => {
                const next = taskStatuses[taskStatuses.indexOf(task.status) + 1];
                return (
                  <View key={task.id}>
                    <TaskCard compact showStatus={false} task={task} member={workspace.members?.find((item) => item.id === task.assigneeId)} onPress={() => onOpen(task)} />
                    {canUpdateTaskStatus(task, workspace, userId) ? (
                      <View style={styles.actions}>
                        {next ? <PremiumButton size="sm" variant="secondary" icon="arrow-right" label={next} accessibilityLabel={`Move ${task.title} to ${next}`} loading={savingId === task.id} disabled={Boolean(savingId)} style={styles.next} onPress={() => onMove(task, next)} /> : <View style={styles.next} />}
                        <IconButton icon="more" variant="plain" label={`Choose a status for ${task.title}`} disabled={Boolean(savingId)} style={styles.more} onPress={() => chooseStatus(task)} />
                      </View>
                    ) : null}
                  </View>
                );
              }) : <Text style={styles.empty}>No tasks</Text>}
            </ScrollView>
          </View>
        );
      })}
    </ScrollView>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  board: { flex: 1 },
  content: { gap: COLUMN_GAP, paddingHorizontal: layout.gutter, paddingBottom: 14 },
  column: { flex: 1, backgroundColor: colors.backgroundRaised, borderWidth: 1, borderColor: colors.border, borderRadius: radii.lg, borderCurve: 'continuous', overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.border },
  title: { ...typography.strong, flex: 1 },
  count: { ...typography.caption, fontWeight: '600' },
  cards: { flexGrow: 1, padding: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -2, marginBottom: 14 },
  next: { flex: 1 },
  more: { height: 40 },
  empty: { ...typography.muted, textAlign: 'center', marginTop: 32 },
}));
