/**
 * Lo que la API devuelve a la app. La API lo cumple con `satisfies`; la app lo usa para pintar.
 * Las fechas viajan como texto ISO.
 */

export const TIPOS_MIEMBRO = ['miembro', 'board', 'regional', 'padre', 'alumni'] as const;
export type TipoMiembro = (typeof TIPOS_MIEMBRO)[number];
export const CAPAS = ['global', 'regional', 'local'] as const;
export type Capa = (typeof CAPAS)[number];
export const ESTADOS_EVENTO = ['borrador', 'publicado', 'cancelado'] as const;
export type EstadoEvento = (typeof ESTADOS_EVENTO)[number];

export type Chapter = { id: string; slug: string; nombre: string; ciudad: string; color: string };

export type Evento = {
  id: string;
  capa: Capa;
  chapter: Chapter | null;
  titulo: string;
  descripcion: string;
  inicio: string;
  fin: string | null;
  lugar: string;
  precioCentimos: number;
  /** null = sin límite. */
  plazas: number | null;
  inscritos: number;
  abierto: boolean;
  estado: EstadoEvento;
  /** URL firmada del cartel (caduca), o null si no tiene. */
  flyer: string | null;
  /** ¿Está apuntada la persona que pregunta? (false sin sesión) */
  apuntado: boolean;
};

export type Aviso = { id: string; titulo: string; texto: string; fecha: string; chapter: string | null; eventoId: string | null; leido: boolean };

export type Foto = { id: string; url: string; ancho: number | null; alto: number | null };
export type Album = { id: string; titulo: string; chapter: string | null; fecha: string; total: number; portada: string | null };

export type Recurso = {
  id: string;
  categoria: string;
  titulo: string;
  descripcion: string;
  /** archivo: se pide su URL firmada con `toolbox.ver`; enlace: se abre tal cual. */
  tipo: 'archivo' | 'enlace';
  url: string | null;
  tipoMime: string | null;
  soloBoards: boolean;
  chapter: string | null;
};

export type Enlace = { id: string; titulo: string; url: string; nota: string };

/** Parte pública de la app (sin sesión). */
export type Portada = {
  titulo: string;
  subtitulo: string;
  fotos: { url: string; pie: string }[];
  chapters: Chapter[];
  /** Próximos eventos abiertos a quien todavía no es miembro. */
  eventos: Evento[];
  enlaces: Enlace[];
};

export type Yo = {
  id: string;
  nombre: string;
  email: string;
  /** miembro | admin (staff) */
  rol: string;
  cambiarPassword: boolean;
  esPrueba: boolean;
  tipo: TipoMiembro | 'staff' | null;
  cargo: string | null;
  chapter: Chapter | null;
  /** Staff, board de España o board de un chapter: puede entrar al panel. */
  esJefe: boolean;
};

/** Todo lo que necesita la pantalla de inicio, en una sola llamada. */
export type Inicio = {
  yo: Yo;
  board: { nombre: string; cargo: string | null }[];
  miembrosChapter: number | null;
  proximos: Evento[];
  avisos: Aviso[];
  albumes: Album[];
};

export const AJUSTES_PORTADA = { titulo: 'portada.titulo', subtitulo: 'portada.subtitulo' } as const;
export const PORTADA_POR_DEFECTO = { titulo: 'Más que un grupo.\nTu gente.', subtitulo: 'El movimiento juvenil judío, ahora en España.' } as const;
