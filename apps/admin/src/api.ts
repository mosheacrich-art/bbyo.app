import type { Chapter, Yo } from '@bbyo/shared';

/**
 * El panel se sirve desde el mismo origen que la API (/panel), así que todo va con cookies de sesión
 * propias (HttpOnly): el panel nunca guarda tokens ni datos en el navegador.
 */

export class ErrorApi extends Error {
  constructor(
    /** Código tRPC (UNAUTHORIZED, FORBIDDEN, BAD_REQUEST…) o RED si no hubo respuesta. */
    public codigo: string,
    /** Mensaje de la API (NO_PERMITIDO, CORREO_EN_USO…). */
    mensaje: string,
  ) {
    super(mensaje);
  }
}

type RespuestaTrpc<T> = { result?: { data: T }; error?: { message?: string; data?: { code?: string } } };

async function llamar<T>(ruta: string, init: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/trpc/${ruta}`, { ...init, credentials: 'same-origin', headers: { 'content-type': 'application/json' } });
  } catch {
    throw new ErrorApi('RED', 'RED');
  }
  const cuerpo = (await res.json().catch(() => ({}))) as RespuestaTrpc<T>;
  if (!res.ok || cuerpo.error || !cuerpo.result) throw new ErrorApi(cuerpo.error?.data?.code ?? String(res.status), cuerpo.error?.message ?? '');
  return cuerpo.result.data;
}

/** Consultas tRPC (GET, con el input en la URL) y mutaciones (POST). Los tipos de respuesta vienen de @bbyo/shared. */
export const api = {
  consulta: <T>(ruta: string, input?: unknown) => llamar<T>(input === undefined ? ruta : `${ruta}?input=${encodeURIComponent(JSON.stringify(input))}`, { method: 'GET' }),
  mutacion: <T = { ok: boolean }>(ruta: string, input: unknown) => llamar<T>(ruta, { method: 'POST', body: JSON.stringify(input) }),
};

export type Ambito = { staff: boolean; nacional: boolean; chapterId: string | null };
/** Lo que devuelve `panel.yo`: quién soy, qué gestiono y si hay almacén de archivos. */
export type Jefe = Yo & { ambito: Ambito; chapters: Chapter[]; almacen: boolean };

async function auth(ruta: string, cuerpo: unknown): Promise<Response | null> {
  try {
    return await fetch(`/api/auth/${ruta}`, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
  } catch {
    return null;
  }
}

export const sesion = {
  /** ok · credenciales (correo o contraseña mal, o cuenta bloqueada: no se distingue) · demasiados · red */
  async entrar(email: string, password: string): Promise<'ok' | 'credenciales' | 'demasiados' | 'red'> {
    const res = await auth('sign-in/email', { email, password });
    if (!res) return 'red';
    if (res.ok) return 'ok';
    if (res.status === 429) return 'demasiados';
    return res.status >= 500 ? 'red' : 'credenciales';
  },
  async salir(): Promise<void> {
    await auth('sign-out', {});
  },
};

export async function configuracionDisponible(): Promise<boolean> {
  try {
    const r = await fetch('/api/configuracion-inicial', { credentials: 'same-origin' });
    if (!r.ok) return false;
    return ((await r.json()) as { disponible: boolean }).disponible;
  } catch {
    return false;
  }
}

/** Crea el primer staff. Devuelve el estado HTTP (200 hecho, 403 código incorrecto, 404 ya no disponible, 0 sin conexión). */
export async function configurar(datos: { codigo: string; nombre: string; email: string; password: string }): Promise<number> {
  try {
    const r = await fetch('/api/configuracion-inicial', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos) });
    return r.status;
  } catch {
    return 0;
  }
}
