import { bigserial, boolean, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { usuarios } from './auth';

/**
 * Datos de BBYO España. Todas estas tablas tienen RLS (migración 0001_rls.sql):
 * la API solo fija quién es el usuario; qué puede ver o cambiar lo decide la base de datos.
 */

const creadoEn = timestamp('creado_en', { withTimezone: true }).notNull().defaultNow();
const actualizadoEn = timestamp('actualizado_en', { withTimezone: true }).notNull().defaultNow();

/** Qué es cada persona dentro de BBYO. El staff no va aquí: es `usuarios.rol = 'admin'`. */
export const tipoMiembro = pgEnum('tipo_miembro', ['miembro', 'board', 'regional', 'padre', 'alumni']);
/** Capa del calendario: internacional, España o un chapter. */
export const capaEvento = pgEnum('capa_evento', ['global', 'regional', 'local']);
export const estadoEvento = pgEnum('estado_evento', ['borrador', 'publicado', 'cancelado']);
export const estadoInscripcion = pgEnum('estado_inscripcion', ['confirmada', 'cancelada']);
export const estadoFoto = pgEnum('estado_foto', ['pendiente', 'publicada', 'rechazada']);

export const chapters = pgTable('chapters', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: text('slug').notNull().unique(),
  nombre: text('nombre').notNull(),
  ciudad: text('ciudad').notNull(),
  /** Color del chapter en la app (hex). */
  color: text('color').notNull().default('#1A03B5'),
  orden: integer('orden').notNull().default(0),
  creadoEn,
});

/** Una fila por persona con acceso: su chapter y qué es en él. `regional` = board de España (chapter opcional). */
export const miembros = pgTable(
  'miembros',
  {
    usuarioId: text('usuario_id')
      .primaryKey()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    chapterId: uuid('chapter_id').references(() => chapters.id, { onDelete: 'set null' }),
    tipo: tipoMiembro('tipo').notNull().default('miembro'),
    /** Cargo en el board (N'siah, Godol, Mazkir…), si lo tiene. */
    cargo: text('cargo'),
    /** pendiente: ha pedido la cuenta y su board todavía no la ha aceptado (no ve nada). */
    estado: text('estado', { enum: ['pendiente', 'aprobado'] }).notNull().default('aprobado'),
    /** Su board ha comprobado que es miembro: puede apuntarse a todo y ve fotos, avisos y toolbox. */
    verificado: boolean('verificado').notNull().default(false),
    nacimiento: date('nacimiento'),
    /** «¿Quién te conoce en BBYO?», escrito al pedir la cuenta. */
    referencia: text('referencia').notNull().default(''),
    creadoEn,
  },
  (t) => [index('miembros_chapter_idx').on(t.chapterId), index('miembros_estado_idx').on(t.estado)],
);

export const eventos = pgTable(
  'eventos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    capa: capaEvento('capa').notNull(),
    /** Obligatorio si la capa es `local`. */
    chapterId: uuid('chapter_id').references(() => chapters.id, { onDelete: 'cascade' }),
    titulo: text('titulo').notNull(),
    descripcion: text('descripcion').notNull().default(''),
    inicio: timestamp('inicio', { withTimezone: true }).notNull(),
    fin: timestamp('fin', { withTimezone: true }),
    lugar: text('lugar').notNull().default(''),
    precioCentimos: integer('precio_centimos').notNull().default(0),
    /** null = sin límite. */
    plazas: integer('plazas'),
    /** Abierto a quien todavía no es miembro: puede apuntarse cualquiera con cuenta aceptada. Si no, solo los miembros. */
    abierto: boolean('abierto').notNull().default(false),
    /** Archivo del cartel en el almacén (null = sin cartel). */
    flyerClave: text('flyer_clave'),
    estado: estadoEvento('estado').notNull().default('borrador'),
    creadoPor: text('creado_por').references(() => usuarios.id, { onDelete: 'set null' }),
    creadoEn,
    actualizadoEn,
  },
  (t) => [index('eventos_inicio_idx').on(t.inicio), index('eventos_chapter_idx').on(t.chapterId)],
);

export const inscripciones = pgTable(
  'inscripciones',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    eventoId: uuid('evento_id')
      .notNull()
      .references(() => eventos.id, { onDelete: 'cascade' }),
    usuarioId: text('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    estado: estadoInscripcion('estado').notNull().default('confirmada'),
    /** Cuándo pasó por la puerta (lo marca el board). */
    llegadaEn: timestamp('llegada_en', { withTimezone: true }),
    creadoEn,
  },
  (t) => [uniqueIndex('inscripciones_unica').on(t.eventoId, t.usuarioId), index('inscripciones_usuario_idx').on(t.usuarioId)],
);

