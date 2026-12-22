import React, { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNotifications } from '../../context/NotificationContext';
import AppIcon from '../../components/common/AppIcon';
import { colors, radii, spacing, typography } from '../../theme';

const categories = [
  { key: 'all', label: 'All', icon: 'inbox' },
  { key: 'chat', label: 'Chat', icon: 'message-circle' },
  { key: 'taskAssignments', label: 'Assignments', icon: 'user-plus' },
  { key: 'taskUpdates', label: 'Task updates', icon: 'activity' },
  { key: 'comments', label: 'Comments', icon: 'message-square' },
  { key: 'workspaceRequests', label: 'Workspace', icon: 'briefcase' },
];

function categoryFor(item) {
  if (item.type === 'chat_message_received' || item.relatedType === 'conversation') return 'chat';
  if (item.type === 'task_assigned') return 'taskAssignments';
  if (item.type === 'comment_added') return 'comments';
  if (item.type === 'join_request_accepted' || item.type === 'join_request_rejected') return 'workspaceRequests';
  return 'taskUpdates';
}

export default function NotificationScreen({ navigation }) {
  const { notifications, unreadCount, isLoading, error, pagination, refresh, markRead, markAllRead } = useNotifications();
  const [activeCategory, setActiveCategory] = useState('all');
  const visible = useMemo(() => activeCategory === 'all' ? notifications : notifications.filter((item) => categoryFor(item) === activeCategory), [activeCategory, notifications]);
  const open = async (item) => {
    if (!item.readAt) await markRead(item.id);
    if (item.relatedType === 'conversation' && item.workspaceId && item.conversationId) navigation.navigate('ChatConversation', { workspaceId: item.workspaceId, conversationId: item.conversationId });
    else if (item.relatedType === 'task' && item.workspaceId && item.projectId && item.taskId) navigation.navigate('TaskDetails', { workspaceId: item.workspaceId, projectId: item.projectId, taskId: item.taskId });
    else if (item.relatedType === 'workspace' && item.workspaceId) navigation.navigate('ChatHome', { workspaceId: item.workspaceId });
  };
  return <SafeAreaView style={styles.container}><View style={styles.header}><Pressable style={styles.iconButton} onPress={() => navigation.goBack()}><AppIcon name="arrow-left" size={18} color={colors.navy} /></Pressable><View style={styles.headerCopy}><Text style={styles.title}>Notification center</Text><Text style={styles.subtitle}>{unreadCount} unread update{unreadCount === 1 ? '' : 's'}</Text></View><View style={styles.headerSpacer} /></View>
    <View style={styles.toolbar}><Pressable onPress={() => refresh()}><Text style={styles.action}>Refresh</Text></Pressable><Pressable onPress={markAllRead}><Text style={styles.action}>Mark all read</Text></Pressable></View>
    <FlatList horizontal showsHorizontalScrollIndicator={false} data={categories} keyExtractor={(item) => item.key} contentContainerStyle={styles.categoryList} renderItem={({ item }) => <Pressable onPress={() => setActiveCategory(item.key)} style={[styles.category, activeCategory === item.key && styles.categoryActive]}><AppIcon name={item.icon} size={15} color={activeCategory === item.key ? colors.surface : colors.indigo} style={styles.categoryGlyph} /><Text numberOfLines={1} style={[styles.categoryText, activeCategory === item.key && styles.categoryTextActive]}>{item.label}</Text></Pressable>} />
    {isLoading && !notifications.length ? <ActivityIndicator color={colors.indigo} style={styles.loading} /> : error && !notifications.length ? <View style={styles.state}><Text style={styles.error}>{error}</Text><Pressable onPress={() => refresh()}><Text style={styles.retry}>Try again</Text></Pressable></View> : <FlatList data={visible} keyExtractor={(item, index) => String(item.id || `notification-${index}`)} onEndReached={() => pagination.hasMore && refresh({ append: true })} onEndReachedThreshold={0.4} ListEmptyComponent={<View style={styles.empty}><AppIcon name="bell" size={24} color={colors.indigo} /><Text style={styles.emptyTitle}>You’re all caught up</Text><Text style={styles.emptyText}>{activeCategory === 'all' ? 'New activity will appear here.' : 'No notifications in this category.'}</Text></View>} renderItem={({ item }) => <Pressable style={({ pressed }) => [styles.item, !item.readAt && styles.unread, pressed && styles.pressed]} onPress={() => open(item)}><View style={styles.categoryIcon}><AppIcon name={categories.find((entry) => entry.key === categoryFor(item))?.icon || 'bell'} size={16} color={colors.indigo} /></View><View style={styles.itemBody}><View style={styles.itemTop}><Text style={styles.itemTitle}>{item.title || 'Notification'}</Text>{!item.readAt ? <View style={styles.unreadDot} /> : null}</View><Text style={styles.message}>{item.message || 'You have a new notification.'}</Text><Text style={styles.date}>{item.createdAt ? String(item.createdAt).slice(0, 16).replace('T', ' ') : ''}</Text></View></Pressable>} />}
  </SafeAreaView>;
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: colors.background }, header: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border }, iconButton: { width: 40, height: 40, borderRadius: radii.sm, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }, headerSpacer: { width: 40 }, headerCopy: { flex: 1, marginHorizontal: 10 }, title: { ...typography.section, fontSize: 19 }, subtitle: { ...typography.muted, fontSize: 11, marginTop: 2 }, toolbar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingTop: spacing.md }, action: { color: colors.indigo, fontSize: 12, fontWeight: '800' }, categoryList: { paddingHorizontal: spacing.md, paddingVertical: 10, alignItems: 'center' }, category: { height: 36, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, marginRight: 8, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, categoryActive: { backgroundColor: colors.indigo, borderColor: colors.indigo }, categoryGlyph: { marginRight: 6 }, categoryText: { color: colors.navySoft, fontSize: 11, lineHeight: 14, includeFontPadding: false, fontWeight: '800' }, categoryTextActive: { color: colors.surface }, item: { flexDirection: 'row', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: 14, marginHorizontal: 14, marginBottom: 8, borderRadius: radii.md }, unread: { backgroundColor: colors.indigoSoft, borderColor: '#D9DCFF' }, pressed: { opacity: 0.75 }, categoryIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.indigoSoft, alignItems: 'center', justifyContent: 'center', marginRight: 10 }, itemBody: { flex: 1 }, itemTop: { flexDirection: 'row', alignItems: 'center' }, itemTitle: { color: colors.navy, fontWeight: '800', flex: 1 }, unreadDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.violet }, message: { color: colors.navySoft, marginTop: 4, lineHeight: 19 }, date: { color: colors.textMuted, fontSize: 11, marginTop: 7 }, empty: { alignItems: 'center', padding: 45 }, emptyTitle: { ...typography.section, fontSize: 16, marginTop: 12 }, emptyText: { ...typography.muted, textAlign: 'center', marginTop: 4 }, loading: { marginTop: 50 }, state: { alignItems: 'center', marginTop: 50 }, error: { color: colors.danger, marginBottom: 10 }, retry: { color: colors.indigo, fontWeight: '800' } });
