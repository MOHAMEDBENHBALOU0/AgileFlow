import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import AppIcon from '../../components/common/AppIcon';
import AppScreen from '../../components/common/AppScreen';
import Chips from '../../components/common/Chips';
import Notice from '../../components/common/Notice';
import PressableScale from '../../components/common/PressableScale';
import ScreenHeader from '../../components/common/ScreenHeader';
import ScreenState from '../../components/common/ScreenState';
import SkeletonList from '../../components/common/Skeleton';
import { useDialog } from '../../context/DialogContext';
import { useNotifications } from '../../context/NotificationContext';
import useRefresh from '../../hooks/useRefresh';
import { formatRelativeTime } from '../../utils/formatters';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { layout, radii, spacing } from '../../theme';

const categories = [
  { value: 'all', label: 'All' },
  { value: 'chat', label: 'Chat', icon: 'message-circle', tone: 'violet' },
  { value: 'taskAssignments', label: 'Assignments', icon: 'user-plus', tone: 'indigo' },
  { value: 'taskUpdates', label: 'Task updates', icon: 'activity', tone: 'warning' },
  { value: 'comments', label: 'Comments', icon: 'message-square', tone: 'indigo' },
  { value: 'workspaceRequests', label: 'Workspace', icon: 'briefcase', tone: 'success' },
];

function categoryFor(item) {
  if (item.type === 'chat_message_received' || item.relatedType === 'conversation') return 'chat';
  if (item.type === 'task_assigned') return 'taskAssignments';
  if (item.type === 'comment_added') return 'comments';
  if (item.type === 'join_request_accepted' || item.type === 'join_request_rejected') return 'workspaceRequests';
  return 'taskUpdates';
}

export default function NotificationScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { notifications, unreadCount, isLoading, error, pagination, refresh, markRead, markAllRead } = useNotifications();
  const { toast } = useDialog();
  const [activeCategory, setActiveCategory] = useState('all');
  const reload = useCallback(() => refresh(), [refresh]);
  const { refreshing, onRefresh } = useRefresh(reload);
  const visible = useMemo(() => (activeCategory === 'all' ? notifications : notifications.filter((item) => categoryFor(item) === activeCategory)), [activeCategory, notifications]);

  const open = async (item) => {
    if (!item.readAt) await markRead(item.id);
    if (item.relatedType === 'conversation' && item.workspaceId && item.conversationId) navigation.navigate('ChatConversation', { workspaceId: item.workspaceId, conversationId: item.conversationId });
    else if (item.relatedType === 'task' && item.workspaceId && item.projectId && item.taskId) navigation.navigate('TaskDetails', { workspaceId: item.workspaceId, projectId: item.projectId, taskId: item.taskId });
    else if (item.relatedType === 'workspace' && item.workspaceId) navigation.navigate('ChatHome', { workspaceId: item.workspaceId });
  };
  const readAll = async () => {
    const result = await markAllRead();
    if (result.success) toast('All notifications are read.');
    else toast(result.error, 'danger');
  };
  const loadMore = () => { if (pagination.hasMore && !isLoading) refresh({ append: true }); };

  const header = (
    <View>
      <ScreenHeader
        navigation={navigation}
        title="Notifications"
        subtitle={unreadCount ? `${unreadCount} unread` : 'You are up to date'}
        style={styles.header}
        action={unreadCount ? { icon: 'check', label: 'Mark all as read', onPress: readAll } : { icon: 'sliders', label: 'Notification preferences', onPress: () => navigation.navigate('NotificationPreferences') }}
      />
      <Chips scroll options={categories} value={activeCategory} onChange={setActiveCategory} contentInset={layout.gutter} style={styles.categories} />
      {error && notifications.length ? <Notice message={error} actionLabel="Try again" onAction={reload} /> : null}
    </View>
  );
  const empty = isLoading && !notifications.length ? <SkeletonList count={5} height={84} />
    : error && !notifications.length ? <ScreenState type="error" title="Could not load notifications" message={error} onRetry={reload} />
      : <ScreenState icon="bell" title="You're all caught up" message={activeCategory === 'all' ? 'New activity will appear here.' : 'Nothing in this category yet.'} />;

  return (
    <AppScreen>
      <FlatList
        data={visible}
        keyExtractor={(item, index) => String(item.id || `notification-${index}`)}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.indigo} colors={[colors.accent]} progressBackgroundColor={colors.surfaceRaised} />}
        renderItem={({ item }) => <NotificationRow item={item} onPress={() => open(item)} />}
      />
    </AppScreen>
  );
}

function NotificationRow({ item, onPress }) {
  const { tones, typography } = useTheme();
  const styles = useStyles();
  const category = categories.find((entry) => entry.value === categoryFor(item));
  const unread = !item.readAt;
  const title = item.title || 'Notification';
  return (
    <PressableScale scaleTo={0.985} accessibilityLabel={`${unread ? 'Unread. ' : ''}${title}. ${item.message || ''}`} style={[styles.item, unread && styles.unread]} onPress={onPress}>
      <View style={[styles.icon, { backgroundColor: tones[category.tone].bg }]}><AppIcon name={category.icon} size={18} color={tones[category.tone].fg} /></View>
      <View style={styles.body}>
        <View style={styles.top}>
          <Text style={[styles.title, unread && styles.titleUnread]} numberOfLines={1}>{title}</Text>
          <Text style={typography.caption}>{formatRelativeTime(item.createdAt)}</Text>
          {unread ? <View style={styles.dot} /> : null}
        </View>
        <Text style={styles.message} numberOfLines={3}>{item.message || 'You have a new notification.'}</Text>
      </View>
    </PressableScale>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  content: { flexGrow: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter, paddingTop: spacing.md, paddingBottom: spacing.xxl },
  header: { marginBottom: spacing.md },
  categories: { marginHorizontal: -layout.gutter, marginBottom: spacing.md },
  item: { flexDirection: 'row', gap: 12, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, borderCurve: 'continuous', padding: 14, marginBottom: 8 },
  unread: { backgroundColor: colors.surface, borderColor: colors.borderStrong },
  icon: { width: 38, height: 38, borderRadius: radii.sm, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { ...typography.strong, flex: 1, color: colors.navySoft, fontWeight: '500' },
  titleUnread: { color: colors.text, fontWeight: '600' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.violet },
  message: { ...typography.muted, marginTop: 2 },
}));
