import React from 'react';
import { KeyboardAvoidingView, RefreshControl, ScrollView, StyleSheet } from 'react-native';
import AppScreen from './AppScreen';
import ScreenHeader from './ScreenHeader';
import ScreenState from './ScreenState';
import { useTheme } from '../../context/ThemeContext';
import { layout, spacing } from '../../theme';

// Scrolling page with the standard header. `form` adds keyboard avoidance,
// which both platforms need because Android apps are edge-to-edge.
export function ScreenLayout({ navigation, title, subtitle, eyebrow, action, showBack, header, form = false, onRefresh, refreshing = false, scrollRef, children }) {
  const { colors } = useTheme();
  const scroll = (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.indigo} colors={[colors.accent]} progressBackgroundColor={colors.surfaceRaised} /> : undefined}
    >
      {header || <ScreenHeader navigation={navigation} title={title} subtitle={subtitle} eyebrow={eyebrow} action={action} showBack={showBack} />}
      {children}
    </ScrollView>
  );
  return <AppScreen>{form ? <KeyboardAvoidingView style={styles.flex} behavior="padding">{scroll}</KeyboardAvoidingView> : scroll}</AppScreen>;
}

// Full-screen loading, missing or permission message that always offers a way back.
export function ScreenMessage({ navigation, type = 'empty', title, message, onRetry }) {
  return (
    <AppScreen>
      <ScreenState
        style={styles.flex}
        type={type}
        title={title}
        message={message}
        onRetry={onRetry}
        actionLabel="Go back"
        actionVariant="outline"
        onAction={type === 'loading' ? undefined : () => navigation.goBack()}
      />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: layout.gutter, paddingTop: spacing.md, paddingBottom: spacing.xxl },
});
