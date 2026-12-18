import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { avisos, chapters, comoUsuario, enlaces, eventos, inscripciones, miembros, recursos, usuarios, type Db } from '@bbyo/db';
import { eq } from 'drizzle-orm';
import type { Auth } from './auth';
import type { Almacen } from './almacen';

/**
 * Datos de ejemplo para enseñar la propuesta: 5 chapters, cuentas de prueba (correo en example.com), eventos con
 * sus carteles, toolbox, enlaces y avisos. Solo se cargan si la base de datos está vacía (sin chapters).
 * Todo se escribe a nombre de las cuentas de prueba, pasando por los mismos permisos que el panel y la app.
 */

const CARPETA = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'semilla', 'flyers');

const CHAPTERS = [
  ['bcn', 'Barcelona', '#1A03B5'],
  ['madrid', 'Madrid', '#E42158'],
  ['malaga', 'Málaga', '#00B5C7'],
  ['marbella', 'Marbella', '#F8450A'],
  ['melilla', 'Melilla', '#6BBD00'],
] as const;
type Slug = (typeof CHAPTERS)[number][0];

/** [clave, nombre, tipo, chapter, cargo] */
const PERSONAS: [string, string, 'staff' | 'regional' | 'board' | 'miembro' | 'padre' | 'alumni', Slug | null, string?][] = [
  ['staff', 'Noa Staff', 'staff', null],
  ['regional', 'Ari Regional', 'regional', null, 'Regional N’siah'],
  ['board.bcn', 'Lia Benarroch', 'board', 'bcn', 'N’siah'],
  ['jonas', 'Jonás Bendahan', 'board', 'bcn', 'Gizbor'],
  ['dani', 'Dani Levy', 'miembro', 'bcn'],
  ['maya', 'Maya Serfaty', 'miembro', 'bcn'],
  ['tali', 'Tali Cohen', 'miembro', 'bcn'],
  ['adam', 'Adam Farache', 'miembro', 'bcn'],
  ['sara', 'Sara Levy', 'padre', 'bcn'],
  ['board.madrid', 'Rut Azulay', 'board', 'madrid', 'N’siah'],
  ['leo', 'Leo Garzón', 'miembro', 'madrid'],
  ['board.melilla', 'Yael Bitán', 'board', 'melilla', 'N’siah'],
  ['raquel', 'Raquel Melul', 'alumni', 'madrid'],
];

/**
 * Ejemplos de los otros dos estados de una cuenta, para enseñar cómo se aceptan desde el panel:
 * una ya aceptada que no es miembro, y dos que acaban de pedir la cuenta.
 * [clave, nombre, chapter, estado, nacimiento, quién le conoce]
 */
const ACCESOS: [string, string, Slug, 'aprobado' | 'pendiente', string, string][] = [
  ['eli', 'Eli Toledano', 'bcn', 'aprobado', '2010-03-14', 'Vino al kickoff con Maya Serfaty.'],
  ['carla', 'Carla Benhamú', 'bcn', 'pendiente', '2011-06-02', 'Soy prima de Dani Levy, vamos al mismo colegio.'],
  ['marcos', 'Marcos Israel', 'madrid', 'pendiente', '2009-11-23', 'Me habló Leo Garzón del torneo de fútbol.'],
];

