import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AppIcon from './AppIcon';
import { colors, spacing, typography } from '../../theme';

export default function ScreenHeader({ navigation, title, subtitle, eyebrow, action, onAction, showBack = true }) {
  return (
    <View style={styles.header}>
      <View style={styles.left}>
        {showBack ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" style={styles.back} onPress={() => navigation.goBack()}>
            <AppIcon name="arrow-left" size={19} color={colors.navy} />
          </Pressable>
        ) : null}
        <View style={styles.copy}>
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text> : null}
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle} numberOfLines={2}>{subtitle}</Text> : null}
        </View>
      </View>
      {action ? (
        <Pressable accessibilityRole="button" accessibilityLabel={action.label} style={styles.action} onPress={onAction}>
          <AppIcon name={action.icon} size={19} color={colors.indigo} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg },
  left: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  back: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm },
  copy: { flex: 1 },
  eyebrow: { color: colors.indigo, fontSize: 10, fontWeight: '800', letterSpacing: 1.2, marginBottom: 3 },
  title: { ...typography.title, fontSize: 23 },
  subtitle: { ...typography.muted, marginTop: 4 },
  action: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.indigoSoft, alignItems: 'center', justifyContent: 'center', marginLeft: spacing.sm },
});
