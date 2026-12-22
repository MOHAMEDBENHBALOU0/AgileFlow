import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, radii, shadows } from '../../theme';

function getInitials(name) {
  return name
    .split(' ')
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function WorkspaceCard({ workspace, onPress, onChat }) {
  return (
    <View style={styles.card}>
      <TouchableOpacity
        style={styles.mainContent}
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole="button"
        accessibilityLabel={`Open ${workspace.name}`}
      >
        {workspace.imageUri ? (
          <Image source={{ uri: workspace.imageUri }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: workspace.avatarColor || '#2563EB' }]}>
            <Text style={styles.avatarText}>{getInitials(workspace.name)}</Text>
          </View>
        )}

        <View style={styles.details}>
          <Text style={styles.name} numberOfLines={1}>{workspace.name}</Text>
          <Text style={styles.description} numberOfLines={2}>{workspace.description}</Text>
          <Text style={styles.members}>
            {workspace.memberCount} {workspace.memberCount === 1 ? 'member' : 'members'}
          </Text>
        </View>
      </TouchableOpacity>
      {onChat ? <TouchableOpacity style={styles.chatButton} onPress={onChat}><Text style={styles.chatText}>Chat</Text></TouchableOpacity> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 12,
    ...shadows.card,
  },
  mainContent: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' },
  details: { flex: 1 },
  name: { color: colors.navy, fontSize: 17, fontWeight: '800', marginBottom: 5 },
  description: { color: colors.textMuted, fontSize: 13, lineHeight: 19, marginBottom: 7 },
  members: { color: colors.indigo, fontSize: 12, fontWeight: '700' },
  chatButton: { borderRadius: radii.sm, backgroundColor: colors.indigoSoft, paddingHorizontal: 11, paddingVertical: 9, marginLeft: 8 },
  chatText: { color: colors.indigo, fontSize: 12, fontWeight: '800' },
});
