import { BrandColors, type BrandColorSet } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useBrandColors(): BrandColorSet {
  const scheme = useColorScheme();
  return BrandColors[scheme === 'dark' ? 'dark' : 'light'];
}
