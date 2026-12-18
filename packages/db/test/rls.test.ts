/**
 * Pruebas de permisos (RLS) contra un PostgreSQL real.
 * Sin TEST_DATABASE_URL, vitest arranca uno de usar y tirar (herramientas/pg-pruebas.ts).
 * Crea una base de datos efímera, aplica las migraciones y comprueba quién ve y quién cambia qué.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import pg from 'pg';
import { eq, sql } from 'drizzle-orm';
import { migrar } from '../src/migrar';
import {
  ROL_API,
  ajustes,
  albumes,
  auditoria,
  avisos,
  chapters,
  comoSistema,
  comoUsuario,
  crearDb,
  enlaces,
  eventos,
  fotos,
  inscripciones,
  miembros,
  portadaFotos,
  recursos,
  urlConRol,
  type Db,
  type Tx,
} from '../src/index';

const NOMBRE_BD = `bbyo_test_${process.pid}`;
const PASSWORDS = { api: 'test-api-password-123456', auth: 'test-auth-password-123456' };

let dueno: pg.Pool;
let api: { pool: pg.Pool; db: Db };

const u = {
  staff: 'u-staff',
  regional: 'u-regional',
  boardBcn: 'u-board-bcn',
  boardMad: 'u-board-mad',
  miembroBcn: 'u-miembro-bcn',
  miembroBcn2: 'u-miembro-bcn-2',
  miembroMad: 'u-miembro-mad',
  bloqueado: 'u-bloqueado',
  /** Cuenta aceptada por su board, pero que no es miembro. */
  invitado: 'u-invitado',
  /** Ha pedido la cuenta y nadie la ha aceptado todavía. */
  pendiente: 'u-pendiente',
};
const bcn = '00000000-0000-4000-8000-000000000001';
const mad = '00000000-0000-4000-8000-000000000002';
const ev = {
  bcnPublicado: '00000000-0000-4000-8000-000000000011',
  bcnBorrador: '00000000-0000-4000-8000-000000000012',
  bcnAbierto: '00000000-0000-4000-8000-000000000013',
  madPublicado: '00000000-0000-4000-8000-000000000014',
  espana: '00000000-0000-4000-8000-000000000015',
  lleno: '00000000-0000-4000-8000-000000000016',
  pasado: '00000000-0000-4000-8000-000000000017',
};
const albumBcn = '00000000-0000-4000-8000-000000000021';

const como = <T>(usuario: string, fn: (tx: Tx) => Promise<T>) => comoUsuario(api.db, usuario, fn);
/** Sin usuario: la app ya no tiene parte pública. */
const publico = <T>(fn: (tx: Tx) => Promise<T>) => api.db.transaction(fn);
const falla = (p: Promise<unknown>) => expect(p).rejects.toThrow();
const en = (dias: number) => new Date(Date.now() + dias * 86_400_000);

