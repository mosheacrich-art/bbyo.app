import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ComponentProps } from 'react';
import type { Tabs } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { colors, fontSize, radius, shadow, tipo } from '@bbyo/theme';
import { pestanaActivaTocada } from '@/lib/pestanaActiva';

type Icono = keyof typeof Feather.glyphMap;
/** Lo que expo-router pasa a una barra de pestañas propia. */
export type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/**
 * Barra de pestañas flotante, con forma de píldora: icono y etiqueta en cada una, y la activa rellena en índigo.
 * Ocupa su franja al pie (no flota encima del contenido), así ninguna pantalla necesita margen extra.
 */
export function BarraPestanas({ state, descriptors, navigateToTab, insets, iconos }: BottomTabBarProps & { iconos: Record<string, Icono> }) {
  return (
    <View style={[styles.franja, { paddingBottom: Math.max(insets.bottom - 8, 10) }]}>
      <View style={styles.barra} accessibilityRole="tablist">
        {state.routes.map((ruta, i) => {
          const activa = state.index === i;
          const titulo = String(descriptors[ruta.key]?.options.title ?? ruta.name);
          const color = activa ? colors.white : colors.inkMuted;
          return (
            <Pressable
              key={ruta.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: activa }}
              accessibilityLabel={titulo}
              onPress={() => (activa ? pestanaActivaTocada() : navigateToTab(ruta.key))}
              style={({ pressed }) => [styles.pestana, activa && styles.pestanaActiva, pressed && !activa && styles.pestanaPulsada]}
            >
              <Feather name={iconos[ruta.name] ?? 'circle'} size={22} color={color} />
              <Text style={[styles.etiqueta, { color }]} numberOfLines={1}>
                {titulo}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  franja: { backgroundColor: colors.canvasApp, paddingHorizontal: 12, paddingTop: 6 },
  barra: { flexDirection: 'row', gap: 2, padding: 5, borderRadius: radius.pill, backgroundColor: colors.glassBar, ...shadow.bar },
  pestana: { flex: 1, minHeight: 56, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 2 },
  pestanaActiva: { backgroundColor: colors.marca },
  pestanaPulsada: { backgroundColor: colors.fill },
  etiqueta: { ...tipo.bodySemiBold, fontSize: fontSize.micro, letterSpacing: -0.1 },
});
