import { useCallback, useEffect, useRef, useState } from 'react';
import type { Resultado } from './api';

type Estado<T> = { fase: 'cargando' } | { fase: 'error' } | { fase: 'listo'; valor: T };

/** Pide algo a la API al montar la pantalla: cargando → listo o error, con `reintentar`. */
export function usePedir<T>(pedir: () => Promise<Resultado<T>>, dependencias: unknown[]) {
  const [estado, setEstado] = useState<Estado<T>>({ fase: 'cargando' });
  const vivo = useRef(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const cargar = useCallback(async (silencio = false) => {
    if (!silencio) setEstado({ fase: 'cargando' });
    const r = await pedir();
    if (!vivo.current) return;
    if (r.ok) setEstado({ fase: 'listo', valor: r.valor });
    else if (!silencio) setEstado({ fase: 'error' });
  }, dependencias);

  useEffect(() => {
    vivo.current = true;
    void cargar();
    return () => {
      vivo.current = false;
    };
  }, [cargar]);

  return { estado, reintentar: () => cargar(), refrescar: () => cargar(true) };
}
