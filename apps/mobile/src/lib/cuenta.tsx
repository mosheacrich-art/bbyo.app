import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { Evento, Inicio } from '@bbyo/shared';
import { api, archivoDe } from './api';
import { borrarSesion, leerSesion } from './sesion';

/**
 * Estado de la cuenta en la app.
 * - `fuera`: sin sesión. No se ve nada: solo entrar o pedir una cuenta.
 * - `cambiar`: entró con la contraseña provisional; la API no da nada hasta que la cambie.
 * - `pendiente`: ha pedido la cuenta y su board todavía no la ha aceptado; la API tampoco da nada.
 * - `dentro`: sesión válida, con todo lo de la pantalla de inicio.
 * Todo sale de la API: no hay modo demo ni datos de ejemplo dentro de la app.
 */
type Estado = { fase: 'fuera' } | { fase: 'cambiar'; token: string } | { fase: 'pendiente'; token: string; chapter: string | null } | { fase: 'dentro'; token: string; datos: Inicio };

export type ResultadoEntrada = 'dentro' | 'cambiar' | 'pendiente' | 'sesion' | 'red';

/** A qué pantalla lleva cada resultado de entrar. */
export const destinoDe = (r: ResultadoEntrada | null) => (r === 'dentro' ? '/inicio' : r === 'cambiar' ? '/cambiar-password' : r === 'pendiente' ? '/pendiente' : '/login');

type Contexto = {
  estado: Estado;
  /** Falso mientras se comprueba, al abrir, si había una sesión guardada: hasta entonces «fuera» no es definitivo. */
  restaurada: boolean;
  /** La comprobación de la sesión guardada, que se lanza una sola vez al abrir la app. */
  restauracion: Promise<ResultadoEntrada | null>;
  /** Valida el token con la API y carga los datos. */
  entrar: (token: string) => Promise<ResultadoEntrada>;
  /** Vuelve a pedir los datos (al volver a la app). Si el token ya no vale, cierra la sesión. */
  recargar: () => Promise<void>;
  salir: () => Promise<void>;
  /** Apuntarse o cancelar: se ve al momento y luego se confirma con la API. Devuelve si salió bien. */
  apuntarse: (id: string) => Promise<boolean>;
  cancelar: (id: string) => Promise<boolean>;
  marcarLeido: (id?: string) => void;
};

const CuentaContext = createContext<Contexto | null>(null);

/** Si una imagen es el mismo archivo que antes, se conserva su URL de antes: así no parpadea al refrescar. */
const mismaImagen = (antes: string | null | undefined, ahora: string | null) => (antes && archivoDe(antes) === archivoDe(ahora) ? antes : ahora);

function conservarImagenes(antes: Inicio, ahora: Inicio): Inicio {
  const flyers = new Map(antes.proximos.map((e) => [e.id, e.flyer]));
  const portadas = new Map(antes.albumes.map((a) => [a.id, a.portada]));
  return {
    ...ahora,
    proximos: ahora.proximos.map((e) => ({ ...e, flyer: mismaImagen(flyers.get(e.id), e.flyer) })),
    albumes: ahora.albumes.map((a) => ({ ...a, portada: mismaImagen(portadas.get(a.id), a.portada) })),
  };
}

