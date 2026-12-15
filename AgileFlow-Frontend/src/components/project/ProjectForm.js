import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

const statuses = ['Active', 'Completed', 'On Hold'];
const priorities = ['Low', 'Medium', 'High'];

export default function ProjectForm({ values, setValue, error, submitLabel, onSubmit, onCancel }) {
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

      <Text style={styles.label}>Project Image (optional)</Text>
      <TextInput
        style={styles.input}
        value={values.image}
        onChangeText={(value) => setValue('image', value)}
        placeholder="Paste an image URL"
        placeholderTextColor="#9CA3AF"
        autoCapitalize="none"
        keyboardType="url"
      />

      <Text style={styles.label}>Start Date *</Text>
      <TextInput
        style={styles.input}
        value={values.startDate}
        onChangeText={(value) => setValue('startDate', value)}
        placeholder="YYYY-MM-DD"
        placeholderTextColor="#9CA3AF"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />

      <Text style={styles.label}>Deadline (optional)</Text>
      <TextInput
        style={styles.input}
        value={values.deadline}
        onChangeText={(value) => setValue('deadline', value)}
        placeholder="YYYY-MM-DD"
        placeholderTextColor="#9CA3AF"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
      />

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
  form: { backgroundColor: '#FFFFFF', borderRadius: 18, padding: 20 },
  label: { color: '#374151', fontSize: 14, fontWeight: '600', marginTop: 4, marginBottom: 9 },
  input: { height: 52, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 14, color: '#111827', fontSize: 14, marginBottom: 18 },
  multiline: { height: 90, paddingTop: 14, textAlignVertical: 'top' },
  options: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 18 },
  option: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginRight: 8, marginBottom: 6 },
  selectedOption: { borderColor: '#2563EB', backgroundColor: '#EFF6FF' },
  optionText: { color: '#4B5563', fontSize: 13, fontWeight: '600' },
  selectedOptionText: { color: '#2563EB' },
  error: { color: '#B91C1C', fontSize: 13, marginBottom: 12 },
  footer: { flexDirection: 'row', marginTop: 4 },
  cancelButton: { flex: 1, height: 52, borderRadius: 12, borderWidth: 1, borderColor: '#D1D5DB', alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  cancelText: { color: '#4B5563', fontSize: 15, fontWeight: '700' },
  submitButton: { flex: 1, height: 52, borderRadius: 12, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' },
  submitText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
