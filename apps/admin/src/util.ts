import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ErrorApi } from './api';

const ZONA = 'Europe/Madrid';
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', { timeZone: ZONA, ...o });
const mayus = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** «Jue 24 dic · 18:30» */
export const fechaHora = (iso: string) => {
  const d = new Date(iso);
  return `${mayus(fmt({ weekday: 'short', day: 'numeric', month: 'short' }).format(d).replace(/[.,]/g, ''))} · ${fmt({ hour: '2-digit', minute: '2-digit' }).format(d)}`;
};
/** «24 dic 2026» */
export const fechaCorta = (iso: string) => fmt({ day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)).replace(/\./g, '');
export const diaMes = (iso: string) => ({
  dia: fmt({ day: 'numeric' }).format(new Date(iso)),
  mes: fmt({ month: 'short' }).format(new Date(iso)).replace('.', '').toUpperCase(),
});

export const euros = (centimos: number) => (centimos === 0 ? 'Gratis' : new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(centimos / 100));

export function tamano(bytes: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB`;
}

/** ISO → valor de un <input type="datetime-local"> en la hora del navegador, y vuelta. */
export function aCampoFecha(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
export const deCampoFecha = (valor: string): string | null => (valor && !Number.isNaN(Date.parse(valor)) ? new Date(valor).toISOString() : null);

export type Consulta<T> = { datos: T | null; cargando: boolean; error: unknown; recargar: () => Promise<void> };

/** Pide una consulta del panel al montar y la deja lista para recargar después de cada cambio. */
export function useConsulta<T>(ruta: string | null, input?: unknown): Consulta<T> {
  const [estado, setEstado] = useState<{ datos: T | null; cargando: boolean; error: unknown }>({ datos: null, cargando: !!ruta, error: null });
  const clave = ruta ? `${ruta}|${JSON.stringify(input ?? null)}` : null;
  const vigente = useRef(clave);
  vigente.current = clave;

  const recargar = useCallback(async () => {
    if (!ruta || !clave) return;
    try {
      const datos = await api.consulta<T>(ruta, input);
      if (vigente.current === clave) setEstado({ datos, cargando: false, error: null });
    } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'UNAUTHORIZED') window.dispatchEvent(new Event('bbyo:sin-sesion'));
      if (vigente.current === clave) setEstado((a) => ({ ...a, cargando: false, error: e }));
    }
    // `input` va dentro de `clave`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ruta, clave]);

  useEffect(() => {
    setEstado({ datos: null, cargando: !!ruta, error: null });
    void recargar();
  }, [recargar, ruta]);

  return { ...estado, recargar };
}

/** Para una acción (guardar, borrar…): lleva la cuenta de si está en marcha y del error que dé. */
export function useAccion() {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const hacer = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setOcupado(true);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'UNAUTHORIZED') window.dispatchEvent(new Event('bbyo:sin-sesion'));
      setError(e);
      return undefined;
    } finally {
      setOcupado(false);
    }
  }, []);
  return { ocupado, error, hacer, limpiar: () => setError(null) };
}
