import React from 'react';
import { Text, View } from 'react-native';
import AppIcon from './AppIcon';
import PressableScale from './PressableScale';
import { createStyles, useTheme } from '../../context/ThemeContext';
import { radii } from '../../theme';

// Icon + text row used inside grouped cards. Pressable only when it goes somewhere.
export default function ListRow({ icon, tone = 'indigo', title, caption, right, onPress, last = false, titleStyle }) {
  const { colors, tones, typography } = useTheme();
  const styles = useStyles();
  const palette = tones[tone] || tones.indigo;
  const content = (
    <>
      <View style={[styles.icon, { backgroundColor: palette.bg }]}><AppIcon name={icon} size={18} color={palette.fg} /></View>
      <View style={styles.copy}>
        <Text style={[typography.strong, titleStyle]} numberOfLines={1}>{title}</Text>
        {caption ? <Text style={styles.caption} numberOfLines={2}>{caption}</Text> : null}
      </View>
      {right || (onPress ? <AppIcon name="chevron-right" size={18} color={colors.placeholder} /> : null)}
    </>
  );
  const style = [styles.row, !last && styles.divider];
  return onPress
    ? <PressableScale scaleTo={0.985} accessibilityLabel={title} onPress={onPress} style={style}>{content}</PressableScale>
    : <View style={style}>{content}</View>;
}

const useStyles = createStyles(({ colors, typography }) => ({
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  icon: { width: 38, height: 38, borderRadius: radii.sm, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1 },
  caption: { ...typography.caption, marginTop: 1 },
}));
