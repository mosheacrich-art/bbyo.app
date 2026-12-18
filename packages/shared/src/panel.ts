import { z } from 'zod';
import { t } from '@bbyo/i18n';
import { email, passwordNueva } from './auth';
import { CAPAS, ESTADOS_EVENTO, TIPOS_MIEMBRO, type Capa, type EstadoEvento, type TipoMiembro } from './dominio';
import { claveDe } from './subidas';

/** Lo que mandan y reciben los jefes desde el panel. */

const texto = (max: number) => z.string().trim().min(1, t.validacion.obligatorio).max(max);
const opcional = (max: number) => z.string().trim().max(max).default('');
const id = z.string().uuid();
/** null = de toda España. */
const chapterId = id.nullable();
const fecha = z.string().refine((s) => !Number.isNaN(Date.parse(s)), t.validacion.fecha);
const enlace = z.string().trim().max(500).pipe(z.url({ protocol: /^https?$/, error: t.validacion.url }));

export const conId = z.object({ id });

export const eventoSchema = z
  .object({
    id: id.optional(),
    capa: z.enum(CAPAS),
    chapterId,
    titulo: texto(120),
    descripcion: opcional(4000),
    inicio: fecha,
    fin: fecha.nullable().default(null),
    lugar: opcional(200),
    precioCentimos: z.number().int().min(0).max(1_000_000).default(0),
    plazas: z.number().int().positive().max(100_000).nullable().default(null),
    abierto: z.boolean().default(false),
    estado: z.enum(ESTADOS_EVENTO).default('borrador'),
    /** Clave del cartel recién subido; null lo quita; sin la propiedad, se deja el que haya. */
    flyerClave: claveDe('flyer').nullable().optional(),
  })
  .refine((v) => (v.capa === 'local') === (v.chapterId !== null), { error: t.validacion.capaChapter, path: ['chapterId'] })
  .refine((v) => !v.fin || Date.parse(v.fin) >= Date.parse(v.inicio), { error: t.validacion.finAntes, path: ['fin'] });
export type EventoInput = z.input<typeof eventoSchema>;

export const llegadaSchema = z.object({ inscripcionId: id, llegada: z.boolean() });

export const albumSchema = z.object({ id: id.optional(), chapterId, titulo: texto(120), eventoId: id.nullable().default(null) });
export const fotosNuevasSchema = z.object({
  albumId: id,
  fotos: z.array(z.object({ clave: claveDe('foto'), ancho: z.number().int().positive().nullable().default(null), alto: z.number().int().positive().nullable().default(null) })).min(1).max(50),
});
export const moderarFotoSchema = z.object({ id, estado: z.enum(['publicada', 'rechazada']) });

export const recursoSchema = z
  .object({
    id: id.optional(),
    chapterId,
    categoria: texto(60),
    titulo: texto(140),
    descripcion: opcional(600),
    /** Archivo recién subido, o un enlace: uno de los dos (al editar se puede no mandar ninguno y se deja el que haya). */
    clave: claveDe('recurso').optional(),
    url: enlace.optional(),
    soloBoards: z.boolean().default(false),
  })
  .refine((v) => !(v.clave && v.url), { error: t.validacion.archivoOEnlace, path: ['url'] })
  .refine((v) => v.id || v.clave || v.url, { error: t.validacion.archivoOEnlace, path: ['url'] });

export const enlaceSchema = z.object({ id: id.optional(), titulo: texto(120), url: enlace, nota: opcional(200), orden: z.number().int().default(0) });

export const avisoSchema = z.object({ chapterId, titulo: texto(100), texto: texto(1200), eventoId: id.nullable().default(null) });

export const portadaTextosSchema = z.object({ titulo: texto(80), subtitulo: opcional(160) });
export const portadaFotoSchema = z.object({ clave: claveDe('portada'), pie: opcional(80) });
export const portadaPieSchema = z.object({ id, pie: opcional(80), orden: z.number().int() });

