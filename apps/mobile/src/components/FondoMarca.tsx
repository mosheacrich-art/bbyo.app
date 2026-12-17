import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { colors, festivos } from '@bbyo/theme';
import { useSinMovimiento } from '@/components/Revelar';

/**
 * Fondo de marca para las cabeceras sin foto: sobre el índigo, unas formas de colores grandes y suaves que
 * flotan muy despacio. Ocupa todo su contenedor, que es quien pone el color de fondo.
 */
const FORMAS = [
  { color: festivos[1], tamano: 260, x: '58%', y: '-12%', dx: -18, dy: 22, opacidad: 0.5 },
  { color: festivos[3], tamano: 210, x: '-18%', y: '34%', dx: 22, dy: -16, opacidad: 0.4 },
  { color: festivos[2], tamano: 150, x: '70%', y: '62%', dx: -14, dy: -20, opacidad: 0.36 },
] as const;

export function FondoMarca() {
  const sinMovimiento = useSinMovimiento();
  const deriva = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (sinMovimiento) return;
    const vaiven = Animated.loop(
      Animated.sequence([
        Animated.timing(deriva, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(deriva, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    vaiven.start();
    return () => vaiven.stop();
  }, [sinMovimiento, deriva]);

  return (
    <View style={[StyleSheet.absoluteFill, styles.recorte]} pointerEvents="none">
      {FORMAS.map((f) => (
        <Animated.View
          key={f.color}
          style={{
            position: 'absolute',
            left: f.x,
            top: f.y,
            width: f.tamano,
            height: f.tamano,
            borderRadius: f.tamano / 2,
            backgroundColor: f.color,
            opacity: f.opacidad,
            transform: [
              { translateX: deriva.interpolate({ inputRange: [0, 1], outputRange: [0, f.dx] }) },
              { translateY: deriva.interpolate({ inputRange: [0, 1], outputRange: [0, f.dy] }) },
              { scale: deriva.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
            ],
          }}
        />
      ))}
      {/* Un velo índigo por encima, para que el texto blanco se lea siempre */}
      <View style={[StyleSheet.absoluteFill, styles.velo]} />
    </View>
  );
}

const styles = StyleSheet.create({
  recorte: { overflow: 'hidden' },
  velo: { backgroundColor: colors.marca, opacity: 0.42 },
});
