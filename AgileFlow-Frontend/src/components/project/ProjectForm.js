import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import ImagePickerField from '../common/ImagePickerField';
import DateField from '../common/DateField';
import { colors, radii } from '../../theme';

const statuses = ['Active', 'Completed', 'On Hold'];
const priorities = ['Low', 'Medium', 'High'];

export default function ProjectForm({ values, setValue, onImageAssetChange, error, submitLabel, onSubmit, onCancel }) {
  return (
    <View style={styles.form}>
      <Text style={styles.label}>Project Name *</Text>
      <TextInput
        style={styles.input}
        value={values.name}
        onChangeText={(value) => setValue('name', value)}
        placeholder="e.g. Mobile App V1"
        placeholderTextColor="#9CA3AF"
        autoCapitalize="words"
        maxLength={80}
      />

      <Text style={styles.label}>Description</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        value={values.description}
        onChangeText={(value) => setValue('description', value)}
        placeholder="What is this Project about?"
        placeholderTextColor="#9CA3AF"
        multiline
        maxLength={220}
      />

      <ImagePickerField label="Project Image (optional)" value={values.image} onChange={(value) => setValue('image', value)} onAssetChange={onImageAssetChange} fallbackLetter={values.name || 'P'} />

      <Text style={styles.label}>Start Date *</Text>
      <DateField value={values.startDate} onChange={(value) => setValue('startDate', value)} placeholder="Select start date" />

      <Text style={styles.label}>Deadline (optional)</Text>
      <DateField value={values.deadline} onChange={(value) => setValue('deadline', value)} placeholder="Select deadline (optional)" optional />

      <Text style={styles.label}>Status</Text>
      <View style={styles.options}>
        {statuses.map((status) => (
          <TouchableOpacity
            key={status}
            style={[styles.option, values.status === status && styles.selectedOption]}
            onPress={() => setValue('status', status)}
          >
            <Text style={[styles.optionText, values.status === status && styles.selectedOptionText]}>{status}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Priority</Text>
      <View style={styles.options}>
        {priorities.map((priority) => (
          <TouchableOpacity
            key={priority}
            style={[styles.option, values.priority === priority && styles.selectedOption]}
            onPress={() => setValue('priority', priority)}
          >
            <Text style={[styles.optionText, values.priority === priority && styles.selectedOptionText]}>{priority}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.cancelButton} onPress={onCancel}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.submitButton} onPress={onSubmit}>
          <Text style={styles.submitText}>{submitLabel}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { backgroundColor: colors.surface, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.border, padding: 20 },
  label: { color: colors.navySoft, fontSize: 13, fontWeight: '800', marginTop: 4, marginBottom: 9 },
  input: { height: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, paddingHorizontal: 14, color: colors.text, fontSize: 14, marginBottom: 18, backgroundColor: colors.surfaceMuted },
  multiline: { height: 90, paddingTop: 14, textAlignVertical: 'top' },
  options: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 18 },
  option: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginRight: 8, marginBottom: 6 },
  selectedOption: { borderColor: colors.indigo, backgroundColor: colors.indigoSoft },
  optionText: { color: colors.navySoft, fontSize: 13, fontWeight: '700' },
  selectedOptionText: { color: colors.indigo },
  error: { color: colors.danger, fontSize: 13, marginBottom: 12 },
  footer: { flexDirection: 'row', marginTop: 4 },
  cancelButton: { flex: 1, height: 52, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  cancelText: { color: '#4B5563', fontSize: 15, fontWeight: '700' },
  submitButton: { flex: 1, height: 52, borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
