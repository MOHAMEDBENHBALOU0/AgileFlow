import React, { useContext } from 'react';
import { View } from 'react-native';
import { initialWindowMetrics, SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { createStyles } from '../../context/ThemeContext';
import { layout } from '../../theme';

const NO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

export default function AppScreen({ children, style, clearHeader = true }) {
  const styles = useStyles();
  const insets = useContext(SafeAreaInsetsContext) || initialWindowMetrics?.insets || NO_INSETS;
  return (
    <View style={[styles.screen, { paddingTop: insets.top + (clearHeader ? layout.headerClearance : 0), paddingBottom: insets.bottom }, style]}>
      {children}
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  screen: { flex: 1, backgroundColor: colors.background },
}));