/** [capa, chapter, título, días desde hoy, hora, lugar, precio (céntimos), plazas, abierto, estado, descripción, cartel] */
type Ev = ['global' | 'regional' | 'local', Slug | null, string, number, number, string, number, number | null, boolean, 'publicado' | 'borrador', string, string?];
const EVENTOS: Ev[] = [
  ['local', 'bcn', 'Chapter meeting', 4, 16.5, 'Colegio Hatikva', 0, 40, true, 'publicado', '¡Estáis todos invitados! Reunión del chapter para conocer al board y lo que viene este año. Trae a un amigo: los nuevos entran gratis.', 'bcn-chapter-meeting'],
  ['local', 'melilla', 'Paint and relax: girls afternoon', 5, 18, 'Melilla', 0, 20, true, 'publicado', 'Tarde de B’nai B’rith Girls: pintaremos, decoraremos, charlaremos y aprenderemos todas juntas.', 'melilla-paint-and-relax'],
  ['local', 'malaga', 'Pizza y debate', 6, 19, 'Málaga', 0, 30, true, 'publicado', 'Debate sobre liderazgo juvenil con pizza.', 'malaga-pizza-y-debate'],
  ['local', 'madrid', 'Torneo de fútbol sala', 7, 11, 'Polideportivo', 0, 48, true, 'publicado', 'Torneo por equipos del chapter de Madrid.', 'madrid-futbol-sala'],
  ['local', 'bcn', 'Castanyada: cocinamos panellets', 9, 11, 'Sant Cugat', 0, 35, true, 'publicado', 'Cocinamos juntos panellets y castañas. El horario exacto y el lugar se envían en el grupo.', 'bcn-castanyada'],
  ['global', null, 'Sesión informativa: programas de verano', 10, 19, 'Online', 0, 300, true, 'publicado', 'Resumen de los programas de verano para teens, con preguntas y respuestas en directo.', 'global-programas-de-verano'],
  ['local', 'melilla', 'Fiesta Ibicenca', 11, 22, 'Melilla', 1000, 60, true, 'publicado', 'Fiesta ibicenca del chapter. Ven de blanco.', 'melilla-fiesta-ibicenca'],
  ['local', 'madrid', 'Cena de shabat', 12, 20, 'Comunidad', 1500, 70, true, 'publicado', 'Cena de shabat del chapter de Madrid.', 'madrid-cena-de-shabat'],
  ['local', 'melilla', 'J-Serve: cuidamos el planeta', 13, 17, 'Melilla', 0, 30, true, 'publicado', 'Jornada de voluntariado medioambiental: recogida y reciclaje.', 'melilla-j-serve'],
  ['regional', null, 'Encuentro de boards', 14, 19, 'Online', 0, 40, false, 'publicado', 'Reunión de coordinación entre los boards de los chapters.', 'regional-encuentro-de-boards'],
  ['local', 'bcn', 'Only Members', 15, 18.5, 'Barcelona (ubicación por privado)', 0, 30, false, 'publicado', 'Evento solo para miembros. ¡Prepárate para el frío! Obligatorio venir con calcetines, pantalón largo y guantes. Plazas limitadas.', 'bcn-only-members'],
  ['local', 'melilla', 'Casino Night', 19, 21, 'Melilla', 500, 50, true, 'publicado', 'Póker, blackjack, ruleta y premios. Fichas de juego, sin dinero real.', 'melilla-casino-night'],
  ['local', 'bcn', 'Kickoff: Laser Tag', 22, 16.5, 'Sant Cugat (transporte necesario)', 1000, 40, true, 'publicado', 'Arrancamos el trimestre con una partida de laser tag. Plazas limitadas.', 'bcn-kickoff'],
  ['regional', null, 'Convención regional España', 38, 10, 'Madrid', 9500, 120, false, 'publicado', 'Tres días con teens de todos los chapters: programa, shabat juntos y talleres de liderazgo. Incluye alojamiento y comidas.', 'regional-convencion'],
  ['local', 'bcn', 'Retiro de board', 45, 10, 'Por definir', 0, 12, false, 'borrador', 'Planificación del segundo trimestre.', 'bcn-retiro-de-board'],
];

const RECURSOS: [string, string, boolean][] = [
  ['Programación', 'Ideas de actividades por edad', false],
  ['Programación', 'Guía para eventos abiertos a nuevos', false],
  ['Gestión del board', 'Manual del board', true],
  ['Seguridad', 'Protocolo de seguridad y salidas', true],
];

const diaA = (dias: number, hora: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + dias);
  d.setHours(Math.floor(hora), Math.round((hora % 1) * 60));
  return d;
};

export const correoDemo = (clave: string) => `${clave}@example.com`;

/** Añade las cuentas de ejemplo de `ACCESOS` que falten. Solo donde ya están los datos de ejemplo (existe su staff de prueba). */
async function sembrarAccesos({ auth, db, password }: { auth: Auth; db: Db; password: string }) {
  const c = await auth.$context;
  const staff = await c.internalAdapter.findUserByEmail(correoDemo('staff'));
  if (!staff) return;
  for (const [clave, nombre, slug, estado, nacimiento, referencia] of ACCESOS) {
    if (await c.internalAdapter.findUserByEmail(correoDemo(clave))) continue;
    const id = (await auth.api.createUser({ body: { email: correoDemo(clave), name: nombre, password, role: 'miembro' as 'admin' } })).user.id;
    if (estado === 'aprobado') await c.internalAdapter.updateUser(id, { accesoDesde: new Date() });
    await comoUsuario(db, staff.user.id, async (tx) => {
      const [chapter] = await tx.select({ id: chapters.id }).from(chapters).where(eq(chapters.slug, slug));
      if (chapter) await tx.insert(miembros).values({ usuarioId: id, chapterId: chapter.id, tipo: 'miembro', estado, verificado: false, nacimiento, referencia });
    });
  }
}

export async function sembrar(opciones: { auth: Auth; db: Db; almacen: Almacen | null; password: string }) {
  const nuevo = await sembrarBase(opciones);
  await sembrarAccesos(opciones);
  return nuevo;
}

