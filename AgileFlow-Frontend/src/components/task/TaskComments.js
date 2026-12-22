import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

export default function TaskComments({ comments, onAddComment, canAdd, isLoading, error }) {
  const [text, setText] = useState('');
  const handleAdd = async () => {
    if (!text.trim()) return;
    const result = await onAddComment(text.trim());
    if (result?.success !== false) setText('');
  };
  return (
    <View style={styles.section}>
      <Text style={styles.title}>Comments</Text>
      {isLoading ? <Text style={styles.muted}>Loading comments…</Text> : error ? <Text style={styles.error}>{error}</Text> : comments.length ? comments.map((comment) => <View key={comment.id} style={styles.comment}><Text style={styles.author}>{comment.authorName || 'Workspace member'}</Text><Text style={styles.date}>{comment.createdAt ? new Date(comment.createdAt).toLocaleString() : 'Just now'}</Text><Text style={styles.body}>{comment.text}</Text></View>) : <Text style={styles.muted}>No comments yet.</Text>}
      {canAdd ? <View style={styles.composer}><TextInput style={styles.input} value={text} onChangeText={setText} placeholder="Add a comment" placeholderTextColor="#9CA3AF" multiline /><TouchableOpacity style={styles.button} onPress={handleAdd}><Text style={styles.buttonText}>Add</Text></TouchableOpacity></View> : null}
    </View>
  );
}

const styles = StyleSheet.create({ section: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 18, marginTop: 14 }, title: { color: '#111827', fontSize: 17, fontWeight: '700', marginBottom: 12 }, comment: { borderBottomWidth: 1, borderBottomColor: '#F3F4F6', paddingBottom: 11, marginBottom: 11 }, author: { color: '#374151', fontWeight: '700', fontSize: 13 }, date: { color: '#9CA3AF', fontSize: 11, marginTop: 2 }, body: { color: '#4B5563', fontSize: 13, lineHeight: 19, marginTop: 6 }, muted: { color: '#9CA3AF', fontSize: 13 }, error: { color: '#B91C1C', fontSize: 12 }, composer: { marginTop: 5 }, input: { minHeight: 45, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, padding: 10, color: '#111827', marginBottom: 8 }, button: { alignSelf: 'flex-end', backgroundColor: '#2563EB', borderRadius: 9, paddingHorizontal: 15, paddingVertical: 9 }, buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
});
