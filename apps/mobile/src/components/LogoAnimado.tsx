import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { colors, festivos, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';

type Props = {
  /** Se llama cuando termina la animación (o enseguida si el sistema pide menos movimiento). */
  onTerminar: () => void;
};

const LETRAS = t.marca.nombre.split('');
const TAMANO = 84;

/**
 * Entrada mientras arranca la app: las cuatro letras de BBYO caen una detrás de otra con un pequeño rebote,
 * una línea de colores se dibuja debajo y aparece «ESPAÑA». Después el conjunto se desvanece.
 */
export function LogoAnimado({ onTerminar }: Props) {
  const letras = useRef(LETRAS.map(() => new Animated.Value(0))).current;
  const linea = useRef(new Animated.Value(0)).current;
  const pais = useRef(new Animated.Value(0)).current;
  const salida = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let animacion: Animated.CompositeAnimation | null = null;
    let espera: ReturnType<typeof setTimeout> | null = null;

    AccessibilityInfo.isReduceMotionEnabled().then((reducir) => {
      if (reducir) {
        [...letras, linea, pais].forEach((x) => x.setValue(1));
        espera = setTimeout(onTerminar, 700);
        return;
      }
      const suave = Easing.bezier(0.22, 1, 0.36, 1);
      animacion = Animated.sequence([
        Animated.delay(120),
        Animated.stagger(
          85,
          letras.map((l) => Animated.spring(l, { toValue: 1, useNativeDriver: true, damping: 11, stiffness: 190, mass: 0.8 })),
        ),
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
      <View style={styles.letras}>
        {LETRAS.map((letra, i) => (
          <Animated.Text
            key={i}
            style={[
              styles.letra,
              {
                opacity: letras[i]!.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
                transform: [
                  { translateY: letras[i]!.interpolate({ inputRange: [0, 1], outputRange: [-46, 0] }) },
                  { rotate: letras[i]!.interpolate({ inputRange: [0, 1], outputRange: [i % 2 ? '9deg' : '-9deg', '0deg'] }) },
                ],
              },
            ]}
          >
            {letra}
          </Animated.Text>
        ))}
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
  centro: { alignItems: 'center', gap: 12 },
  letras: { flexDirection: 'row' },
  letra: { ...tipo.heading, fontWeight: '900', fontSize: TAMANO, lineHeight: TAMANO * 1.05, letterSpacing: -3, color: colors.white },
  linea: { flexDirection: 'row', width: 172, height: 6, borderRadius: 3, overflow: 'hidden' },
  tramo: { flex: 1 },
  pais: { ...tipo.bodyBold, fontSize: 15, letterSpacing: 7, color: colors.acento, marginLeft: 7 },
});
