import { DarkTheme, DefaultTheme } from '@react-navigation/native';

// Single source of truth for the AgileFlow visual language.
// Everything that depends on the mode lives in `themes`. Components read it with
// useTheme() and createStyles() from context/ThemeContext, never from here.
// Brand palette: blue #0866E8, navy #071B49, light blue #48B9F5 and white. The `indigo`
// and `violet` names predate it: they now hold the primary and secondary brand blues.
// `indigo`/`violet` are tuned for text and icons on the mode's surfaces; `accent`/
// `accentViolet` are the deeper fills that keep white labels readable in both modes.
const darkColors = {
  background: '#07122E',
  backgroundRaised: '#0A1839',
  surface: '#0F2148',
  surfaceMuted: '#152A57',
  surfaceRaised: '#1D3668',
  navy: '#17408A',
  navySoft: '#C3D3EE',
  ink: '#F4F8FF',
  accent: '#0866E8',
  accentViolet: '#0A4DBD',
  indigo: '#48B9F5',
  violet: '#A9C1FF',
  indigoSoft: '#0F3569',
  violetSoft: '#253A78',
  text: '#F3F7FD',
  textMuted: '#9BADCF',
  placeholder: '#8799BF',
  border: '#213B70',
  borderStrong: '#35528F',
  onAccent: '#FFFFFF',
  onAccentMuted: '#D9E9FF',
  success: '#3DDC97',
  successFill: '#117A54',
  successSoft: '#12332C',
  warning: '#F0BC68',
  warningSoft: '#372C17',
  danger: '#FF8B9A',
  dangerFill: '#C93A50',
  dangerSoft: '#3A1D2B',
  scrim: '#040B1E',
  shadow: '#040B1E',
};

const lightColors = {
  background: '#F4F8FD',
  backgroundRaised: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceMuted: '#EFF5FC',
  surfaceRaised: '#E1EBF8',
  navy: '#D3E4FA',
  navySoft: '#34476F',
  ink: '#071B49',
  accent: '#0866E8',
  accentViolet: '#0A4DBD',
  indigo: '#075FD8',
  violet: '#2A4596',
  indigoSoft: '#E4F0FE',
  violetSoft: '#DFE6F8',
  text: '#071B49',
  textMuted: '#4F6186',
  placeholder: '#5B6B8D',
  border: '#DAE5F3',
  borderStrong: '#BACDE6',
  onAccent: '#FFFFFF',
  onAccentMuted: '#E1EEFF',
  success: '#0B7048',
  successFill: '#117A54',
  successSoft: '#E1F5EB',
  warning: '#855200',
  warningSoft: '#FFF2DA',
  danger: '#BC2A44',
  dangerFill: '#C93A50',
  dangerSoft: '#FDE8EC',
  scrim: '#071B49',
  shadow: '#0B2A66',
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
  dark: buildTheme('dark', darkColors, { heroGradient: ['#0D3F8C', '#0A2358'], authGradient: ['#0C2F6E', '#0A1839'], cardShadow: 0.22, overlayShadow: 0.45 }),
  light: buildTheme('light', lightColors, { heroGradient: ['#D6E8FF', '#EAF5FE'], authGradient: ['#D3E7FE', '#EAF4FE'], cardShadow: 0.07, overlayShadow: 0.18 }),
};
