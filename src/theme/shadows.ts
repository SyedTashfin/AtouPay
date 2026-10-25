import { colors } from '@/src/theme/colors';

// Shadows are gone by default: hairline borders and spacing carry the layout.
// These stay as no-ops so existing call sites keep compiling; the only real
// shadow left is for floating overlays (sheets, toasts).
export const shadows = {
  card: {
    shadowColor: colors.shadow,
    shadowOpacity: 0,
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowRadius: 0,
    elevation: 0,
  },
  glass: {
    shadowColor: colors.shadow,
    shadowOpacity: 0,
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowRadius: 0,
    elevation: 0,
  },
  soft: {
    shadowColor: colors.shadow,
    shadowOpacity: 0.1,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowRadius: 8,
    elevation: 2,
  },
  button: {
    shadowColor: colors.shadow,
    shadowOpacity: 0,
    shadowOffset: {
      width: 0,
      height: 0,
    },
    shadowRadius: 0,
    elevation: 0,
  },
};
