import { DarkTheme, DefaultTheme } from '@react-navigation/native';

// Single source of truth for the AgileFlow visual language.
// Everything that depends on the mode lives in `themes`. Components read it with
// useTheme() and createStyles() from context/ThemeContext, never from here.
// `indigo`/`violet` are tuned for text and icons on the mode's surfaces; `accent`/
// `accentViolet` are the deeper fills that keep white labels readable in both modes.
const darkColors = {
  background: '#0A1022',
  backgroundRaised: '#0E1530',
  surface: '#131B38',
  surfaceMuted: '#1A2446',
  surfaceRaised: '#222D55',
  navy: '#24356F',
  navySoft: '#C5CEE6',
  ink: '#F4F7FF',
  accent: '#5B5FEF',
  accentViolet: '#7C4DFF',
  indigo: '#939AFF',
  violet: '#B09AFF',
  indigoSoft: '#232B5C',
  violetSoft: '#2E2560',
  text: '#F3F6FD',
  textMuted: '#9AA7C7',
  placeholder: '#8491B3',
  border: '#263158',
  borderStrong: '#3A4778',
  onAccent: '#FFFFFF',
  onAccentMuted: '#DDDFFF',
  success: '#3DDC97',
  successFill: '#117A54',
  successSoft: '#12332C',
  warning: '#F0BC68',
  warningSoft: '#372C17',
  danger: '#FF8B9A',
  dangerFill: '#C93A50',
  dangerSoft: '#3A1D2B',
  scrim: '#050814',
  shadow: '#050814',
};

const lightColors = {
  background: '#F5F6FB',
  backgroundRaised: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F3FA',
  surfaceRaised: '#E5E9F5',
  navy: '#D9E0F6',
  navySoft: '#3C4867',
  ink: '#0E1530',
  accent: '#5B5FEF',
  accentViolet: '#7C4DFF',
  indigo: '#474CD6',
  violet: '#6A3FE0',
  indigoSoft: '#EBECFE',
  violetSoft: '#F0EAFF',
  text: '#141C36',
  textMuted: '#55617F',
  placeholder: '#5F6A88',
  border: '#E0E4F0',
  borderStrong: '#C5CDE2',
  onAccent: '#FFFFFF',
  onAccentMuted: '#E6E7FF',
  success: '#0B7048',
  successFill: '#117A54',
  successSoft: '#E1F5EB',
  warning: '#855200',
  warningSoft: '#FFF2DA',
  danger: '#BC2A44',
  dangerFill: '#C93A50',
  dangerSoft: '#FDE8EC',
  scrim: '#0B1230',
  shadow: '#1B2550',
};

export const spacing = { xxs: 4, xs: 6, sm: 10, md: 16, lg: 22, xl: 30, xxl: 40 };
export const radii = { xs: 8, sm: 10, md: 14, lg: 20, pill: 999 };
export const layout = { headerClearance: 58, gutter: 18, touchTarget: 44, maxWidth: 640 };

export const motion = {
  pressScale: 0.97,
  pressOpacity: 0.88,
  fast: 120,
  base: 200,
  slow: 280,
  feedbackHold: 1400,
};

function buildTheme(mode, colors, { heroGradient, authGradient, cardShadow, overlayShadow }) {
  const isDark = mode === 'dark';
  const base = isDark ? DarkTheme : DefaultTheme;
  return {
    mode,
    isDark,
    colors,
    gradients: {
      primary: [colors.accent, colors.accentViolet],
      hero: heroGradient,
      auth: [...authGradient, colors.background],
    },
    shadows: {
      card: { shadowColor: colors.shadow, shadowOpacity: cardShadow, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: isDark ? 3 : 2 },
      overlay: { shadowColor: colors.shadow, shadowOpacity: overlayShadow, shadowRadius: 28, shadowOffset: { width: 0, height: 14 }, elevation: 16 },
    },
    typography: {
      display: { color: colors.text, fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.6 },
      title: { color: colors.text, fontSize: 23, lineHeight: 29, fontWeight: '700', letterSpacing: -0.4 },
      section: { color: colors.text, fontSize: 17, lineHeight: 23, fontWeight: '700', letterSpacing: -0.2 },
      strong: { color: colors.text, fontSize: 15, lineHeight: 21, fontWeight: '600' },
      body: { color: colors.text, fontSize: 14, lineHeight: 21 },
      muted: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
      caption: { color: colors.textMuted, fontSize: 12, lineHeight: 16 },
      label: { color: colors.navySoft, fontSize: 13, lineHeight: 18, fontWeight: '600' },
      eyebrow: { color: colors.indigo, fontSize: 11, lineHeight: 15, fontWeight: '700', letterSpacing: 1.1 },
    },
    // Shared semantic tones used by badges, notices, toasts and icon tiles.
    tones: {
      neutral: { fg: colors.navySoft, bg: colors.surfaceRaised },
      indigo: { fg: colors.indigo, bg: colors.indigoSoft },
      violet: { fg: colors.violet, bg: colors.violetSoft },
      success: { fg: colors.success, bg: colors.successSoft },
      warning: { fg: colors.warning, bg: colors.warningSoft },
      danger: { fg: colors.danger, bg: colors.dangerSoft },
    },
    navigationTheme: {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.indigo,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        notification: colors.accentViolet,
      },
    },
  };
}

export const themes = {
  dark: buildTheme('dark', darkColors, { heroGradient: ['#2A3170', '#1B2350'], authGradient: ['#1C2454', '#0E1530'], cardShadow: 0.22, overlayShadow: 0.45 }),
  light: buildTheme('light', lightColors, { heroGradient: ['#E4E6FF', '#F1EBFF'], authGradient: ['#DFE1FF', '#EFEFFE'], cardShadow: 0.07, overlayShadow: 0.18 }),
};
