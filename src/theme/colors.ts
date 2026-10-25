export const colors = {
  // Surfaces: one canvas, one card. No third tone.
  background: '#F6F7F6',
  backgroundTop: '#FFFFFF',
  backgroundTint: '#EEF2EE',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceGlass: '#FFFFFF',
  surfaceMuted: '#F1F3F1',

  // Lines do the separating that shadows used to do.
  border: '#E5E8E5',
  borderStrong: '#C9CFCA',

  // Text ramp: three levels, no more.
  text: '#111413',
  textPrimary: '#111413',
  textSecondary: '#5A615D',
  textMuted: '#8A918C',

  // Brand is reserved for the primary action and active states.
  primary: '#0F5132',
  primaryDark: '#0B3C25',
  primarySoft: '#E8EFE9',

  // Muted sage instead of the previous lime highlight.
  accent: '#CBDCCB',
  accentMuted: '#DCE7DC',
  accentSoft: '#DCE7DC',

  success: '#0F7A3D',
  successSoft: '#E6F4EB',
  warning: '#A66A12',
  warningSoft: '#FBF1E0',
  danger: '#B42318',
  dangerSoft: '#FBEAE8',
  info: '#1D4ED8',
  infoSoft: '#EDF2FD',
  neutral: '#5A615D',
  neutralSoft: '#F1F3F1',
  role: {
    owner: {
      active: '#0F5132',
      background: '#F5F8F5',
      border: '#DDE5DD',
      soft: '#E9F1E9',
      surface: '#FCFDFC',
    },
    tenant: {
      active: '#1F5A64',
      background: '#F4F8F9',
      border: '#D9E4E7',
      soft: '#E4EFF1',
      surface: '#FBFDFD',
    },
  },
  shadow: 'rgba(17, 20, 19, 0.08)',
  overlay: 'rgba(17, 20, 19, 0.06)',
};
