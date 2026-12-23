import React from 'react';
import { Animated, Text, TouchableOpacity, View } from 'react-native';
import AppIcon from '../common/AppIcon';
import Avatar from '../common/Avatar';
import Badge from '../common/Badge';
import usePressAnimation from '../../hooks/usePressAnimation';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { layout, radii, spacing } from '../../theme';

export default function WorkspaceCard({ workspace, onPress, onChat }) {
  const { colors, typography } = useTheme();
  const styles = useStyles();
  const { onPressIn, onPressOut, animatedStyle } = usePressAnimation({ scaleTo: 0.985 });
  return (
    <Animated.View style={[styles.card, animatedStyle]}>
      <TouchableOpacity
        style={styles.mainContent}
        activeOpacity={1}
        onPress={onPress}
        onPressIn={onPressIn}
        onPressOut={onPressOut}
        disabled={!onPress}
        accessibilityRole="button"
        accessibilityLabel={`Open ${workspace.name}`}
      >
        <Avatar name={workspace.name} uri={workspace.imageUri} size={52} />
        <View style={styles.details}>
          <Text style={typography.section} numberOfLines={1}>{workspace.name}</Text>
          {workspace.description ? <Text style={styles.description} numberOfLines={2}>{workspace.description}</Text> : null}
          <View style={styles.meta}>
            {workspace.role ? <Badge label={workspace.role} tone={workspace.role === 'Owner' ? 'violet' : workspace.role === 'Admin' ? 'indigo' : 'neutral'} /> : null}
            <View style={styles.members}>
              <AppIcon name="users" size={14} color={colors.textMuted} />
              <Text style={typography.caption}>{workspace.memberCount} {workspace.memberCount === 1 ? 'member' : 'members'}</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
      {onChat ? (
        <TouchableOpacity style={styles.chatButton} onPress={onChat} accessibilityRole="button" accessibilityLabel={`Open ${workspace.name} chat`}>
          <AppIcon name="message-circle" size={20} color={colors.indigo} />
        </TouchableOpacity>
      ) : null}
    </Animated.View>
  );
}

const useStyles = createStyles(({ colors, shadows, typography }) => ({
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface, borderRadius: radii.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.border, padding: spacing.md, marginBottom: 12, ...shadows.card },
  mainContent: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  details: { flex: 1 },
  description: { ...typography.muted, marginTop: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  members: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  chatButton: { width: layout.touchTarget, height: layout.touchTarget, borderRadius: radii.md, borderCurve: 'continuous', backgroundColor: colors.indigoSoft, alignItems: 'center', justifyContent: 'center' },
}));
