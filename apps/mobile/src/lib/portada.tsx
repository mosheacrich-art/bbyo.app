import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { PORTADA_POR_DEFECTO, type Portada } from '@bbyo/shared';
import { api } from './api';

/** Lo que se ve antes de que la API conteste (o si no hay conexión): el lema, sin fotos ni eventos. */
const VACIA: Portada = { ...PORTADA_POR_DEFECTO, fotos: [], chapters: [], eventos: [], enlaces: [] };

type Contexto = { portada: Portada; fase: 'cargando' | 'listo' | 'error'; recargar: () => Promise<void> };
const PortadaContext = createContext<Contexto | null>(null);

/** La parte pública se pide una vez para sus tres pestañas, y se refresca al volver a la app. */
export function PortadaProvider({ children }: { children: ReactNode }) {
  const [portada, setPortada] = useState<Portada>(VACIA);
  const [fase, setFase] = useState<Contexto['fase']>('cargando');

  const recargar = useCallback(async () => {
    const r = await api.portada();
    if (r.ok) {
      setPortada(r.valor);
      setFase('listo');
    } else setFase((f) => (f === 'listo' ? f : 'error'));
  }, []);

  useEffect(() => {
    void recargar();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void recargar();
    });
    return () => sub.remove();
  }, [recargar]);

  const valor = useMemo(() => ({ portada, fase, recargar }), [portada, fase, recargar]);
  return <PortadaContext.Provider value={valor}>{children}</PortadaContext.Provider>;
}

export function usePortada() {
  const ctx = useContext(PortadaContext);
  if (!ctx) throw new Error('usePortada debe usarse dentro de <PortadaProvider>');
  return ctx;
}