export const chapterSchema = z.object({
  id: id.optional(),
  nombre: texto(60),
  ciudad: texto(60),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,30}$/, t.validacion.slug),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, t.validacion.color),
});

/** Alta de una persona: el jefe le pone una contraseña provisional y se la da en mano. */
export const personaNuevaSchema = z.object({
  nombre: texto(120),
  email,
  password: passwordNueva,
  tipo: z.enum([...TIPOS_MIEMBRO, 'staff']),
  chapterId,
  cargo: opcional(60),
  /** ¿Es miembro? Si no, entra como usuario: ve los eventos y solo se apunta a los abiertos. */
  verificado: z.boolean().default(true),
});
export const personaEditarSchema = z.object({ usuarioId: z.string().min(1), tipo: z.enum(TIPOS_MIEMBRO), chapterId, cargo: opcional(60), verificado: z.boolean() });
/** Respuesta a una solicitud de cuenta: aceptarla como miembro, aceptarla como usuario (no miembro) o rechazarla (se borra). */
export const resolverSolicitudSchema = z.object({ usuarioId: z.string().min(1), decision: z.enum(['miembro', 'usuario', 'rechazar']) });
export const verificarSchema = z.object({ usuarioId: z.string().min(1), verificado: z.boolean() });
export const passwordProvisionalSchema = z.object({ usuarioId: z.string().min(1), password: passwordNueva });
export const bloquearSchema = z.object({ usuarioId: z.string().min(1), bloqueado: z.boolean() });

/* Respuestas */

export type EventoPanel = {
  id: string;
  capa: Capa;
  chapterId: string | null;
  titulo: string;
  descripcion: string;
  inicio: string;
  fin: string | null;
  lugar: string;
  precioCentimos: number;
  plazas: number | null;
  abierto: boolean;
  estado: EstadoEvento;
  flyer: string | null;
  inscritos: number;
};

export type Asistente = { inscripcionId: string; nombre: string; email: string; estado: 'confirmada' | 'cancelada'; llegada: string | null; apuntado: string };

export type PersonaPanel = {
  usuarioId: string;
  nombre: string;
  email: string;
  tipo: TipoMiembro | 'staff';
  chapterId: string | null;
  cargo: string | null;
  bloqueado: boolean;
  /** provisional: todavía no ha cambiado la contraseña que le dieron. */
  acceso: 'provisional' | 'activa';
  esPrueba: boolean;
  /** pendiente: ha pedido la cuenta desde la app y espera respuesta. */
  estado: 'pendiente' | 'aprobado';
  /** Miembro comprobado por su board (los boards y el staff lo son siempre). */
  verificado: boolean;
  /** Lo que escribió al pedir la cuenta. */
  nacimiento: string | null;
  referencia: string;
  alta: string | null;
};

export type AlbumPanel = { id: string; titulo: string; chapterId: string | null; eventoId: string | null; fecha: string; fotos: { id: string; url: string; estado: 'pendiente' | 'publicada' | 'rechazada' }[] };

export type RecursoPanel = {
  id: string;
  chapterId: string | null;
  categoria: string;
  titulo: string;
  descripcion: string;
  tipo: 'archivo' | 'enlace';
  url: string | null;
  tipoMime: string | null;
  tamano: number | null;
  soloBoards: boolean;
};

export type AvisoPanel = { id: string; chapterId: string | null; titulo: string; texto: string; fecha: string; autor: string | null };

export type PortadaPanel = { titulo: string; subtitulo: string; fotos: { id: string; url: string; pie: string; orden: number }[] };

export type ResumenPanel = {
  chapters: { id: string; nombre: string; color: string; miembros: number; proximos: number }[];
  proximos: EventoPanel[];
  fotosPendientes: number;
  borradores: number;
  /** Cuentas pedidas desde la app que esperan respuesta. */
  solicitudes: number;
};
