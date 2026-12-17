import { useCallback, type RefObject } from 'react';
import { useFocusEffect } from 'expo-router';

type Oyente = () => void;
const oyentes = new Set<Oyente>();

/** La barra de pestañas avisa cuando se toca la pestaña en la que ya se está. */
export function pestanaActivaTocada() {
  oyentes.forEach((fn) => fn());
}

/** En una pantalla con pestañas: al tocar su pestaña estando ya en ella, la lista sube al principio (como en iOS). */
export function useSubirAlInicio(lista: RefObject<{ scrollTo: (o: { y: number; animated?: boolean }) => void } | null>) {
  useFocusEffect(
    useCallback(() => {
      const subir = () => lista.current?.scrollTo({ y: 0, animated: true });
      oyentes.add(subir);
      return () => {
        oyentes.delete(subir);
      };
    }, [lista]),
  );
}
