import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, shadow, spacing } from '@bbyo/theme';

type Props = {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/** Superficie blanca con sombra suave. Si tiene onPress, se hunde un poco al pulsarla. */
export function Tarjeta({ children, onPress, accessibilityLabel, style }: Props) {
  if (!onPress) return <View style={[styles.base, style]}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.base, style, pressed ? styles.pulsada : null]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...shadow.card,
  },
  pulsada: {
    transform: [{ scale: 0.975 }],
    opacity: 0.94,
  },
});
