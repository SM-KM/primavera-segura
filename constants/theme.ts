/**
 * Design tokens taken from the Screen Flow Map mockups
 * (Bosque La Primavera · Respuesta y Monitoreo).
 */
export const colors = {
  primary: '#1F5A43',
  primaryPressed: '#17473A',
  primarySoft: '#E3EEE7',
  primaryTint: '#A9C9B6',
  background: '#F3F6F2',
  surface: '#FFFFFF',
  surfaceMuted: '#EEF3EE',
  border: '#DDE5DF',
  text: '#16231C',
  textMuted: '#5E6E65',
  textSubtle: '#8A988F',
  danger: '#C0392B',
  dangerSoft: '#FBE9E7',
  warning: '#B26A00',
  warningSoft: '#FFF4E0',
  info: '#2E6B8A',
  infoSoft: '#E5F0F6',
  success: '#1F7A4D',
  successSoft: '#E3F2E9',
  admin: '#5B4B9A',
  map: {
    forest: '#CFE3D3',
    stream: '#6FA8C9',
    road: '#9E8A6E',
    trail: '#B07B4F',
    contour: '#B9CDBF',
  },
} as const;

export const severityColors = {
  alta: { fg: colors.danger, bg: colors.dangerSoft },
  media: { fg: colors.warning, bg: colors.warningSoft },
  baja: { fg: colors.success, bg: colors.successSoft },
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const typography = {
  eyebrow: { fontSize: 10, fontWeight: '700' as const, letterSpacing: 0.6, color: colors.primary },
  title: { fontSize: 24, fontWeight: '700' as const, color: colors.text },
  h2: { fontSize: 18, fontWeight: '700' as const, color: colors.text },
  h3: { fontSize: 15, fontWeight: '700' as const, color: colors.text },
  body: { fontSize: 14, color: colors.text },
  caption: { fontSize: 12, color: colors.textMuted },
  kpi: { fontSize: 28, fontWeight: '700' as const, color: colors.text },
};
