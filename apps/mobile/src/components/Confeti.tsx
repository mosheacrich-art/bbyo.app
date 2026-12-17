import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { festivos } from '@bbyo/theme';
import { useSinMovimiento } from '@/components/Revelar';

const PIEZAS = 44;
const DURACION = 1900;

type Props = {
  /** Cada vez que cambia (y no es 0), se lanza el confeti. */
  disparo: number;
};

/**
 * Confeti con los colores de BBYO, a pantalla completa sobre lo que haya: sale en abanico hacia arriba, cae girando y se desvanece.
 * Un solo valor animado mueve todas las piezas, en el hilo nativo. Con «Reducir movimiento», no sale.
 */
export function Confeti({ disparo }: Props) {
  // Se mide su propio hueco (toda la pantalla que lo contiene): en el navegador la app va dentro de un marco.
  const [{ width, height }, setCaja] = useState({ width: 0, height: 0 });
  const sinMovimiento = useSinMovimiento();
  const avance = useRef(new Animated.Value(0)).current;

  // Las piezas se sortean en cada disparo: nunca cae igual dos veces.
  const piezas = useMemo(
    () =>
      Array.from({ length: PIEZAS }, (_, i) => {
        const angulo = -Math.PI / 2 + (Math.random() - 0.5) * 1.5;
        const fuerza = 0.34 + Math.random() * 0.4;
        return {
          dx: Math.cos(angulo) * fuerza * width * 1.25,
          arriba: Math.sin(angulo) * fuerza * height * 0.95,
          caida: height * (0.22 + Math.random() * 0.32),
          giro: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 720),
          ancho: 7 + Math.random() * 6,
          alto: 9 + Math.random() * 9,
          redonda: Math.random() < 0.3,
          color: festivos[i % festivos.length]!,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [disparo, width, height],
  );

  useEffect(() => {
    if (!disparo || sinMovimiento) return;
    avance.setValue(0);
    const a = Animated.timing(avance, { toValue: 1, duration: DURACION, easing: Easing.linear, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [disparo, sinMovimiento, avance]);

  if (sinMovimiento) return null;
  // Sale desde abajo, en el centro: de donde está el botón que lo dispara.
  const desde = { x: width / 2, y: height - 110 };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={(e) => setCaja({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      {(disparo && width ? piezas : []).map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: desde.x - p.ancho / 2,
            top: desde.y - p.alto / 2,
            width: p.ancho,
            height: p.redonda ? p.ancho : p.alto,
            borderRadius: p.redonda ? p.ancho / 2 : 2,
            backgroundColor: p.color,
            opacity: avance.interpolate({ inputRange: [0, 0.04, 0.72, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              // Sale rápido y se frena (como con rozamiento) …
              { translateX: avance.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, p.dx * 0.82, p.dx] }) },
              // … sube, se para arriba y cae cada vez más deprisa.
              { translateY: avance.interpolate({ inputRange: [0, 0.28, 0.42, 1], outputRange: [0, p.arriba, p.arriba * 0.94, p.arriba + p.caida * 2.4] }) },
              { rotate: avance.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.giro}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}
