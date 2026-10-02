import { LinearGradient, type LinearGradientProps } from 'expo-linear-gradient';
import { StyleSheet } from 'react-native';

/** Ember & Plum gradients; 135deg from top-left to bottom-right. */
export const BRAND_GRADIENT = ['#F43F73', '#FF5A5F', '#FF8A3D'] as const;
export const BRAND_GRADIENT_LOCATIONS = [0, 0.45, 1] as const;
export const PLUM_GRADIENT = ['#6A35F0', '#9B5CFF'] as const;

type GradientFillProps = Omit<LinearGradientProps, 'colors'> & { kind?: 'brand' | 'plum' };

/** Absolute-fill gradient layer; place it first inside a rounded container so children render above it. */
function GradientFill({ kind = 'brand', style, ...props }: GradientFillProps) {
  return (
    <LinearGradient
      colors={kind === 'brand' ? BRAND_GRADIENT : PLUM_GRADIENT}
      locations={kind === 'brand' ? BRAND_GRADIENT_LOCATIONS : undefined}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: 999 }, style]}
      {...props}
    />
  );
}

export { GradientFill };
