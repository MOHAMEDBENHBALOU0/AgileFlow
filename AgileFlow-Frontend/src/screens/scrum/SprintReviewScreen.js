import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ProgressBar from '../../components/project/ProgressBar';
import { useSprint } from '../../context/SprintContext';
import { useTask } from '../../context/TaskContext';

export default function SprintReviewScreen({ navigation, route }) {
  const { projectId, workspaceId, sprintId, currentUserId } = route.params || {};
  const { sprints, getSprintProgress } = useSprint(); const { tasks } = useTask(); const sprint = sprints.find((item) => item.id === sprintId); const sprintTasks = sprint ? tasks.filter((task) => sprint.taskIds.includes(task.id)) : [];
  if (!sprint) return <SafeAreaView style={styles.container}><Text style={styles.missing}>Sprint not found.</Text></SafeAreaView>;
  const done = sprintTasks.filter((task) => task.status === 'Done').length;
  return <SafeAreaView style={styles.container}><ScrollView contentContainerStyle={styles.content}><TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}><Text style={styles.backText}>‹ Sprint Backlog</Text></TouchableOpacity><Text style={styles.method}>SCRUM REVIEW</Text><Text style={styles.title}>{sprint.name}</Text><Text style={styles.subtitle}>Review the current Sprint outcome.</Text><View style={styles.card}><Text style={styles.goal}>{sprint.goal || 'No Sprint goal provided.'}</Text><Text style={styles.summary}>{done} of {sprintTasks.length} task(s) are Done.</Text><ProgressBar progress={getSprintProgress(sprint.id)} /></View><View style={styles.note}><Text style={styles.noteTitle}>Local simulation</Text><Text style={styles.noteText}>This review does not complete the Sprint or move unfinished tasks automatically.</Text></View><TouchableOpacity style={styles.button} onPress={() => navigation.navigate('SprintRetrospective', { projectId, workspaceId, sprintId, currentUserId })}><Text style={styles.buttonText}>Open Retrospective</Text></TouchableOpacity></ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({ container: { flex: 1, backgroundColor: '#F8FAFC' }, content: { padding: 22 }, backButton: { alignSelf: 'flex-start', marginBottom: 22 }, backText: { color: '#2563EB', fontSize: 15, fontWeight: '600' }, method: { color: '#2563EB', fontSize: 11, fontWeight: '800', letterSpacing: 1 }, title: { color: '#111827', fontSize: 28, fontWeight: 'bold', marginTop: 6 }, subtitle: { color: '#6B7280', marginTop: 6, marginBottom: 22 }, card: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 19, marginBottom: 14 }, goal: { color: '#374151', fontSize: 15, lineHeight: 21, marginBottom: 20 }, summary: { color: '#6B7280', fontSize: 13, marginBottom: 15 }, note: { backgroundColor: '#FFFBEB', borderRadius: 14, padding: 15, marginBottom: 18 }, noteTitle: { color: '#92400E', fontWeight: '700', marginBottom: 5 }, noteText: { color: '#B45309', fontSize: 13, lineHeight: 19 }, button: { height: 52, borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' }, buttonText: { color: '#FFFFFF', fontWeight: '700' }, missing: { color: '#111827', textAlign: 'center', marginTop: 100, fontSize: 18, fontWeight: '700' },
});