beforeAll(async () => {
  const base = process.env.TEST_DATABASE_URL!;
  const raiz = new pg.Pool({ connectionString: base, max: 1 });
  await raiz.query(`CREATE DATABASE ${NOMBRE_BD}`);
  await raiz.end();
  const url = new URL(base);
  url.pathname = `/${NOMBRE_BD}`;
  await migrar(url.toString(), PASSWORDS);

  dueno = new pg.Pool({ connectionString: url.toString(), max: 2 });
  api = crearDb(urlConRol(url.toString(), ROL_API, PASSWORDS.api), 4);

  // Datos de partida, con el dueño (sin RLS)
  const usuario = (id: string, rol = 'miembro', bloqueado = false) =>
    dueno.query('insert into usuarios (id, nombre, email, rol, bloqueado) values ($1, $1, $2, $3, $4)', [id, `${id}@example.com`, rol, bloqueado]);
  await usuario(u.staff, 'admin');
  for (const id of [u.regional, u.boardBcn, u.boardMad, u.miembroBcn, u.miembroBcn2, u.miembroMad, u.invitado, u.pendiente]) await usuario(id);
  await usuario(u.bloqueado, 'admin', true);
  await dueno.query(`insert into chapters (id, slug, nombre, ciudad) values ($1, 'bcn', 'Barcelona', 'Barcelona'), ($2, 'madrid', 'Madrid', 'Madrid')`, [bcn, mad]);
  const miembro = (id: string, chapter: string | null, tipo: string, estado = 'aprobado', verificado = true) =>
    dueno.query('insert into miembros (usuario_id, chapter_id, tipo, estado, verificado) values ($1, $2, $3, $4, $5)', [id, chapter, tipo, estado, verificado]);
  await miembro(u.regional, null, 'regional');
  await miembro(u.boardBcn, bcn, 'board');
  await miembro(u.boardMad, mad, 'board');
  await miembro(u.miembroBcn, bcn, 'miembro');
  await miembro(u.miembroBcn2, bcn, 'miembro');
  await miembro(u.miembroMad, mad, 'miembro');
  await miembro(u.invitado, bcn, 'miembro', 'aprobado', false);
  await miembro(u.pendiente, bcn, 'miembro', 'pendiente', false);
  const evento = (id: string, capa: string, chapter: string | null, estado: string, extra: { abierto?: boolean; plazas?: number; inicio?: Date } = {}) =>
    dueno.query('insert into eventos (id, capa, chapter_id, titulo, inicio, estado, abierto, plazas) values ($1, $2, $3, $8, $4, $5, $6, $7)', [
      id,
      capa,
      chapter,
      extra.inicio ?? en(7),
      estado,
      extra.abierto ?? false,
      extra.plazas ?? null,
      `Evento ${id.slice(-2)}`,
    ]);
  await evento(ev.bcnPublicado, 'local', bcn, 'publicado');
  await evento(ev.bcnBorrador, 'local', bcn, 'borrador');
  await evento(ev.bcnAbierto, 'local', bcn, 'publicado', { abierto: true });
  await evento(ev.madPublicado, 'local', mad, 'publicado');
  await evento(ev.espana, 'regional', null, 'publicado');
  await evento(ev.lleno, 'local', bcn, 'publicado', { plazas: 1 });
  await evento(ev.pasado, 'local', bcn, 'publicado', { inicio: en(-2) });
  await dueno.query(`insert into inscripciones (evento_id, usuario_id) values ($1, $2)`, [ev.lleno, u.miembroBcn2]);
  await dueno.query(`insert into albumes (id, chapter_id, titulo) values ($1, $2, 'Kickoff')`, [albumBcn, bcn]);
  await dueno.query(`insert into fotos (album_id, clave, estado) values ($1, 'a.jpg', 'publicada'), ($1, 'b.jpg', 'pendiente')`, [albumBcn]);
  await dueno.query(
    `insert into recursos (chapter_id, categoria, titulo, url, solo_boards) values
      (null, 'Programación', 'Para todos', 'https://example.com/a', false),
      (null, 'Board', 'Manual del board', 'https://example.com/b', true),
      ($1, 'Programación', 'Solo Barcelona', 'https://example.com/c', false)`,
    [bcn],
  );
  await dueno.query(`insert into avisos (chapter_id, titulo, texto) values (null, 'España', 'x'), ($1, 'Barcelona', 'x'), ($2, 'Madrid', 'x')`, [bcn, mad]);
  await dueno.query(`insert into enlaces (titulo, url) values ('BBYO', 'https://bbyo.org')`);
  await dueno.query(`insert into portada_fotos (clave) values ('portada/1.jpg')`);
  await dueno.query(`insert into ajustes (clave, valor) values ('portada.titulo', 'Hola')`);
}, 120_000);

afterAll(async () => {
  await api?.pool.end();
  await dueno?.end();
});

