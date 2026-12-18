import { Platform } from 'react-native';
import type { Album, Aviso, CambiarPasswordInput, Evento, Foto, Inicio, LoginInput, Recurso, RegistroInput, Yo } from '@bbyo/shared';

/**
 * Cliente de la API para la app (Better Auth + tRPC por HTTP).
 *
 * - Login con correo y contraseña: la API devuelve un token de sesión revocable (cabecera `set-auth-token`).
 *   La contraseña nunca se guarda: solo el token (ver `sesion.ts`).
 * - La app no tiene parte pública. Una cuenta se pide desde aquí (queda pendiente y la API responde `PENDIENTE` a todo
 *   hasta que su board la acepta) o la da el chapter con una contraseña provisional (`CAMBIAR_PASSWORD` hasta que se cambia).
 * - Los mensajes de error no distinguen si el correo existe.
 */

/** API de producción (Google Cloud, Madrid). Se rellena al desplegar; en desarrollo manda EXPO_PUBLIC_API_URL. */
const PRODUCCION = 'https://api-806230162745.europe-southwest1.run.app';

/** En el navegador la app la sirve la propia API (/app), así que habla con su mismo origen. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || (Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : PRODUCCION)).replace(/\/+$/, '');

const ESPERA_MS = 20_000;

/** credenciales: correo o contraseña mal · sesion: el token ya no vale · cambiar: falta cambiar la provisional · pendiente: su board no ha aceptado la cuenta · red: sin conexión o fallo del servidor. */
export type ErrorApi = 'credenciales' | 'sesion' | 'cambiar' | 'pendiente' | 'password_actual' | 'no_admite' | 'no_encontrado' | 'demasiadas' | 'red';
export type Resultado<T> = { ok: true; valor: T } | { ok: false; error: ErrorApi };

type RespuestaTrpc<T> = { result?: { data: T }; error?: { message?: string } };

async function pedir(ruta: string, init: { metodo?: 'GET' | 'POST'; token?: string | null; cuerpo?: unknown } = {}): Promise<Response | null> {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), ESPERA_MS);
  try {
    return await fetch(`${API_URL}${ruta}`, {
      method: init.metodo ?? 'GET',
      headers: { 'content-type': 'application/json', ...(init.token ? { authorization: `Bearer ${init.token}` } : {}) },
      body: init.cuerpo === undefined ? undefined : JSON.stringify(init.cuerpo),
      credentials: 'omit',
      signal: control.signal,
    });
  } catch {
    return null;
  } finally {
    clearTimeout(reloj);
  }
}

async function leer<T>(res: Response | null): Promise<Resultado<T>> {
  if (!res) return { ok: false, error: 'red' };
  const cuerpo = (await res.json().catch(() => ({}))) as RespuestaTrpc<T>;
  if (res.ok && cuerpo.result) return { ok: true, valor: cuerpo.result.data };
  if (res.status === 401) return { ok: false, error: 'sesion' };
  if (res.status === 404) return { ok: false, error: 'no_encontrado' };
  if (res.status === 429) return { ok: false, error: 'demasiadas' };
  const mensaje = cuerpo.error?.message;
  if (mensaje === 'CAMBIAR_PASSWORD') return { ok: false, error: 'cambiar' };
  if (mensaje === 'PENDIENTE') return { ok: false, error: 'pendiente' };
  if (mensaje === 'PASSWORD_ACTUAL_INCORRECTA') return { ok: false, error: 'password_actual' };
  if (mensaje === 'NO_ADMITE') return { ok: false, error: 'no_admite' };
  return { ok: false, error: 'red' };
}

/** Consulta (GET, con el input en la URL). */
const consulta = async <T,>(ruta: string, token: string | null, input?: unknown) =>
  leer<T>(await pedir(`/trpc/${ruta}${input === undefined ? '' : `?input=${encodeURIComponent(JSON.stringify(input))}`}`, { token }));
/** Mutación (POST). */
const mutacion = async <T,>(ruta: string, token: string | null, input: unknown = {}) => leer<T>(await pedir(`/trpc/${ruta}`, { token, metodo: 'POST', cuerpo: input }));

export const api = {
  async iniciarSesion(input: LoginInput): Promise<Resultado<string>> {
    const res = await pedir('/api/auth/sign-in/email', { metodo: 'POST', cuerpo: { email: input.email, password: input.password } });
    if (!res) return { ok: false, error: 'red' };
    const token = res.headers.get('set-auth-token');
    if (res.ok && token) return { ok: true, valor: token };
    // 401 (credenciales) y 403 (cuenta bloqueada) dan el mismo mensaje: no se revela qué cuentas existen.
    if (res.status === 401 || res.status === 403) return { ok: false, error: 'credenciales' };
    return { ok: false, error: 'red' };
  },
  /** Cierra la sesión en el servidor (el token deja de valer). Si no hay conexión, la app la borra igualmente. */
  async cerrarSesion(token: string): Promise<void> {
    await pedir('/api/auth/sign-out', { metodo: 'POST', token, cuerpo: {} });
  },

  /** Lo único que se puede pedir sin sesión: los chapters (para elegir el suyo) y la cuenta. */
  chaptersRegistro: () => consulta<{ id: string; nombre: string }[]>('registro.chapters', null),
  pedirCuenta: (input: RegistroInput) => mutacion<{ ok: true }>('registro.crear', null, input),

  yo: (token: string) => consulta<Yo>('yo', token),
  cambiarPassword: (token: string, input: CambiarPasswordInput) => mutacion<{ ok: true }>('cuenta.cambiarPassword', token, input),
  inicio: (token: string) => consulta<Inicio>('inicio', token),

  evento: (token: string, id: string) => consulta<Evento>('eventos.ver', token, { id }),
  apuntarse: (token: string, id: string) => mutacion<{ ok: true }>('eventos.apuntarse', token, { id }),
  cancelar: (token: string, id: string) => mutacion<{ ok: true }>('eventos.cancelar', token, { id }),

  avisos: (token: string) => consulta<Aviso[]>('avisos.lista', token),
  leerAviso: (token: string, id?: string) => mutacion<{ ok: true }>('avisos.leer', token, id ? { id } : {}),

  albumes: (token: string) => consulta<Album[]>('fotos.albumes', token),
  album: (token: string, id: string) => consulta<{ id: string; titulo: string; fotos: Foto[] }>('fotos.album', token, { id }),

  toolbox: (token: string) => consulta<Recurso[]>('toolbox.lista', token),
  verRecurso: (token: string, id: string) => consulta<{ url: string }>('toolbox.ver', token, { id }),
};

/**
 * Las URL firmadas de las fotos cambian en cada respuesta (firma nueva) aunque el archivo sea el mismo.
 * Esto devuelve la parte que no cambia, para no volver a descargar una imagen que ya está en pantalla.
 */
export function archivoDe(url: string | null): string | null {
  if (!url) return null;
  const [ruta, consultaUrl = ''] = url.split('?');
  return new URLSearchParams(consultaUrl).get('c') ?? ruta ?? null;
}
