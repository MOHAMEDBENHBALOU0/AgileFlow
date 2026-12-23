import React from 'react';
import { StyleSheet, View } from 'react-native';
import Notice from './Notice';
import PremiumButton from './PremiumButton';

// Cancel and submit pair that closes every form. The first error is repeated
// here because its field can be scrolled out of view on a long form.
export default function FormActions({ errors = {}, submitLabel, loadingLabel, submitIcon, loading, feedback, onSubmit, onCancel }) {
  return (
    <View>
      <Notice message={errors.form || Object.values(errors)[0]} />
      <View style={styles.row}>
        <PremiumButton label="Cancel" variant="outline" disabled={loading} style={styles.cancel} onPress={onCancel} />
        <PremiumButton label={submitLabel} loadingLabel={loadingLabel} icon={submitIcon} loading={loading} feedback={feedback} feedbackLabel={feedback === 'error' ? 'Try again' : undefined} style={styles.submit} onPress={onSubmit} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancel: { flex: 2 },
  submit: { flex: 3 },
});
