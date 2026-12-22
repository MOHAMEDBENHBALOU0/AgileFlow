import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import DateField from '../common/DateField';
import { colors, radii, spacing, typography } from '../../theme';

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
      <DateField value={values.startDate} onChange={(value) => setValue('startDate', value)} placeholder="Select start date" />
      <Text style={styles.label}>Deadline (optional)</Text>
      <DateField value={values.deadline} onChange={(value) => setValue('deadline', value)} placeholder="Select deadline (optional)" optional />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.footer}><TouchableOpacity style={styles.cancel} onPress={onCancel}><Text style={styles.cancelText}>Cancel</Text></TouchableOpacity><TouchableOpacity style={styles.submit} onPress={onSubmit}><Text style={styles.submitText}>{submitLabel}</Text></TouchableOpacity></View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border },
  label: { ...typography.label, marginTop: 4, marginBottom: 9 },
  input: { height: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, paddingHorizontal: 14, color: colors.text, fontSize: 14, marginBottom: 18, backgroundColor: colors.surfaceMuted },
  multiline: { height: 90, paddingTop: 14, textAlignVertical: 'top' }, options: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 17 },
  option: { borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, paddingHorizontal: 11, paddingVertical: 10, marginRight: 7, marginBottom: 6, backgroundColor: colors.surfaceMuted },
  selected: { borderColor: colors.indigo, backgroundColor: colors.indigoSoft }, optionText: { color: colors.textMuted, fontSize: 12, fontWeight: '700' }, selectedText: { color: colors.indigo }, memberList: { marginBottom: 12 },
  member: { borderWidth: 1, borderColor: colors.border, borderRadius: radii.sm, padding: 12, marginBottom: 7, backgroundColor: colors.surfaceMuted }, error: { color: colors.danger, fontSize: 13, marginBottom: 12 }, footer: { flexDirection: 'row' },
  cancel: { flex: 1, height: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center', marginRight: 8 }, cancelText: { color: colors.navySoft, fontWeight: '800' },
  submit: { flex: 1, height: 52, backgroundColor: colors.navy, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' }, submitText: { color: colors.surface, fontWeight: '800' },
});
