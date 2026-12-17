import { z } from 'zod';

/**
 * Qué se puede subir y con qué límites. Lo comprueban el panel (antes de subir) y la API (al reservar y al confirmar).
 * Todo va al mismo almacén privado; nada es público: se ve siempre con una URL firmada que caduca.
 */
const IMAGENES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const MB = 1024 * 1024;

export const USOS_SUBIDA = {
  /** Cartel de un evento. */
  flyer: { tipos: IMAGENES, max: 10 * MB },
  /** Foto de un álbum. */
  foto: { tipos: IMAGENES, max: 15 * MB },
  /** Foto de la portada de la app. */
  portada: { tipos: IMAGENES, max: 15 * MB },
  /** Toolbox: documentos, presentaciones, hojas de cálculo, imágenes, audio y vídeo. */
  recurso: {
    tipos: [
      ...IMAGENES,
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
      'text/csv',
      'application/zip',
      'audio/mpeg',
      'audio/mp4',
      'video/mp4',
      'video/quicktime',
    ],
    max: 200 * MB,
  },
} as const satisfies Record<string, { tipos: readonly string[]; max: number }>;

export type UsoSubida = keyof typeof USOS_SUBIDA;
export const USOS = Object.keys(USOS_SUBIDA) as [UsoSubida, ...UsoSubida[]];

export const EXTENSIONES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'text/plain': 'txt',
  'text/csv': 'csv',
  'application/zip': 'zip',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
};

export const tipoPermitido = (uso: UsoSubida, tipoMime: string) => (USOS_SUBIDA[uso].tipos as readonly string[]).includes(tipoMime);

export const prepararSubidaSchema = z
  .object({
    uso: z.enum(USOS),
    tipoMime: z.string().min(1).max(120),
    tamano: z.number().int().positive(),
  })
  .refine((v) => tipoPermitido(v.uso, v.tipoMime), { error: 'TIPO_NO_PERMITIDO', path: ['tipoMime'] })
  .refine((v) => v.tamano <= USOS_SUBIDA[v.uso].max, { error: 'DEMASIADO_GRANDE', path: ['tamano'] });
export type PrepararSubida = z.infer<typeof prepararSubidaSchema>;

export type SubidaPreparada = { clave: string; url: string; cabeceras: Record<string, string> };

/** La clave de un archivo dice para qué se subió: `flyer/<uuid>.jpg`. Así no se cuela un PDF como cartel. */
export const claveDe = (uso: UsoSubida) =>
  z.string().regex(new RegExp(`^${uso}/[0-9a-f-]{36}\\.[a-z0-9]{2,5}$`), 'CLAVE_INVALIDA');