describe('usuario de la API', () => {
  it('no es superusuario ni salta RLS, y no lee contraseñas ni sesiones', async () => {
    const r = await api.pool.query('select rolsuper, rolbypassrls from pg_roles where rolname = current_user');
    expect(r.rows[0]).toEqual({ rolsuper: false, rolbypassrls: false });
    await falla(api.pool.query('select password from cuentas'));
    await falla(api.pool.query('select token from sesiones'));
    await falla(api.pool.query('select email_verificado from usuarios'));
  });
});

describe('sin sesión', () => {
  it('solo ve el nombre de los chapters (hace falta para pedir la cuenta): ni eventos, ni portada, ni enlaces', async () => {
    await publico(async (tx) => {
      expect(await tx.select().from(chapters)).toHaveLength(2);
      expect(await tx.select().from(eventos)).toHaveLength(0);
      expect(await tx.select().from(portadaFotos)).toHaveLength(0);
      expect(await tx.select().from(ajustes)).toHaveLength(0);
      expect(await tx.select().from(enlaces)).toHaveLength(0);
    });
  });

  it('no ve miembros, inscripciones, fotos, recursos ni avisos', async () => {
    await publico(async (tx) => {
      expect(await tx.select().from(miembros)).toHaveLength(0);
      expect(await tx.select().from(inscripciones)).toHaveLength(0);
      expect(await tx.select().from(albumes)).toHaveLength(0);
      expect(await tx.select().from(fotos)).toHaveLength(0);
      expect(await tx.select().from(recursos)).toHaveLength(0);
      expect(await tx.select().from(avisos)).toHaveLength(0);
    });
  });

  it('no puede escribir nada', async () => {
    await falla(publico((tx) => tx.insert(eventos).values({ capa: 'regional', titulo: 'x', inicio: en(3) })));
    await falla(publico((tx) => tx.insert(portadaFotos).values({ clave: 'x.jpg' })));
    await falla(publico((tx) => tx.insert(inscripciones).values({ eventoId: ev.bcnAbierto, usuarioId: u.miembroBcn })));
    await falla(publico((tx) => tx.insert(miembros).values({ usuarioId: u.bloqueado, chapterId: bcn, tipo: 'miembro', estado: 'pendiente' })));
  });

  it('una cuenta bloqueada ve lo mismo que alguien sin sesión, aunque fuera staff', async () => {
    await como(u.bloqueado, async (tx) => {
      expect(await tx.select().from(eventos)).toHaveLength(0);
      expect(await tx.select().from(miembros)).toHaveLength(0);
    });
    await falla(como(u.bloqueado, (tx) => tx.insert(chapters).values({ slug: 'x', nombre: 'x', ciudad: 'x' })));
  });
});

