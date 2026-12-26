import React, { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { getInitials } from '../../utils/formatters';
import { createStyles } from '../../context/ThemeContext';

const fills = ['#0A5BD0', '#2C4699', '#2F7396', '#1F7A72', '#A04678', '#8A5A2B'];

function fillFor(name) {
  const hash = [...String(name || '')].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
  return fills[hash % fills.length];
}

export default function Avatar({ name, uri, size = 40, online = false, style }) {
  const styles = useStyles();
  const [failed, setFailed] = useState(false);
  const shape = { width: size, height: size, borderRadius: Math.round(size * 0.32), borderCurve: 'continuous' };
  useEffect(() => setFailed(false), [uri]);

  return (
    <View style={[{ width: size, height: size }, style]}>
      {uri && !failed ? (
        <Image source={{ uri }} style={[shape, styles.image]} onError={() => setFailed(true)} accessibilityIgnoresInvertColors />
      ) : (
        <View style={[shape, styles.fallback, { backgroundColor: fillFor(name) }]}>
          <Text allowFontScaling={false} style={[styles.initials, { fontSize: Math.round(size * 0.36) }]}>{getInitials(name)}</Text>
        </View>
      )}
      {online ? <View accessibilityLabel="Online" style={styles.presence} /> : null}
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  image: { backgroundColor: colors.surfaceRaised },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  initials: { color: colors.onAccent, fontWeight: '700' },
  presence: { position: 'absolute', right: -2, bottom: -2, width: 12, height: 12, borderRadius: 6, backgroundColor: colors.success, borderWidth: 2, borderColor: colors.surface },
}));
