import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, festivos, logo, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';

type Props = {
  /** Se llama cuando termina la animación (o enseguida si el sistema pide menos movimiento). */
  onTerminar: () => void;
};

const ALTO = 92;
const ANCHO_LETRAS = logo.ancho - logo.inicioLetras;

/**
 * Entrada mientras arranca la app: el símbolo de BBYO crece con un pequeño rebote, las letras entran desde su lado,
 * una línea de colores se dibuja debajo y aparece «ESPAÑA». Después el conjunto se desvanece.
 */
export function LogoAnimado({ onTerminar }: Props) {
  const simbolo = useRef(new Animated.Value(0)).current;
  const letras = useRef(new Animated.Value(0)).current;
  const linea = useRef(new Animated.Value(0)).current;
  const pais = useRef(new Animated.Value(0)).current;
  const salida = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let animacion: Animated.CompositeAnimation | null = null;
    let espera: ReturnType<typeof setTimeout> | null = null;

    AccessibilityInfo.isReduceMotionEnabled().then((reducir) => {
      if (reducir) {
        [simbolo, letras, linea, pais].forEach((x) => x.setValue(1));
        espera = setTimeout(onTerminar, 700);
        return;
      }
      const suave = Easing.bezier(0.22, 1, 0.36, 1);
      animacion = Animated.sequence([
        Animated.delay(120),
        Animated.spring(simbolo, { toValue: 1, useNativeDriver: true, damping: 10, stiffness: 170, mass: 0.8 }),
        Animated.timing(letras, { toValue: 1, duration: 420, easing: suave, useNativeDriver: true }),
        Animated.parallel([
          Animated.timing(linea, { toValue: 1, duration: 460, easing: suave, useNativeDriver: true }),
          Animated.timing(pais, { toValue: 1, duration: 460, delay: 120, easing: suave, useNativeDriver: true }),
        ]),
        Animated.delay(480),
        Animated.timing(salida, { toValue: 1, duration: 360, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
      ]);
      animacion.start(({ finished }) => finished && onTerminar());
    });

    return () => {
      animacion?.stop();
      if (espera) clearTimeout(espera);
    };
    // La animación se lanza una sola vez al montar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const conjunto = {
    opacity: salida.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
    transform: [{ scale: salida.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }],
  };

  return (
    <Animated.View style={[styles.centro, conjunto]} accessible accessibilityRole="image" accessibilityLabel={t.marca.completo}>
      <View style={styles.logo}>
        <Animated.View
          style={{
            opacity: simbolo.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
            transform: [{ scale: simbolo.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }, { rotate: simbolo.interpolate({ inputRange: [0, 1], outputRange: ['-14deg', '0deg'] }) }],
          }}
        >
          <Svg width={(ALTO * logo.anchoSimbolo) / logo.alto} height={ALTO} viewBox={`0 0 ${logo.anchoSimbolo} ${logo.alto}`}>
            <Path d={logo.simbolo} fill={colors.white} fillRule="evenodd" />
          </Svg>
        </Animated.View>
        <Animated.View style={{ opacity: letras, transform: [{ translateX: letras.interpolate({ inputRange: [0, 1], outputRange: [-22, 0] }) }] }}>
          <Svg width={(ALTO * ANCHO_LETRAS) / logo.alto} height={ALTO} viewBox={`${logo.inicioLetras} 0 ${ANCHO_LETRAS} ${logo.alto}`}>
            <Path d={logo.letras} fill={colors.white} fillRule="evenodd" />
          </Svg>
        </Animated.View>
      </View>
      {/* La línea de colores se dibuja de izquierda a derecha */}
      <Animated.View style={[styles.linea, { transform: [{ scaleX: linea }], opacity: linea }]}>
        {festivos.slice(1).map((c) => (
          <View key={c} style={[styles.tramo, { backgroundColor: c }]} />
        ))}
      </Animated.View>
      <Animated.View style={{ opacity: pais, transform: [{ translateY: pais.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
        <Text style={styles.pais}>{t.marca.pais.toUpperCase()}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  centro: { alignItems: 'center', gap: 16 },
  logo: { flexDirection: 'row', alignItems: 'center', gap: (ALTO * (logo.inicioLetras - logo.anchoSimbolo)) / logo.alto },
  linea: { flexDirection: 'row', width: 172, height: 6, borderRadius: 3, overflow: 'hidden' },
  tramo: { flex: 1 },
  pais: { ...tipo.bodyBold, fontSize: 15, letterSpacing: 7, color: colors.acento, marginLeft: 7 },
});
