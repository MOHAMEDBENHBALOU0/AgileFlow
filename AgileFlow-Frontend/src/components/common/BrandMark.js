import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

const mark = require('../../../assets/brand/logo-mark.png');
const symbol = require('../../../assets/brand/logo-symbol.png');

// The task columns of the mark are unreadable below this size, so only the "A" is shown.
const FULL_MARK_MIN_SIZE = 40;

/** The AgileFlow mark. It stays on its white tile in both modes, because its navy parts disappear on dark surfaces. */
export default function BrandMark({ size = 56, style }) {
  const compact = size < FULL_MARK_MIN_SIZE;
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: Math.round(size * 0.28) }, style]}>
      <Image source={compact ? symbol : mark} resizeMode="contain" fadeDuration={0} accessibilityIgnoresInvertColors style={compact ? styles.symbol : styles.mark} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#C9E4FD', borderCurve: 'continuous' },
  mark: { width: '84%', height: '84%' },
  symbol: { width: '80%', height: '80%' },
});
