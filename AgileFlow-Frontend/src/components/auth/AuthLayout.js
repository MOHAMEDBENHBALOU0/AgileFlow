import React from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import AppIcon from '../common/AppIcon';
import BrandLogo from '../common/BrandLogo';
import BrandMark from '../common/BrandMark';
import IconButton from '../common/IconButton';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

// Shared frame of the five authentication screens.
export default function AuthLayout({ icon, title, description, onBack, footerText, footerAction, onFooter, children }) {
  const { colors, gradients, typography } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.screen}>
      <LinearGradient colors={gradients.auth} style={styles.glow} />
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {onBack ? <IconButton icon="arrow-left" label="Go back" style={styles.back} onPress={onBack} /> : null}
            <View style={styles.center}>
              <View style={styles.intro}>
                {icon ? (
                  <View>
                    <BrandMark size={72} />
                    <View style={styles.icon}><AppIcon name={icon} size={15} color={colors.onAccent} /></View>
                  </View>
                ) : <BrandLogo size={112} />}
                <Text accessibilityRole="header" style={styles.title}>{title}</Text>
                {description ? <Text style={styles.description}>{description}</Text> : null}
              </View>
              <View style={styles.form}>{children}</View>
              {footerAction ? (
                <Pressable hitSlop={10} accessibilityRole="link" onPress={onFooter} style={styles.footer}>
                  <Text style={typography.muted}>{footerText} <Text style={styles.link}>{footerAction}</Text></Text>
                </Pressable>
              ) : null}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const useStyles = createStyles(({ colors, shadows, typography }) => ({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.background },
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: 420 },
  content: { flexGrow: 1, width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  back: { alignSelf: 'flex-start' },
  center: { flexGrow: 1, justifyContent: 'center', paddingVertical: spacing.lg },
  intro: { alignItems: 'center', marginBottom: spacing.lg },
  icon: { position: 'absolute', right: -9, bottom: -9, width: 32, height: 32, borderRadius: radii.pill, backgroundColor: colors.accent, borderWidth: 2, borderColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  title: { ...typography.display, textAlign: 'center', marginTop: spacing.md },
  description: { ...typography.muted, fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: spacing.xs, maxWidth: 320 },
  form: { backgroundColor: colors.surface, borderRadius: radii.lg, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.border, padding: spacing.lg, ...shadows.card },
  footer: { alignSelf: 'center', marginTop: spacing.lg },
  link: { color: colors.indigo, fontWeight: '600' },
}));
