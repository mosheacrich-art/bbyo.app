import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/** Ancho real de un contenedor (no el de la ventana), para dibujos y carruseles que lo llenan. */
export function useAncho(inicial = 0) {
  const [ancho, setAncho] = useState(inicial);
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    setAncho((a) => (a === w ? a : w));
  }, []);
  return [ancho, onLayout] as const;
}
