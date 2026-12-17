import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { colors, fontSize, radius, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { Boton } from '@/components/Boton';
import { useSinMovimiento } from '@/components/Revelar';

/** Un hueco gris que late despacio mientras llega el contenido. */
export function Hueco({ alto, ancho = '100%', style }: { alto: number; ancho?: DimensionValue; style?: StyleProp<ViewStyle> }) {
  const sinMovimiento = useSinMovimiento();
  const pulso = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (sinMovimiento) return;
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(pulso, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulso, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [sinMovimiento, pulso]);
  return <Animated.View style={[styles.hueco, { height: alto, width: ancho, opacity: pulso.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }, style]} />;
}

/** Mientras carga una lista: tres huecos con la forma de las tarjetas. */
export function Cargando() {
  return (
    <View style={styles.pila} accessibilityLabel={t.comun.cargando} accessibilityRole="progressbar">
      <Hueco alto={96} />
      <Hueco alto={96} />
      <Hueco alto={96} />
    </View>
  );
}

/** Nada que enseñar todavía, o no se pudo cargar (con «Reintentar»). */
export function Vacio({ icono, texto, reintentar }: { icono: keyof typeof Feather.glyphMap; texto: string; reintentar?: () => void }) {
  return (
    <View style={styles.vacio}>
      <View style={styles.circulo}>
        <Feather name={icono} size={24} color={colors.marca} />
      </View>
      <Text style={styles.texto}>{texto}</Text>
      {reintentar ? <Boton variante="texto" titulo={t.comun.reintentar} onPress={reintentar} style={styles.boton} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hueco: { borderRadius: radius.lg, backgroundColor: colors.fill },
  pila: { gap: spacing.sm + 4 },
  vacio: { alignItems: 'center', gap: spacing.sm + 4, paddingVertical: spacing.xl, paddingHorizontal: spacing.lg },
  circulo: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.suave, alignItems: 'center', justifyContent: 'center' },
  texto: { ...tipo.body, fontSize: fontSize.body, lineHeight: 23, color: colors.inkMuted, textAlign: 'center' },
  boton: { alignSelf: 'center' },
});
