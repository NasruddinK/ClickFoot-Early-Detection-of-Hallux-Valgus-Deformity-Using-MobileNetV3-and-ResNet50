import { useWindowDimensions } from 'react-native';
import { DESKTOP_BREAKPOINT } from '@/theme';

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  return { width, height, isDesktop: width >= DESKTOP_BREAKPOINT, isSmall: width < 420 };
}
