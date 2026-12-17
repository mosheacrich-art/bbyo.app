import type { ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { colors, radius, shadow } from '@bbyo/theme';

/**
 * En el navegador de un ordenador, la app se ve como en el móvil: centrada, a tamaño de teléfono,
 * sobre el menta de BBYO. En el móvil (y en pantallas estrechas) ocupa toda la pantalla.
 */
export function MarcoWeb({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  if (Platform.OS !== 'web' || width < 520) return <>{children}</>;
  return (
    <View style={styles.fondo}>
      <View style={styles.telefono}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.suave, alignItems: 'center', justifyContent: 'center', padding: 16 },
  telefono: {
    width: '100%',
    maxWidth: 430,
    height: '100%',
    maxHeight: 880,
    borderRadius: radius.xl + 4,
    overflow: 'hidden',
    backgroundColor: colors.white,
    ...shadow.hero,
  },
});