describe('cuenta pendiente (pedida, sin aceptar)', () => {
  it('solo ve su propia ficha: ni eventos, ni fotos, ni avisos, ni toolbox, ni enlaces', async () => {
    await como(u.pendiente, async (tx) => {
      expect((await tx.select({ id: miembros.usuarioId }).from(miembros)).map((m) => m.id)).toEqual([u.pendiente]);
      expect(await tx.select().from(eventos)).toHaveLength(0);
      expect(await tx.select().from(albumes)).toHaveLength(0);
      expect(await tx.select().from(fotos)).toHaveLength(0);
      expect(await tx.select().from(avisos)).toHaveLength(0);
      expect(await tx.select().from(recursos)).toHaveLength(0);
      expect(await tx.select().from(enlaces)).toHaveLength(0);
    });
  });

  it('no se apunta a nada, ni siquiera a un evento abierto, y no se acepta a sí misma', async () => {
    await falla(como(u.pendiente, (tx) => tx.insert(inscripciones).values({ eventoId: ev.bcnAbierto, usuarioId: u.pendiente })));
    const r = await como(u.pendiente, (tx) => tx.update(miembros).set({ estado: 'aprobado', verificado: true }).where(eq(miembros.usuarioId, u.pendiente)).returning());
    expect(r).toHaveLength(0);
  });

  it('la solicitud solo puede nacer pendiente y sin verificar', async () => {
    await dueno.query(`insert into usuarios (id, nombre, email) values ('u-nuevo', 'Nuevo', 'u-nuevo@example.com')`);
    await falla(comoSistema(api.db, (tx) => tx.insert(miembros).values({ usuarioId: 'u-nuevo', chapterId: bcn, tipo: 'miembro', estado: 'aprobado' })));
    await falla(comoSistema(api.db, (tx) => tx.insert(miembros).values({ usuarioId: 'u-nuevo', chapterId: bcn, tipo: 'miembro', estado: 'pendiente', verificado: true })));
    await falla(comoSistema(api.db, (tx) => tx.insert(miembros).values({ usuarioId: 'u-nuevo', chapterId: bcn, tipo: 'board', estado: 'pendiente' })));
    await comoSistema(api.db, (tx) => tx.insert(miembros).values({ usuarioId: 'u-nuevo', chapterId: bcn, tipo: 'miembro', estado: 'pendiente' }));
    await dueno.query(`delete from usuarios where id = 'u-nuevo'`);
  });

  it('la acepta el board de su chapter (como miembro o no), no el de otro', async () => {
    const ajeno = await como(u.boardMad, (tx) => tx.update(miembros).set({ estado: 'aprobado' }).where(eq(miembros.usuarioId, u.pendiente)).returning());
    expect(ajeno).toHaveLength(0);
    const suyo = await como(u.boardBcn, (tx) => tx.update(miembros).set({ estado: 'aprobado', verificado: true }).where(eq(miembros.usuarioId, u.pendiente)).returning());
    expect(suyo).toHaveLength(1);
    expect((await como(u.pendiente, (tx) => tx.select().from(albumes))).length).toBe(1);
    await dueno.query(`update miembros set estado = 'pendiente', verificado = false where usuario_id = $1`, [u.pendiente]);
  });
});

describe('usuario aceptado que no es miembro', () => {
  it('ve los eventos publicados, también los que son solo para miembros', async () => {
    const vistos = await como(u.invitado, (tx) => tx.select({ id: eventos.id }).from(eventos));
    expect(vistos.map((e) => e.id)).toContain(ev.bcnPublicado);
    expect(vistos.map((e) => e.id)).toContain(ev.bcnAbierto);
    expect(vistos.map((e) => e.id)).not.toContain(ev.bcnBorrador);
  });

  it('se apunta a un evento abierto, pero no a uno solo para miembros', async () => {
    await como(u.invitado, (tx) => tx.insert(inscripciones).values({ eventoId: ev.bcnAbierto, usuarioId: u.invitado }));
    await falla(como(u.invitado, (tx) => tx.insert(inscripciones).values({ eventoId: ev.bcnPublicado, usuarioId: u.invitado })));
  });

  it('una inscripción cancelada a un evento de miembros no se recupera si ya no lo es', async () => {
    await dueno.query(`insert into inscripciones (evento_id, usuario_id, estado) values ($1, $2, 'cancelada')`, [ev.madPublicado, u.invitado]);
    await falla(como(u.invitado, (tx) => tx.update(inscripciones).set({ estado: 'confirmada' }).where(eq(inscripciones.usuarioId, u.invitado))));
    await dueno.query(`delete from inscripciones where usuario_id = $1`, [u.invitado]);
  });

  it('no ve fotos, avisos ni toolbox', async () => {
    await como(u.invitado, async (tx) => {
      expect(await tx.select().from(albumes)).toHaveLength(0);
      expect(await tx.select().from(fotos)).toHaveLength(0);
      expect(await tx.select().from(avisos)).toHaveLength(0);
      expect(await tx.select().from(recursos)).toHaveLength(0);
    });
  });

  it('en cuanto su board lo verifica como miembro, se apunta a todo; él solo no puede verificarse', async () => {
    const solo = await como(u.invitado, (tx) => tx.update(miembros).set({ verificado: true }).where(eq(miembros.usuarioId, u.invitado)).returning());
    expect(solo).toHaveLength(0);
    await como(u.boardBcn, (tx) => tx.update(miembros).set({ verificado: true }).where(eq(miembros.usuarioId, u.invitado)));
    await como(u.invitado, (tx) => tx.insert(inscripciones).values({ eventoId: ev.bcnPublicado, usuarioId: u.invitado }));
    await dueno.query(`delete from inscripciones where usuario_id = $1`, [u.invitado]);
    await dueno.query(`update miembros set verificado = false where usuario_id = $1`, [u.invitado]);
  });
});

