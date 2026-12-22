export const colors = {
  background: '#F5F7FB',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFD',
  navy: '#101B3D',
  navySoft: '#24345F',
  indigo: '#5B5FEF',
  violet: '#7C4DFF',
  indigoSoft: '#EEF0FF',
  text: '#17213F',
  textMuted: '#71809D',
  border: '#E6EAF2',
  success: '#158A68',
  successSoft: '#E8F7F1',
  warning: '#B7791F',
  warningSoft: '#FFF6DF',
  danger: '#C5485B',
  dangerSoft: '#FFF0F2',
};

export const spacing = { xs: 6, sm: 10, md: 16, lg: 22, xl: 30, xxl: 40 };
export const radii = { sm: 10, md: 14, lg: 20, pill: 999 };
export const shadows = {
  card: { shadowColor: '#17213F', shadowOpacity: 0.06, shadowRadius: 16, shadowOffset: { width: 0, height: 7 }, elevation: 3 },
};

export const typography = {
  display: { color: colors.navy, fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  title: { color: colors.navy, fontSize: 24, fontWeight: '800', letterSpacing: -0.2 },
  section: { color: colors.navy, fontSize: 18, fontWeight: '800' },
  body: { color: colors.text, fontSize: 14, lineHeight: 21 },
  muted: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  label: { color: colors.navySoft, fontSize: 12, fontWeight: '700', letterSpacing: 0.2 },
};
