// ─── CurvyStyle Design System ──────────────────────────────────────────────
// Brand colors and typography tokens for the mobile POS app.
// Ref: docs/context/brand_identity.md

export const Colors = {
  // Brand palette
  primary: '#6C4947',       // Main burgundy — buttons, titles, icons
  primaryHover: '#8B5E5C',  // Hover / secondary elements
  background: '#FFF8F5',    // Linen — app background
  surface: '#FFFFFF',       // Cards, modals, input backgrounds
  border: '#E8D5CE',        // Subtle divider color

  // Text
  textPrimary: '#6C4947',
  textSecondary: '#9E7571',
  textDisabled: '#C4A09D',
  textOnPrimary: '#FFFFFF',

  // Semantic
  success: '#4CAF6A',
  error: '#E05252',
  warning: '#F0A500',
  info: '#5B7FDE',

  // Receipt / neutral
  gray100: '#F7F7F7',
  gray200: '#EBEBEB',
  gray500: '#9E9E9E',
  gray800: '#333333',

  // Overlay
  overlay: 'rgba(108, 73, 71, 0.15)',
  backdrop: 'rgba(0, 0, 0, 0.5)',
};

export const FontFamily = {
  light: 'Outfit_300Light',
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semiBold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
};

export const Shadow = {
  card: {
    shadowColor: '#6C4947',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  modal: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 10,
  },
};
