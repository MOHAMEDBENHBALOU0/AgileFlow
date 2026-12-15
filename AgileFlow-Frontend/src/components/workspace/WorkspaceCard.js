import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

function getInitials(name) {
  return name
    .split(' ')
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function WorkspaceCard({ workspace, onPress }) {
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.8}>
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
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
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
  name: { color: '#111827', fontSize: 17, fontWeight: '700', marginBottom: 5 },
  description: { color: '#6B7280', fontSize: 13, lineHeight: 19, marginBottom: 7 },
  members: { color: '#2563EB', fontSize: 12, fontWeight: '600' },
});
