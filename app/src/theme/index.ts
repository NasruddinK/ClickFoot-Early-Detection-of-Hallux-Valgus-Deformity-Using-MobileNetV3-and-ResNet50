export const colors = {
  primary: '#3730A3', // deep indigo
  primaryDark: '#1E1B4B',
  primaryLight: '#6366F1',
  teal: '#0D9488',
  tealLight: '#14B8A6',
  coral: '#FF6B6B',
  cyan: '#22D3EE',
  amber: '#F59E0B',
  green: '#10B981',
  red: '#EF4444',
  bg: '#F5F7FF',
  surface: '#FFFFFF',
  border: '#E3E7F5',
  text: '#0F172A',
  textMuted: '#55607A',
  white: '#FFFFFF',
};

export const gradients = {
  hero: ['#1E1B4B', '#3730A3', '#0D9488'] as const,
  primary: ['#4F46E5', '#0D9488'] as const,
  coral: ['#FF6B6B', '#F59E0B'] as const,
  cyan: ['#22D3EE', '#6366F1'] as const,
  soft: ['#EEF2FF', '#ECFEFF'] as const,
};

export const fonts = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semibold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
};

export const radius = { sm: 8, md: 14, lg: 22, pill: 999 };

export const shadow = {
  shadowColor: '#1E1B4B',
  shadowOpacity: 0.08,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 4,
};

export const DESKTOP_BREAKPOINT = 900;
export const MAX_WIDTH = 1180;
