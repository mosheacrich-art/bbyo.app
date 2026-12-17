import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  useWindowDimensions,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

/** True si la persona ha pedido «Reducir movimiento» en el móvil: entonces nada se mueve ni cuenta. */
export function useSinMovimiento() {
  const [sin, setSin] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setSin).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSin);
    return () => sub.remove();
  }, []);
  return sin;
}

type Zona = {
  /** Hasta dónde se ha visto ya el contenido (posición del borde inferior de la ventana). */
  limite: () => number;
  suscribir: (fn: () => void) => () => void;
  /** Dónde empieza, dentro del scroll, el bloque que contiene los `<Revelar>` (p. ej. debajo de una portada). */
  base: number;
};

const ZonaContext = createContext<Zona | null>(null);

/**
 * Para una pantalla con scroll: avisa a los `<Revelar>` de dentro cuando entran en pantalla.
 * `onScroll` se pasa al ScrollView (con `scrollEventThrottle={16}`).
 */
export function useZonaRevelar(base = 0) {
  const { height } = useWindowDimensions();
  const limite = useRef(height);
  const oyentes = useRef(new Set<() => void>());

  const zona = useMemo<Zona>(
    () => ({
      base,
      limite: () => limite.current,
      suscribir: (fn) => {
        oyentes.current.add(fn);
        return () => oyentes.current.delete(fn);
      },
    }),
    [base],
  );

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const hasta = e.nativeEvent.contentOffset.y + height;
      if (hasta <= limite.current) return;
      limite.current = hasta;
      oyentes.current.forEach((fn) => fn());
    },
    [height],
  );

  return { zona, onScroll };
}

export function ZonaRevelar({ zona, children }: { zona: Zona; children: ReactNode }) {
  return <ZonaContext.Provider value={zona}>{children}</ZonaContext.Provider>;
}

type Props = {
  children: ReactNode;
  retraso?: number;
  /** Se llama una vez, cuando el bloque entra en pantalla (p. ej. para arrancar un contador). */
  alVer?: () => void;
  style?: StyleProp<ViewStyle>;
};

/** Un bloque que aparece (sube y se aclara) la primera vez que entra en pantalla al deslizar. */
export function Revelar({ children, retraso = 0, alVer, style }: Props) {
  const zona = useContext(ZonaContext);
  const sinMovimiento = useSinMovimiento();
  const avance = useRef(new Animated.Value(0)).current;
  const y = useRef<number | null>(null);
  const visto = useRef(false);
  const alVerRef = useRef(alVer);
  alVerRef.current = alVer;

  const comprobar = useCallback(() => {
    if (visto.current || y.current === null) return;
    if (zona && y.current + zona.base > zona.limite() - 48) return;
    visto.current = true;
    alVerRef.current?.();
    Animated.timing(avance, { toValue: 1, duration: 520, delay: retraso, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [zona, retraso, avance]);

  useEffect(() => zona?.suscribir(comprobar), [zona, comprobar]);

  const onLayout = (e: LayoutChangeEvent) => {
    y.current = e.nativeEvent.layout.y;
    comprobar();
  };

  if (sinMovimiento) {
    return (
      <Animated.View onLayout={onLayout} style={style}>
        {children}
      </Animated.View>
    );
  }
  return (
    <Animated.View
      onLayout={onLayout}
      style={[style, { opacity: avance, transform: [{ translateY: avance.interpolate({ inputRange: [0, 1], outputRange: [22, 0] }) }] }]}
    >
      {children}
    </Animated.View>
  );
}
