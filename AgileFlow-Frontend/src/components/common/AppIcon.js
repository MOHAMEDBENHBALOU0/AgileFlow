import React from 'react';
import { Text } from 'react-native';
import { colors } from '../../theme';

const glyphs = {
  'arrow-left': '‹', calendar: '□', 'x-circle': '×', 'refresh-cw': '↻', image: '▧', 'trash-2': '⌫', zap: '✦', 'alert-circle': '!', inbox: '□', send: '➤', sliders: '≡', menu: '☰', bell: '♢', grid: '▦', briefcase: '▣', folder: '□', 'check-square': '☑', columns: '▥', activity: '⌁', 'message-circle': '◌', 'message-square': '▱', 'user-plus': '+', user: '●', globe: '◎', 'chevron-right': '›', x: '×', 'log-out': '↪',
};

export default function AppIcon({ name, size = 20, color = colors.navy, style, ...props }) {
  return <Text accessibilityRole="image" style={[{ color, fontSize: size, lineHeight: size + 3, fontWeight: '700', textAlign: 'center' }, style]} {...props}>{glyphs[name] || '•'}</Text>;
}
