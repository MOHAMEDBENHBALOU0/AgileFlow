import React from 'react';
import Chips from '../common/Chips';
import DateField from '../common/DateField';
import FormActions from '../common/FormActions';
import ImagePickerField from '../common/ImagePickerField';
import PremiumCard from '../common/PremiumCard';
import TextField from '../common/TextField';

const statuses = ['Active', 'Completed', 'On Hold'];
const priorities = ['Low', 'Medium', 'High'];

export default function ProjectForm({ values, setValue, onImageAssetChange, errors = {}, submitLabel, loadingLabel, loading, feedback, onSubmit, onCancel }) {
  const set = (key) => (value) => setValue(key, value);
  return (
    <PremiumCard>
      <TextField label="Project name" required value={values.name} onChangeText={set('name')} error={errors.name} placeholder="e.g. Mobile App V1" autoCapitalize="words" maxLength={80} />
      <TextField label="Description" value={values.description} onChangeText={set('description')} placeholder="What is this project about?" multiline showCount maxLength={220} />
      <ImagePickerField label="Project image (optional)" value={values.image} onChange={set('image')} onAssetChange={onImageAssetChange} fallbackLetter={values.name || 'P'} />
      <DateField label="Start date" required value={values.startDate} onChange={set('startDate')} error={errors.startDate} placeholder="Select start date" />
      <DateField label="Deadline" value={values.deadline} onChange={set('deadline')} error={errors.deadline} placeholder="No deadline" optional />
      <Chips label="Status" options={statuses} value={values.status} onChange={set('status')} />
      <Chips label="Priority" options={priorities} value={values.priority} onChange={set('priority')} />
      <FormActions errors={errors} submitLabel={submitLabel} loadingLabel={loadingLabel} loading={loading} feedback={feedback} onSubmit={onSubmit} onCancel={onCancel} />
    </PremiumCard>
  );
}
