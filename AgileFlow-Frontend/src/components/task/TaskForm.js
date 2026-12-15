import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

const statuses = ['To Do', 'In Progress', 'In Review', 'Done'];
const priorities = ['Low', 'Medium', 'High'];

export default function TaskForm({ values, members, setValue, error, submitLabel, onSubmit, onCancel }) {
  return (
    <View style={styles.form}>
      <Text style={styles.label}>Title *</Text>
      <TextInput style={styles.input} value={values.title} onChangeText={(value) => setValue('title', value)} placeholder="e.g. Prepare release notes" placeholderTextColor="#9CA3AF" maxLength={100} />
      <Text style={styles.label}>Description</Text>
      <TextInput style={[styles.input, styles.multiline]} value={values.description} onChangeText={(value) => setValue('description', value)} placeholder="Describe the task" placeholderTextColor="#9CA3AF" multiline maxLength={300} />
      <Text style={styles.label}>Priority</Text>
      <View style={styles.options}>{priorities.map((priority) => <TouchableOpacity key={priority} style={[styles.option, values.priority === priority && styles.selected]} onPress={() => setValue('priority', priority)}><Text style={[styles.optionText, values.priority === priority && styles.selectedText]}>{priority}</Text></TouchableOpacity>)}</View>
      <Text style={styles.label}>Status</Text>
      <View style={styles.options}>{statuses.map((status) => <TouchableOpacity key={status} style={[styles.option, values.status === status && styles.selected]} onPress={() => setValue('status', status)}><Text style={[styles.optionText, values.status === status && styles.selectedText]}>{status}</Text></TouchableOpacity>)}</View>
      <Text style={styles.label}>Assignee *</Text>
      <View style={styles.memberList}>
        {members.map((member) => <TouchableOpacity key={member.id} style={[styles.member, values.assigneeId === member.id && styles.selected]} onPress={() => setValue('assigneeId', member.id)}><Text style={[styles.optionText, values.assigneeId === member.id && styles.selectedText]}>{member.name} · {member.role}</Text></TouchableOpacity>)}
      </View>
      <Text style={styles.label}>Start Date *</Text>
      <TextInput style={styles.input} value={values.startDate} onChangeText={(value) => setValue('startDate', value)} placeholder="YYYY-MM-DD" placeholderTextColor="#9CA3AF" keyboardType="numbers-and-punctuation" maxLength={10} />
      <Text style={styles.label}>Deadline (optional)</Text>
      <TextInput style={styles.input} value={values.deadline} onChangeText={(value) => setValue('deadline', value)} placeholder="YYYY-MM-DD" placeholderTextColor="#9CA3AF" keyboardType="numbers-and-punctuation" maxLength={10} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.footer}><TouchableOpacity style={styles.cancel} onPress={onCancel}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity><TouchableOpacity style={styles.submit} onPress={onSubmit}><Text style={styles.submitText}>{submitLabel}</Text></TouchableOpacity></View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20 }, label: { color: '#374151', fontSize: 14, fontWeight: '600', marginTop: 4, marginBottom: 9 }, input: { height: 52, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 14, color: '#111827', fontSize: 14, marginBottom: 18 }, multiline: { height: 90, paddingTop: 14, textAlignVertical: 'top' }, options: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 17 }, option: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 11, paddingVertical: 10, marginRight: 7, marginBottom: 6 }, selected: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' }, optionText: { color: '#4B5563', fontSize: 12, fontWeight: '600' }, selectedText: { color: '#2563EB' }, memberList: { marginBottom: 12 }, member: { borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 10, padding: 12, marginBottom: 7 }, error: { color: '#B91C1C', fontSize: 13, marginBottom: 12 }, footer: { flexDirection: 'row' }, cancel: { flex: 1, height: 52, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 8 }, cancelText: { color: '#4B5563', fontWeight: '700' }, submit: { flex: 1, height: 52, backgroundColor: '#2563EB', borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, submitText: { color: '#FFFFFF', fontWeight: '700' },
});
