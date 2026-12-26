import React from 'react';
import { Image } from 'react-native';

const logo = require('../../../assets/brand/logo-tile.png');

/** The full AgileFlow logo, name included, on its white tile. */
export default function BrandLogo({ size = 128, style }) {
  return (
    <Image source={logo} resizeMode="contain" fadeDuration={0} accessible accessibilityRole="image" accessibilityLabel="AgileFlow" accessibilityIgnoresInvertColors style={[{ width: size, height: size }, style]} />
  );
}
