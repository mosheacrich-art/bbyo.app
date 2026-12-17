import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { colors, radius } from '@bbyo/theme';

type Props = {
  valor: number;
  tono?: 'claro' | 'oscuro';
  alto?: number;
};

/** Barra de progreso fina que se llena con una animación corta al aparecer. */
export function BarraProgreso({ valor, tono = 'oscuro', alto = 6 }: Props) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: Math.max(0, Math.min(1, valor)),
      duration: 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [anim, valor]);

  const claro = tono === 'claro';
  return (
    <View
      style={[styles.pista, { height: alto, backgroundColor: claro ? colors.lineaSobreMarca : colors.suave }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(valor * 100) }}
    >
      <Animated.View
        style={[
          styles.relleno,
          {
            backgroundColor: claro ? colors.acento : colors.marca,
            width: anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  pista: {
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  relleno: {
    height: '100%',
    borderRadius: radius.pill,
  },
});
