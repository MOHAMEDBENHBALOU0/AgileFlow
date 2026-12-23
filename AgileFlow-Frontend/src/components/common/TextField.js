import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import AppIcon from './AppIcon';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii, spacing } from '../../theme';

export default function TextField({
  ref, label, required = false, error, hint, icon, secure = false, multiline = false, showCount = false,
  style, inputStyle, value, maxLength, onFocus, onBlur, onClear, ...props
}) {
  const { colors, isDark } = useTheme();
  const styles = useStyles();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  return (
    <View style={[styles.wrapper, style]}>
      {label ? <Text style={styles.label}>{label}{required ? <Text style={styles.required}> *</Text> : null}</Text> : null}
      <View style={[styles.frame, multiline && styles.frameMultiline, focused && styles.frameFocused, error && styles.frameError]}>
        {icon ? <AppIcon name={icon} size={18} color={focused ? colors.indigo : colors.placeholder} style={multiline ? styles.iconTop : null} /> : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label || props.placeholder}
          placeholderTextColor={colors.placeholder}
          selectionColor={colors.indigo}
          keyboardAppearance={isDark ? 'dark' : 'light'}
          {...props}
          value={value}
          maxLength={maxLength}
          multiline={multiline}
          secureTextEntry={secure && !revealed}
          onFocus={(event) => { setFocused(true); onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); onBlur?.(event); }}
          style={[styles.input, multiline && styles.inputMultiline, inputStyle]}
        />
        {secure ? (
          <Pressable hitSlop={12} accessibilityRole="button" accessibilityLabel={revealed ? 'Hide password' : 'Show password'} onPress={() => setRevealed((current) => !current)}>
            <AppIcon name={revealed ? 'eye-off' : 'eye'} size={19} color={colors.textMuted} />
          </Pressable>
        ) : null}
        {onClear && value ? (
          <Pressable hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear" onPress={onClear}>
            <AppIcon name="x-circle" size={18} color={colors.placeholder} />
          </Pressable>
        ) : null}
      </View>
      {error || hint || showCount ? (
        <View style={styles.footer}>
          <Text accessibilityLiveRegion={error ? 'polite' : 'none'} style={[styles.hint, error && styles.error]}>{error || hint || ''}</Text>
          {showCount && maxLength ? <Text style={styles.hintCount}>{(value || '').length}/{maxLength}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = createStyles(({ colors, typography }) => ({
  wrapper: { marginBottom: spacing.md },
  label: { ...typography.label, marginBottom: 7 },
  required: { color: colors.indigo },
  frame: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: colors.border, borderRadius: radii.md, borderCurve: 'continuous', backgroundColor: colors.surfaceMuted, paddingHorizontal: 14 },
  frameMultiline: { alignItems: 'flex-start' },
  frameFocused: { borderColor: colors.indigo },
  frameError: { borderColor: colors.danger },
  iconTop: { marginTop: 14 },
  input: { flex: 1, minWidth: 0, color: colors.text, fontSize: 15, paddingVertical: 12, outlineStyle: 'none' },
  inputMultiline: { minHeight: 92, textAlignVertical: 'top' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginTop: 6 },
  hint: { ...typography.caption, flex: 1 },
  hintCount: { ...typography.caption },
  error: { color: colors.danger },
}));