export function CuentaProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>({ fase: 'fuera' });
  const estadoRef = useRef(estado);
  estadoRef.current = estado;

  const cambiarDatos = useCallback((fn: (d: Inicio) => Inicio) => {
    setEstado((e) => (e.fase === 'dentro' ? { ...e, datos: fn(e.datos) } : e));
  }, []);
  const cambiarEvento = useCallback((id: string, fn: (e: Evento) => Evento) => cambiarDatos((d) => ({ ...d, proximos: d.proximos.map((e) => (e.id === id ? fn(e) : e)) })), [cambiarDatos]);

  const cerrar = useCallback(async () => {
    const e = estadoRef.current;
    setEstado({ fase: 'fuera' });
    await borrarSesion();
    if (e.fase !== 'fuera') await api.cerrarSesion(e.token);
  }, []);

  const entrar = useCallback(async (token: string): Promise<ResultadoEntrada> => {
    const r = await api.inicio(token);
    if (r.ok) {
      setEstado({ fase: 'dentro', token, datos: r.valor });
      return 'dentro';
    }
    if (r.error === 'cambiar') {
      setEstado({ fase: 'cambiar', token });
      return 'cambiar';
    }
    if (r.error === 'pendiente') {
      const yo = await api.yo(token);
      setEstado({ fase: 'pendiente', token, chapter: yo.ok ? (yo.valor.chapter?.nombre ?? null) : null });
      return 'pendiente';
    }
    if (r.error === 'sesion') await borrarSesion();
    return r.error === 'sesion' ? 'sesion' : 'red';
  }, []);

  // Al abrir (o al recargar la página en el navegador) se recupera la sesión guardada, se esté en la pantalla que se esté.
  const [restaurada, setRestaurada] = useState(false);
  const restauracion = useRef<Promise<ResultadoEntrada | null> | null>(null);
  restauracion.current ??= (async () => {
    const token = await leerSesion();
    return token ? entrar(token) : null;
  })()
    .catch(() => null)
    .finally(() => setRestaurada(true));

  const recargar = useCallback(async () => {
    const e = estadoRef.current;
    // Quien espera a que le acepten: en cuanto el board dice que sí, entra solo.
    if (e.fase === 'pendiente') {
      const r = await entrar(e.token);
      if (r === 'sesion') setEstado({ fase: 'fuera' });
      return;
    }
    if (e.fase !== 'dentro') return;
    const r = await api.inicio(e.token);
    if (r.ok) setEstado((actual) => (actual.fase === 'dentro' ? { ...actual, datos: conservarImagenes(actual.datos, r.valor) } : actual));
    else if (r.error === 'sesion' || r.error === 'cambiar' || r.error === 'pendiente') await cerrar();
  }, [cerrar, entrar]);

  // Al volver a la app se refrescan los datos; con la app abierta, cada minuto: lo que publican los jefes llega solo.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void recargar();
    });
    const reloj = setInterval(() => {
      if (AppState.currentState === 'active') void recargar();
    }, 60_000);
    return () => {
      sub.remove();
      clearInterval(reloj);
    };
  }, [recargar]);

  const valor = useMemo<Contexto>(() => {
    const inscribir = async (id: string, apuntado: boolean) => {
      const e = estadoRef.current;
      if (e.fase !== 'dentro') return false;
      const antes = e.datos.proximos.find((x) => x.id === id);
      if (antes && antes.apuntado !== apuntado) cambiarEvento(id, (x) => ({ ...x, apuntado, inscritos: Math.max(0, x.inscritos + (apuntado ? 1 : -1)) }));
      const r = await (apuntado ? api.apuntarse(e.token, id) : api.cancelar(e.token, id));
      if (!r.ok && antes) cambiarEvento(id, () => antes);
      // Con la respuesta en la mano se pide el dato real (plazas que quedan, cuántos van).
      void recargar();
      return r.ok;
    };
    return {
      estado,
      restaurada,
      restauracion: restauracion.current!,
      entrar,
      recargar,
      salir: cerrar,
      apuntarse: (id) => inscribir(id, true),
      cancelar: (id) => inscribir(id, false),
      marcarLeido: (id) => {
        cambiarDatos((d) => ({ ...d, avisos: d.avisos.map((a) => (!id || a.id === id ? { ...a, leido: true } : a)) }));
        if (estado.fase === 'dentro') void api.leerAviso(estado.token, id);
      },
    };
  }, [estado, restaurada, entrar, recargar, cerrar, cambiarDatos, cambiarEvento]);

  return <CuentaContext.Provider value={valor}>{children}</CuentaContext.Provider>;
}

export function useCuenta() {
  const ctx = useContext(CuentaContext);
  if (!ctx) throw new Error('useCuenta debe usarse dentro de <CuentaProvider>');
  return ctx;
}

/** Los datos de quien ha entrado. Solo en pantallas de la zona de miembros, que ya comprueban que hay sesión. */
export function useDatos(): Inicio & { token: string } {
  const { estado } = useCuenta();
  if (estado.fase !== 'dentro') throw new Error('useDatos sin sesión: la pantalla debe estar dentro de la zona de miembros');
  return useMemo(() => ({ ...estado.datos, token: estado.token }), [estado]);
}

/** El token si hay sesión con acceso, o null. */
export function useToken(): string | null {
  const { estado } = useCuenta();
  return estado.fase === 'dentro' ? estado.token : null;
}
