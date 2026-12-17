import { useEffect, useId, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '@bbyo/theme';
import { useSinMovimiento } from '@/components/Revelar';

type Props = {
  fuente: ImageSourcePropType;
  /** Cuánto tapa el velo índigo de arriba abajo (0 a 1), repartido a partes iguales. */
  velo: number[];
};

/**
 * Una foto de fondo con un zoom lento que va y vuelve, bajo un velo índigo para que se lea el texto blanco.
 * Ocupa todo su contenedor; el contenedor pone el fondo índigo que se ve mientras la foto carga.
 */
export function FondoFoto({ fuente, velo }: Props) {
  const id = useId();
  const sinMovimiento = useSinMovimiento();
  const zoom = useRef(new Animated.Value(0)).current;
  const aparece = useRef(new Animated.Value(0)).current;
  /** El velo se pinta con el tamaño medido: si el contenedor crece después, el SVG no se estira solo. */
  const [caja, setCaja] = useState({ ancho: 0, alto: 0 });

  useEffect(() => {
    if (sinMovimiento) return;
    const vaiven = Animated.loop(
      Animated.sequence([
        Animated.timing(zoom, { toValue: 1, duration: 11000, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(zoom, { toValue: 0, duration: 11000, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    vaiven.start();
    return () => vaiven.stop();
  }, [sinMovimiento, zoom]);

  return (
    <View
      style={[StyleSheet.absoluteFill, styles.recorte]}
      pointerEvents="none"
      onLayout={(e) => setCaja({ ancho: Math.ceil(e.nativeEvent.layout.width), alto: Math.ceil(e.nativeEvent.layout.height) + 2 })}
    >
      <Animated.Image
        source={fuente}
        onLoad={() => Animated.timing(aparece, { toValue: 1, duration: 500, useNativeDriver: true }).start()}
        style={[
          StyleSheet.absoluteFill,
          styles.foto,
          { opacity: aparece, transform: [{ scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1.02, 1.14] }) }] },
        ]}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
      <Svg style={styles.velo} width={caja.ancho} height={caja.alto}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            {velo.map((o, i) => (
              <Stop key={i} offset={velo.length > 1 ? i / (velo.length - 1) : 0} stopColor={colors.marcaOscura} stopOpacity={o} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={caja.ancho} height={caja.alto} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  recorte: { overflow: 'hidden' },
  foto: { width: '100%', height: '100%' },
  velo: { position: 'absolute', top: 0, left: 0 },
});