describe('miembro', () => {
  it('ve los eventos publicados de todas las capas, pero no los borradores', async () => {
    const vistos = await como(u.miembroBcn, (tx) => tx.select({ id: eventos.id }).from(eventos));
    const idsVistos = vistos.map((e) => e.id);
    expect(idsVistos).toContain(ev.bcnPublicado);
    expect(idsVistos).toContain(ev.madPublicado);
    expect(idsVistos).toContain(ev.espana);
    expect(idsVistos).not.toContain(ev.bcnBorrador);
  });

  it('no puede crear, cambiar ni borrar eventos', async () => {
    await falla(como(u.miembroBcn, (tx) => tx.insert(eventos).values({ capa: 'local', chapterId: bcn, titulo: 'x', inicio: en(3) })));
    const cambiados = await como(u.miembroBcn, (tx) => tx.update(eventos).set({ titulo: 'hackeado' }).where(eq(eventos.id, ev.bcnPublicado)).returning());
    expect(cambiados).toHaveLength(0);
    const borrados = await como(u.miembroBcn, (tx) => tx.delete(eventos).where(eq(eventos.id, ev.bcnPublicado)).returning());
    expect(borrados).toHaveLength(0);
  });

  it('se apunta a un evento, solo a su nombre', async () => {
    await como(u.miembroBcn, (tx) => tx.insert(inscripciones).values({ eventoId: ev.bcnPublicado, usuarioId: u.miembroBcn }));
    await falla(como(u.miembroBcn, (tx) => tx.insert(inscripciones).values({ eventoId: ev.bcnPublicado, usuarioId: u.miembroBcn2 })));
  });

  it('no se apunta a un borrador, a un evento lleno ni a uno que ya ha pasado', async () => {
    await falla(como(u.miembroBcn, (tx) => tx.insert(inscripciones).values({ eventoId: ev.bcnBorrador, usuarioId: u.miembroBcn })));
    await falla(como(u.miembroBcn, (tx) => tx.insert(inscripciones).values({ eventoId: ev.lleno, usuarioId: u.miembroBcn })));
    await falla(como(u.miembroBcn, (tx) => tx.insert(inscripciones).values({ eventoId: ev.pasado, usuarioId: u.miembroBcn })));
  });

  it('solo ve sus inscripciones, pero sí cuántos van', async () => {
    const mias = await como(u.miembroBcn, (tx) => tx.select().from(inscripciones));
    expect(mias.every((i) => i.usuarioId === u.miembroBcn)).toBe(true);
    const r = await como(u.miembroBcn, (tx) => tx.execute(sql`select inscritos_de_evento(${ev.lleno}) as n`));
    expect(r.rows[0]).toEqual({ n: 1 });
  });

  it('puede cancelar su inscripción, pero no marcarse la llegada', async () => {
    await falla(como(u.miembroBcn, (tx) => tx.update(inscripciones).set({ llegadaEn: new Date() }).where(eq(inscripciones.usuarioId, u.miembroBcn))));
    const r = await como(u.miembroBcn, (tx) => tx.update(inscripciones).set({ estado: 'cancelada' }).where(eq(inscripciones.usuarioId, u.miembroBcn)).returning());
    expect(r).toHaveLength(1);
    // y volver a apuntarse mientras el evento lo admita
    await como(u.miembroBcn, (tx) => tx.update(inscripciones).set({ estado: 'confirmada' }).where(eq(inscripciones.usuarioId, u.miembroBcn)));
  });

  it('ve las fotos publicadas, no las pendientes', async () => {
    const vistas = await como(u.miembroMad, (tx) => tx.select().from(fotos));
    expect(vistas.map((f) => f.clave)).toEqual(['a.jpg']);
    await falla(como(u.miembroBcn, (tx) => tx.insert(fotos).values({ albumId: albumBcn, clave: 'mia.jpg' })));
  });

  it('ve el toolbox de España y el de su chapter, sin lo reservado a los boards', async () => {
    const bcnVe = await como(u.miembroBcn, (tx) => tx.select({ titulo: recursos.titulo }).from(recursos));
    expect(bcnVe.map((r) => r.titulo).sort()).toEqual(['Para todos', 'Solo Barcelona']);
    const madVe = await como(u.miembroMad, (tx) => tx.select({ titulo: recursos.titulo }).from(recursos));
    expect(madVe.map((r) => r.titulo)).toEqual(['Para todos']);
  });

  it('recibe los avisos de España y los de su chapter, no los de otro', async () => {
    const vistos = await como(u.miembroBcn, (tx) => tx.select({ titulo: avisos.titulo }).from(avisos));
    expect(vistos.map((a) => a.titulo).sort()).toEqual(['Barcelona', 'España']);
    await falla(como(u.miembroBcn, (tx) => tx.insert(avisos).values({ chapterId: bcn, titulo: 'x', texto: 'x' })));
  });

  it('ve su ficha y el board de su chapter, no al resto de miembros', async () => {
    const vistos = await como(u.miembroBcn, (tx) => tx.select({ id: miembros.usuarioId }).from(miembros));
    expect(vistos.map((m) => m.id).sort()).toEqual([u.boardBcn, u.miembroBcn].sort());
  });

  it('no puede ascenderse ni cambiarse de chapter', async () => {
    const r = await como(u.miembroBcn, (tx) => tx.update(miembros).set({ tipo: 'board' }).where(eq(miembros.usuarioId, u.miembroBcn)).returning());
    expect(r).toHaveLength(0);
  });

  it('no toca la portada, los enlaces ni los chapters', async () => {
    await falla(como(u.miembroBcn, (tx) => tx.insert(portadaFotos).values({ clave: 'x.jpg' })));
    await falla(como(u.miembroBcn, (tx) => tx.insert(enlaces).values({ titulo: 'x', url: 'https://example.com' })));
    await falla(como(u.miembroBcn, (tx) => tx.insert(chapters).values({ slug: 'x', nombre: 'x', ciudad: 'x' })));
  });
});

