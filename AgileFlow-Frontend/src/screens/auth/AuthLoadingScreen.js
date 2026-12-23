import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import BrandMark from '../../components/common/BrandMark';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme';

export default function AuthLoadingScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <BrandMark size={64} />
      <Text style={styles.title}>AgileFlow</Text>
      <ActivityIndicator color={colors.indigo} style={styles.spinner} />
      <Text style={styles.message}>Restoring your session…</Text>
    </View>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  container: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  title: { ...typography.title, marginTop: spacing.md },
  spinner: { marginTop: spacing.xl },
  message: { ...typography.muted, marginTop: spacing.sm },
}));
