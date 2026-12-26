import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import BrandLogo from '../../components/common/BrandLogo';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { spacing } from '../../theme';

export default function AuthLoadingScreen() {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <BrandLogo size={144} />
      <ActivityIndicator color={colors.indigo} style={styles.spinner} />
      <Text style={styles.message}>Restoring your session…</Text>
    </View>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  container: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  spinner: { marginTop: spacing.xl },
  message: { ...typography.muted, marginTop: spacing.sm },
}));