describe('board de un chapter', () => {
  it('crea, publica y borra eventos de su chapter', async () => {
    const [nuevo] = await como(u.boardBcn, (tx) => tx.insert(eventos).values({ capa: 'local', chapterId: bcn, titulo: 'Nuevo', inicio: en(10) }).returning());
    expect(nuevo?.estado).toBe('borrador');
    const pub = await como(u.boardBcn, (tx) => tx.update(eventos).set({ estado: 'publicado' }).where(eq(eventos.id, nuevo!.id)).returning());
    expect(pub).toHaveLength(1);
    const borrado = await como(u.boardBcn, (tx) => tx.delete(eventos).where(eq(eventos.id, nuevo!.id)).returning());
    expect(borrado).toHaveLength(1);
  });

  it('ve los borradores de su chapter, no los de otro', async () => {
    const vistos = await como(u.boardMad, (tx) => tx.select({ id: eventos.id }).from(eventos));
    expect(vistos.map((e) => e.id)).not.toContain(ev.bcnBorrador);
    const propios = await como(u.boardBcn, (tx) => tx.select({ id: eventos.id }).from(eventos));
    expect(propios.map((e) => e.id)).toContain(ev.bcnBorrador);
  });

  it('no crea eventos de otro chapter ni de España', async () => {
    await falla(como(u.boardBcn, (tx) => tx.insert(eventos).values({ capa: 'local', chapterId: mad, titulo: 'x', inicio: en(3) })));
    await falla(como(u.boardBcn, (tx) => tx.insert(eventos).values({ capa: 'regional', titulo: 'x', inicio: en(3) })));
    const r = await como(u.boardBcn, (tx) => tx.update(eventos).set({ titulo: 'x' }).where(eq(eventos.id, ev.madPublicado)).returning());
    expect(r).toHaveLength(0);
  });

  it('no puede mover un evento suyo a otro chapter', async () => {
    await falla(como(u.boardBcn, (tx) => tx.update(eventos).set({ chapterId: mad }).where(eq(eventos.id, ev.bcnPublicado))));
  });

  it('ve quién se ha apuntado a sus eventos y marca la llegada', async () => {
    const lista = await como(u.boardBcn, (tx) => tx.select().from(inscripciones).where(eq(inscripciones.eventoId, ev.lleno)));
    expect(lista).toHaveLength(1);
    const r = await como(u.boardBcn, (tx) => tx.update(inscripciones).set({ llegadaEn: new Date() }).where(eq(inscripciones.eventoId, ev.lleno)).returning());
    expect(r).toHaveLength(1);
    const ajenas = await como(u.boardMad, (tx) => tx.select().from(inscripciones).where(eq(inscripciones.eventoId, ev.lleno)));
    expect(ajenas).toHaveLength(0);
  });

  it('sube fotos y documentos a su chapter, no a otro ni a España', async () => {
    await como(u.boardBcn, (tx) => tx.insert(fotos).values({ albumId: albumBcn, clave: 'c.jpg' }));
    await como(u.boardBcn, (tx) => tx.insert(recursos).values({ chapterId: bcn, categoria: 'x', titulo: 'x', clave: 'r.pdf' }));
    await falla(como(u.boardMad, (tx) => tx.insert(fotos).values({ albumId: albumBcn, clave: 'd.jpg' })));
    await falla(como(u.boardBcn, (tx) => tx.insert(recursos).values({ chapterId: null, categoria: 'x', titulo: 'x', clave: 'r.pdf' })));
    await falla(como(u.boardBcn, (tx) => tx.insert(albumes).values({ chapterId: mad, titulo: 'x' })));
  });

  it('ve las fotos pendientes de su chapter y lo reservado a los boards', async () => {
    const vistas = await como(u.boardBcn, (tx) => tx.select().from(fotos));
    expect(vistas.map((f) => f.clave)).toContain('b.jpg');
    const docs = await como(u.boardBcn, (tx) => tx.select({ titulo: recursos.titulo }).from(recursos));
    expect(docs.map((r) => r.titulo)).toContain('Manual del board');
  });

  it('manda avisos a su chapter, no a toda España', async () => {
    await como(u.boardBcn, (tx) => tx.insert(avisos).values({ chapterId: bcn, titulo: 'Del board', texto: 'x' }));
    await falla(como(u.boardBcn, (tx) => tx.insert(avisos).values({ chapterId: null, titulo: 'x', texto: 'x' })));
  });

  it('ve a los miembros de su chapter, no a los de otro', async () => {
    const vistos = await como(u.boardBcn, (tx) => tx.select({ id: miembros.usuarioId }).from(miembros));
    expect(vistos.map((m) => m.id)).toContain(u.miembroBcn);
    expect(vistos.map((m) => m.id)).not.toContain(u.miembroMad);
  });

  it('no nombra boards, no se asciende y no toca a miembros de otro chapter', async () => {
    const ascenso = await como(u.boardBcn, (tx) => tx.update(miembros).set({ tipo: 'regional' }).where(eq(miembros.usuarioId, u.boardBcn)).returning());
    expect(ascenso).toHaveLength(0);
    await falla(como(u.boardBcn, (tx) => tx.update(miembros).set({ tipo: 'board' }).where(eq(miembros.usuarioId, u.miembroBcn))));
    const ajeno = await como(u.boardBcn, (tx) => tx.update(miembros).set({ cargo: 'x' }).where(eq(miembros.usuarioId, u.miembroMad)).returning());
    expect(ajeno).toHaveLength(0);
    await falla(como(u.boardBcn, (tx) => tx.update(miembros).set({ chapterId: mad }).where(eq(miembros.usuarioId, u.miembroBcn2))));
  });

  it('no toca la portada', async () => {
    await falla(como(u.boardBcn, (tx) => tx.insert(portadaFotos).values({ clave: 'x.jpg' })));
    await falla(como(u.boardBcn, (tx) => tx.insert(ajustes).values({ clave: 'x', valor: 'x' })));
  });
});