async function sembrarBase({ auth, db, almacen, password }: { auth: Auth; db: Db; almacen: Almacen | null; password: string }) {
  const hay = await db.transaction((tx) => tx.select({ id: chapters.id }).from(chapters).limit(1));
  if (hay.length > 0) return false;

  const c = await auth.$context;
  const ids: Record<string, string> = {};
  for (const [clave, nombre, tipo] of PERSONAS) {
    // Si la cuenta ya existe (p. ej. el primer staff se creó con el código de configuración), se usa esa.
    const existente = await c.internalAdapter.findUserByEmail(correoDemo(clave));
    const id = existente?.user.id ?? (await auth.api.createUser({ body: { email: correoDemo(clave), name: nombre, password, role: tipo === 'staff' ? 'admin' : ('miembro' as 'admin') } })).user.id;
    await c.internalAdapter.updateUser(id, { accesoDesde: new Date() });
    ids[clave] = id;
  }
  const staff = ids.staff!;
  if (!(await db.transaction((tx) => tx.select({ rol: usuarios.role }).from(usuarios).where(eq(usuarios.id, staff))))[0]) throw new Error('Semilla: no se pudo crear el staff de prueba');

  // Los carteles van al almacén antes de abrir la transacción.
  const carteles = new Map<string, string>();
  if (almacen) {
    for (const nombre of new Set(EVENTOS.flatMap((e) => (e[11] ? [e[11]] : [])))) {
      const clave = `flyer/${crypto.randomUUID()}.jpg`;
      await almacen.guardar(clave, await readFile(path.join(CARPETA, `${nombre}.jpg`)), 'image/jpeg');
      carteles.set(nombre, clave);
    }
  }

  const creados = await comoUsuario(db, staff, async (tx) => {
    const filas = await tx
      .insert(chapters)
      .values(CHAPTERS.map(([slug, nombre, color], i) => ({ slug, nombre, ciudad: nombre, color, orden: i })))
      .returning({ id: chapters.id, slug: chapters.slug });
    const chapter = (slug: Slug | null) => (slug ? filas.find((f) => f.slug === slug)!.id : null);

    await tx.insert(miembros).values(
      PERSONAS.filter((p) => p[2] !== 'staff').map(([clave, , tipo, slug, cargo]) => ({ usuarioId: ids[clave]!, chapterId: chapter(slug), tipo: tipo as 'miembro', cargo: cargo ?? null, verificado: true })),
    );

    const creados = await tx
      .insert(eventos)
      .values(
        EVENTOS.map(([capa, slug, titulo, dias, hora, lugar, precioCentimos, plazas, abierto, estado, descripcion, cartel]) => ({
          capa,
          chapterId: chapter(slug),
          titulo,
          descripcion,
          inicio: diaA(dias, hora),
          fin: diaA(dias, hora + 2),
          lugar,
          precioCentimos,
          plazas,
          abierto,
          estado,
          flyerClave: cartel ? (carteles.get(cartel) ?? null) : null,
          creadoPor: staff,
        })),
      )
      .returning({ id: eventos.id, titulo: eventos.titulo });
    const evento = (titulo: string) => creados.find((e) => e.titulo === titulo)!.id;

    await tx.insert(recursos).values(RECURSOS.map(([categoria, titulo, soloBoards], i) => ({ categoria, titulo, url: 'https://bbyo.org/', soloBoards, orden: i, creadoPor: staff })));
    await tx.insert(enlaces).values([
      { titulo: 'Sitio web de BBYO', url: 'https://bbyo.org/', nota: 'bbyo.org', orden: 1 },
      { titulo: 'BBYO en España', url: 'https://bbyo.org/bbyo-near-you/spain/', nota: 'bbyo.org/bbyo-near-you/spain', orden: 2 },
    ]);
    await tx.insert(avisos).values([
      { chapterId: null, titulo: 'Convención regional: inscripciones abiertas', texto: 'Ya puedes apuntarte a la Convención regional de España. Las plazas son limitadas.', eventoId: evento('Convención regional España'), creadoPor: staff },
      { chapterId: chapter('bcn'), titulo: 'Chapter meeting este jueves', texto: 'Nos vemos en el Colegio Hatikva. Trae a un amigo: los nuevos entran gratis.', eventoId: evento('Chapter meeting'), creadoPor: ids['board.bcn']! },
    ]);
    return creados;
  });

  // Nadie apunta a otra persona a un evento (ni el staff): cada cuenta de prueba se apunta a su nombre.
  const APUNTADOS: [string, string[]][] = [
    ['Chapter meeting', ['maya', 'tali', 'board.bcn', 'jonas']],
    ['Castanyada: cocinamos panellets', ['maya', 'adam']],
    ['Only Members', ['tali', 'adam', 'jonas']],
    ['Convención regional España', ['jonas', 'board.bcn', 'board.madrid', 'leo']],
    ['Kickoff: Laser Tag', ['maya']],
  ];
  for (const [titulo, quienes] of APUNTADOS) {
    const eventoId = creados.find((e) => e.titulo === titulo)!.id;
    for (const q of quienes) await comoUsuario(db, ids[q]!, (tx) => tx.insert(inscripciones).values({ eventoId, usuarioId: ids[q]! }));
  }
  return true;
}