export const albumes = pgTable(
  'albumes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** null = álbum de BBYO España. */
    chapterId: uuid('chapter_id').references(() => chapters.id, { onDelete: 'cascade' }),
    eventoId: uuid('evento_id').references(() => eventos.id, { onDelete: 'set null' }),
    titulo: text('titulo').notNull(),
    creadoPor: text('creado_por').references(() => usuarios.id, { onDelete: 'set null' }),
    creadoEn,
  },
  (t) => [index('albumes_chapter_idx').on(t.chapterId)],
);

export const fotos = pgTable(
  'fotos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    albumId: uuid('album_id')
      .notNull()
      .references(() => albumes.id, { onDelete: 'cascade' }),
    clave: text('clave').notNull(),
    ancho: integer('ancho'),
    alto: integer('alto'),
    estado: estadoFoto('estado').notNull().default('publicada'),
    subidaPor: text('subida_por').references(() => usuarios.id, { onDelete: 'set null' }),
    creadoEn,
  },
  (t) => [index('fotos_album_idx').on(t.albumId)],
);

/** Toolbox: documentos, plantillas, vídeos o enlaces que suben los jefes. */
export const recursos = pgTable(
  'recursos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** null = para toda España. */
    chapterId: uuid('chapter_id').references(() => chapters.id, { onDelete: 'cascade' }),
    categoria: text('categoria').notNull(),
    titulo: text('titulo').notNull(),
    descripcion: text('descripcion').notNull().default(''),
    /** Archivo en el almacén, o un enlace de fuera: uno de los dos. */
    clave: text('clave'),
    url: text('url'),
    tipoMime: text('tipo_mime'),
    tamano: integer('tamano'),
    /** Solo lo ven los boards y el staff. */
    soloBoards: boolean('solo_boards').notNull().default(false),
    orden: integer('orden').notNull().default(0),
    creadoPor: text('creado_por').references(() => usuarios.id, { onDelete: 'set null' }),
    creadoEn,
  },
  (t) => [index('recursos_chapter_idx').on(t.chapterId)],
);

export const enlaces = pgTable('enlaces', {
  id: uuid('id').primaryKey().defaultRandom(),
  titulo: text('titulo').notNull(),
  url: text('url').notNull(),
  nota: text('nota').notNull().default(''),
  orden: integer('orden').notNull().default(0),
  creadoEn,
});

/** Avisos que los jefes mandan a un chapter o a toda España. */
export const avisos = pgTable(
  'avisos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** null = a toda España. */
    chapterId: uuid('chapter_id').references(() => chapters.id, { onDelete: 'cascade' }),
    titulo: text('titulo').notNull(),
    texto: text('texto').notNull(),
    /** Evento al que lleva el aviso al tocarlo, si lo hay. */
    eventoId: uuid('evento_id').references(() => eventos.id, { onDelete: 'set null' }),
    creadoPor: text('creado_por').references(() => usuarios.id, { onDelete: 'set null' }),
    creadoEn,
  },
  (t) => [index('avisos_chapter_idx').on(t.chapterId)],
);

export const avisosLeidos = pgTable(
  'avisos_leidos',
  {
    avisoId: uuid('aviso_id')
      .notNull()
      .references(() => avisos.id, { onDelete: 'cascade' }),
    usuarioId: text('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    leidoEn: timestamp('leido_en', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.avisoId, t.usuarioId] })],
);

/** Fotos de portada (ya no se enseñan: la app no tiene parte pública). */
export const portadaFotos = pgTable('portada_fotos', {
  id: uuid('id').primaryKey().defaultRandom(),
  clave: text('clave').notNull(),
  pie: text('pie').notNull().default(''),
  orden: integer('orden').notNull().default(0),
  creadoEn,
});

/** Textos sueltos que el staff cambia desde el panel (lema de la portada, etc.). */
export const ajustes = pgTable('ajustes', {
  clave: text('clave').primaryKey(),
  valor: text('valor').notNull(),
  actualizadoEn,
});

export const auditoria = pgTable(
  'auditoria',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    usuarioId: text('usuario_id'),
    accion: text('accion').notNull(),
    objetoTipo: text('objeto_tipo').notNull(),
    objetoId: text('objeto_id'),
    detalle: jsonb('detalle'),
    ip: text('ip'),
    creadoEn,
  },
  (t) => [index('auditoria_objeto_idx').on(t.objetoTipo, t.objetoId), index('auditoria_usuario_idx').on(t.usuarioId)],
);