describe('board de España y staff', () => {
  it('el board de España gestiona cualquier chapter y lo de toda España', async () => {
    const [e] = await como(u.regional, (tx) => tx.insert(eventos).values({ capa: 'regional', titulo: 'Convención', inicio: en(30) }).returning());
    expect(e).toBeTruthy();
    await como(u.regional, (tx) => tx.insert(eventos).values({ capa: 'local', chapterId: mad, titulo: 'x', inicio: en(3) }));
    await como(u.regional, (tx) => tx.insert(avisos).values({ chapterId: null, titulo: 'A todos', texto: 'x' }));
    await como(u.regional, (tx) => tx.insert(portadaFotos).values({ clave: 'portada/2.jpg' }));
    await como(u.regional, (tx) => tx.update(miembros).set({ tipo: 'board' }).where(eq(miembros.usuarioId, u.miembroBcn2)));
  });

  it('el board de España no crea chapters ni nombra a otro board de España', async () => {
    await falla(como(u.regional, (tx) => tx.insert(chapters).values({ slug: 'x', nombre: 'x', ciudad: 'x' })));
    await falla(como(u.regional, (tx) => tx.update(miembros).set({ tipo: 'regional' }).where(eq(miembros.usuarioId, u.miembroMad))));
  });

  it('el staff puede todo', async () => {
    await como(u.staff, (tx) => tx.insert(chapters).values({ slug: 'malaga', nombre: 'Málaga', ciudad: 'Málaga' }));
    await como(u.staff, (tx) => tx.update(miembros).set({ tipo: 'regional' }).where(eq(miembros.usuarioId, u.miembroMad)));
    const todos = await como(u.staff, (tx) => tx.select().from(miembros));
    expect(todos.length).toBeGreaterThanOrEqual(6);
  });

  it('un evento local sin chapter, o uno de España con chapter, no se guarda', async () => {
    await falla(como(u.staff, (tx) => tx.insert(eventos).values({ capa: 'local', titulo: 'x', inicio: en(3) })));
    await falla(como(u.staff, (tx) => tx.insert(eventos).values({ capa: 'regional', chapterId: bcn, titulo: 'x', inicio: en(3) })));
  });
});

describe('auditoría', () => {
  it('cada uno deja su rastro, a su nombre; solo el staff lo lee y nadie lo cambia', async () => {
    await como(u.boardBcn, (tx) => tx.insert(auditoria).values({ usuarioId: u.boardBcn, accion: 'prueba', objetoTipo: 'evento' }));
    await falla(como(u.boardBcn, (tx) => tx.insert(auditoria).values({ usuarioId: u.staff, accion: 'prueba', objetoTipo: 'evento' })));
    expect(await como(u.boardBcn, (tx) => tx.select().from(auditoria))).toHaveLength(0);
    expect((await como(u.staff, (tx) => tx.select().from(auditoria))).length).toBeGreaterThan(0);
    await falla(como(u.staff, (tx) => tx.delete(auditoria)));
    await comoSistema(api.db, (tx) => tx.insert(auditoria).values({ accion: 'sistema', objetoTipo: 'x' }));
  });
});
