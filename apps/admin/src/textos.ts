import { USOS_SUBIDA, type Capa, type EstadoEvento, type TipoMiembro, type UsoSubida } from '@bbyo/shared';
import { ErrorApi } from './api';
import { ErrorSubida } from './subidas';

/** Textos del panel que se repiten en varias pantallas. */

export const TIPOS: Record<TipoMiembro | 'staff', string> = {
  staff: 'Staff',
  regional: 'Board de España',
  board: 'Board de chapter',
  miembro: 'Miembro',
  padre: 'Madre o padre',
  alumni: 'Alumni',
};

export const CAPAS: Record<Capa, string> = { local: 'Chapter', regional: 'España', global: 'Internacional' };
export const ESTADOS: Record<EstadoEvento, string> = { borrador: 'Borrador', publicado: 'Publicado', cancelado: 'Cancelado' };

const MENSAJES: Record<string, string> = {
  NO_PERMITIDO: 'No tienes permiso para hacer eso. Puede que sea de otro chapter o de toda España.',
  CORREO_EN_USO: 'Ya hay una cuenta con ese correo.',
  SUBIDA_FALLIDA: 'El archivo no llegó bien o no es del tipo permitido. Vuelve a subirlo.',
  SIN_ALMACEN: 'El almacén de archivos no está configurado: ahora mismo no se puede subir nada.',
  FALTA_CHAPTER: 'Elige el chapter de esta persona.',
  A_TI_MISMO: 'Eso no puedes hacértelo a ti: pídeselo a otro jefe.',
  PASSWORD_ACTUAL_INCORRECTA: 'La contraseña actual no es correcta.',
  CAMBIAR_PASSWORD: 'Antes tienes que cambiar tu contraseña provisional.',
  NO_ADMITE: 'El evento ya no admite inscripciones.',
};

const megas = (bytes: number) => `${Math.round(bytes / (1024 * 1024))} MB`;

/** Convierte cualquier error en una frase para la persona. */
export function mensajeDe(e: unknown, uso?: UsoSubida): string {
  if (e instanceof ErrorSubida) {
    if (e.motivo === 'TIPO') return `«${e.archivo}»: ese tipo de archivo no se puede subir aquí.`;
    if (e.motivo === 'GRANDE') return `«${e.archivo}» pesa demasiado${uso ? ` (máximo ${megas(USOS_SUBIDA[uso].max)})` : ''}.`;
    if (e.motivo === 'IMAGEN') return `«${e.archivo}»: no se ha podido leer la imagen. Prueba con JPG o PNG.`;
    return `«${e.archivo}» no se ha podido subir. Comprueba la conexión y vuelve a intentarlo.`;
  }
  if (e instanceof ErrorApi) {
    if (MENSAJES[e.message]) return MENSAJES[e.message]!;
    if (e.codigo === 'RED') return 'No hay conexión con el servidor. Inténtalo de nuevo en un momento.';
    if (e.codigo === 'UNAUTHORIZED') return 'Tu sesión ha caducado. Vuelve a entrar.';
    if (e.codigo === 'FORBIDDEN') return MENSAJES.NO_PERMITIDO!;
    if (e.codigo === 'NOT_FOUND') return 'Eso ya no existe. Recarga la página.';
    if (e.codigo === 'BAD_REQUEST') return 'Hay algún dato que no es correcto. Revísalo y vuelve a intentarlo.';
    if (e.codigo === 'TOO_MANY_REQUESTS' || e.codigo === '429') return 'Demasiados intentos seguidos. Espera un minuto.';
  }
  return 'Algo ha fallado. Inténtalo de nuevo.';
}
