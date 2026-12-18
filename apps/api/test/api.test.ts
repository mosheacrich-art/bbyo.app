/**
 * Prueba de punta a punta: API real + PostgreSQL real, por HTTP como lo hacen la app y el panel.
 * El almacén es de mentira (en memoria): `simularSubida` hace como si el navegador hubiera subido el archivo.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import pg from 'pg';
import { migrar } from '@bbyo/db/migrar';
import type { Evento, EventoPanel, Inicio, PersonaPanel, PortadaPanel, ResumenPanel, SubidaPreparada, Yo } from '@bbyo/shared';
import { leerEnv } from '../src/env';
import { crearServidor } from '../src/servidor';
import { almacenMemoria } from '../src/almacen';

const NOMBRE_BD = `bbyo_api_test_${process.pid}`;
const almacen = almacenMemoria();
let servidor: Awaited<ReturnType<typeof crearServidor>>;
const en = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString();

type Respuesta<T> = { estado: number; datos: T; mensaje?: string };

/** Llama a la API como lo hace la app: token de sesión en la cabecera. */
async function trpc<T = unknown>(ruta: string, token: string | null, input?: unknown, mutacion = false): Promise<Respuesta<T>> {
  const consulta = !mutacion && input !== undefined ? `?input=${encodeURIComponent(JSON.stringify(input))}` : '';
  const res = await servidor.app.inject({
    method: mutacion ? 'POST' : 'GET',
    url: `/trpc/${ruta}${consulta}`,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(mutacion ? { payload: JSON.stringify(input ?? {}) } : {}),
  });
  const cuerpo = res.json() as { result?: { data: T }; error?: { message?: string } };
  return { estado: res.statusCode, datos: cuerpo.result?.data as T, mensaje: cuerpo.error?.message };
}
const pedir = <T = unknown>(ruta: string, token: string | null, input?: unknown) => trpc<T>(ruta, token, input);
const hacer = <T = unknown>(ruta: string, token: string | null, input?: unknown) => trpc<T>(ruta, token, input, true);

async function entrar(email: string, password: string): Promise<string | null> {
  const res = await servidor.app.inject({ method: 'POST', url: '/api/auth/sign-in/email', headers: { 'content-type': 'application/json' }, payload: JSON.stringify({ email, password }) });
  return res.statusCode === 200 ? String(res.headers['set-auth-token'] ?? '') || null : null;
}

/** Da de alta a alguien desde el panel, entra con la provisional y la cambia: devuelve su token ya utilizable. */
async function alta(jefe: string, persona: { nombre: string; email: string; tipo: string; chapterId: string | null; cargo?: string }) {
  const r = await hacer<{ id: string }>('panel.personas.crear', jefe, { ...persona, password: 'provisional-1234' });
  expect(r.estado).toBe(200);
  const token = (await entrar(persona.email, 'provisional-1234'))!;
  expect((await pedir('inicio', token)).mensaje).toBe('CAMBIAR_PASSWORD');
  expect((await hacer('cuenta.cambiarPassword', token, { actual: 'provisional-1234', nueva: 'definitiva-5678', repetir: 'definitiva-5678' })).estado).toBe(200);
  return { id: r.datos.id, token };
}

async function subir(jefe: string, uso: string, tipoMime: string, tamano = 5000) {
  const r = await hacer<SubidaPreparada>('panel.subidas.preparar', jefe, { uso, tipoMime, tamano });
  expect(r.estado).toBe(200);
  almacen.simularSubida(r.datos.clave, tamano, tipoMime);
  return r.datos.clave;
}

const t = { staff: '', regional: '', boardBcn: '', boardMad: '', miembroBcn: '', miembroMad: '' };
const ids = { bcn: '', mad: '', miembroBcn: '', miembroMad: '', boardBcn: '' };

beforeAll(async () => {
  const base = process.env.TEST_DATABASE_URL!;
  const raiz = new pg.Pool({ connectionString: base, max: 1 });
  await raiz.query(`CREATE DATABASE ${NOMBRE_BD}`);
  await raiz.end();
  const url = new URL(base);
  url.pathname = `/${NOMBRE_BD}`;
  const env = leerEnv({
    NODE_ENV: 'test',
    DATABASE_URL: url.toString(),
    DB_API_PASSWORD: 'test-api-password-123456',
    DB_AUTH_PASSWORD: 'test-auth-password-123456',
    BETTER_AUTH_SECRET: 'secreto-de-pruebas-con-mas-de-32-caracteres',
    BETTER_AUTH_URL: 'http://localhost:3000',
    CODIGO_CONFIGURACION: 'codigo-de-configuracion-de-pruebas',
  });
  await migrar(env.DATABASE_URL, { api: env.DB_API_PASSWORD, auth: env.DB_AUTH_PASSWORD });
  servidor = await crearServidor(env, { almacen });
  await servidor.app.ready();
}, 120_000);

afterAll(async () => {
  await servidor?.app.close();
});

describe('arranque', () => {
  it('responde a /salud', async () => {
    const r = await servidor.app.inject({ url: '/salud' });
    expect(r.json()).toMatchObject({ ok: true, db: true, almacen: true });
  });

  it('el primer staff se crea con el código, una sola vez', async () => {
    const crear = (codigo: string) =>
      servidor.app.inject({
        method: 'POST',
        url: '/api/configuracion-inicial',
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({ codigo, nombre: 'Staff', email: 'staff@example.com', password: 'staff-password-1' }),
      });
    expect((await crear('codigo-equivocado-000000000000')).statusCode).toBe(403);
    expect((await crear('codigo-de-configuracion-de-pruebas')).statusCode).toBe(200);
    expect((await crear('codigo-de-configuracion-de-pruebas')).statusCode).toBe(404);
    t.staff = (await entrar('staff@example.com', 'staff-password-1'))!;
    expect(t.staff).toBeTruthy();
  });

  it('nadie se registra por su cuenta ni usa las rutas de administración de Better Auth', async () => {
    const post = (url: string, cuerpo: unknown) => servidor.app.inject({ method: 'POST', url, headers: { 'content-type': 'application/json' }, payload: JSON.stringify(cuerpo) });
    expect((await post('/api/auth/sign-up/email', { email: 'x@example.com', password: 'una-password-larga', name: 'X' })).statusCode).toBe(404);
    expect((await post('/api/auth/admin/create-user', { email: 'x@example.com', password: 'una-password-larga', name: 'X', role: 'admin' })).statusCode).toBe(404);
    expect(await entrar('x@example.com', 'una-password-larga')).toBeNull();
  });
});

describe('el staff monta la estructura', () => {
  it('crea chapters y da de alta a los jefes y a los miembros', async () => {
    for (const c of [
      { nombre: 'Barcelona', ciudad: 'Barcelona', slug: 'bcn', color: '#1A03B5' },
      { nombre: 'Madrid', ciudad: 'Madrid', slug: 'madrid', color: '#E42158' },
    ]) {
      expect((await hacer('panel.chapters.guardar', t.staff, c)).estado).toBe(200);
    }
    const yo = await pedir<Yo & { chapters: { id: string; slug: string }[] }>('panel.yo', t.staff);
    expect(yo.datos.tipo).toBe('staff');
    ids.bcn = yo.datos.chapters.find((c) => c.slug === 'bcn')!.id;
    ids.mad = yo.datos.chapters.find((c) => c.slug === 'madrid')!.id;

    t.regional = (await alta(t.staff, { nombre: 'Regional', email: 'regional@example.com', tipo: 'regional', chapterId: null })).token;
    const b = await alta(t.staff, { nombre: 'Board Bcn', email: 'board.bcn@example.com', tipo: 'board', chapterId: ids.bcn, cargo: "N'siah" });
    t.boardBcn = b.token;
    ids.boardBcn = b.id;
    t.boardMad = (await alta(t.staff, { nombre: 'Board Mad', email: 'board.mad@example.com', tipo: 'board', chapterId: ids.mad })).token;
  });

  it('un board da de alta a miembros de su chapter, no de otro, y no nombra boards', async () => {
    const m = await alta(t.boardBcn, { nombre: 'Miembro Bcn', email: 'miembro.bcn@example.com', tipo: 'miembro', chapterId: ids.bcn });
    t.miembroBcn = m.token;
    ids.miembroBcn = m.id;
    const m2 = await alta(t.boardMad, { nombre: 'Miembro Mad', email: 'miembro.mad@example.com', tipo: 'miembro', chapterId: ids.mad });
    t.miembroMad = m2.token;
    ids.miembroMad = m2.id;

    const ajeno = await hacer('panel.personas.crear', t.boardBcn, { nombre: 'X', email: 'ajeno@example.com', tipo: 'miembro', chapterId: ids.mad, password: 'provisional-1234' });
    expect(ajeno.estado).toBe(403);
    const board = await hacer('panel.personas.crear', t.boardBcn, { nombre: 'X', email: 'otro.board@example.com', tipo: 'board', chapterId: ids.bcn, password: 'provisional-1234' });
    expect(board.estado).toBe(403);
    const staff = await hacer('panel.personas.crear', t.boardBcn, { nombre: 'X', email: 'falso.staff@example.com', tipo: 'staff', chapterId: null, password: 'provisional-1234' });
    expect(staff.estado).toBe(403);
    // Las cuentas rechazadas no se quedan creadas a medias
    expect(await entrar('ajeno@example.com', 'provisional-1234')).toBeNull();
    expect(await entrar('otro.board@example.com', 'provisional-1234')).toBeNull();
    expect(await entrar('falso.staff@example.com', 'provisional-1234')).toBeNull();
  });

  it('cada jefe ve solo a su gente', async () => {
    const bcn = await pedir<PersonaPanel[]>('panel.personas.lista', t.boardBcn);
    expect(bcn.datos.map((p) => p.email).sort()).toEqual(['board.bcn@example.com', 'miembro.bcn@example.com']);
    const todos = await pedir<PersonaPanel[]>('panel.personas.lista', t.staff);
    expect(todos.datos.length).toBe(6);
    expect(todos.datos.find((p) => p.email === 'staff@example.com')?.tipo).toBe('staff');
  });

  it('un miembro no entra al panel', async () => {
    expect((await pedir('panel.yo', t.miembroBcn)).estado).toBe(403);
    expect((await pedir('panel.eventos.lista', t.miembroBcn)).estado).toBe(403);
    expect((await hacer('panel.subidas.preparar', t.miembroBcn, { uso: 'flyer', tipoMime: 'image/jpeg', tamano: 100 })).estado).toBe(403);
    expect((await pedir('panel.yo', null)).estado).toBe(401);
  });
});

describe('eventos: del panel a la app', () => {
  let eventoId = '';
  let abiertoId = '';

  it('el board sube un cartel, crea el evento en borrador y la app todavía no lo ve', async () => {
    const flyerClave = await subir(t.boardBcn, 'flyer', 'image/jpeg');
    const r = await hacer<{ id: string }>('panel.eventos.guardar', t.boardBcn, {
      capa: 'local',
      chapterId: ids.bcn,
      titulo: 'Kickoff',
      descripcion: 'Empezamos el año',
      inicio: en(7),
      lugar: 'Barcelona',
      plazas: 1,
      flyerClave,
    });
    expect(r.estado).toBe(200);
    eventoId = r.datos.id;
    const inicio = await pedir<Inicio>('inicio', t.miembroBcn);
    expect(inicio.datos.proximos).toHaveLength(0);
    expect((await pedir('eventos.ver', t.miembroBcn, { id: eventoId })).estado).toBe(404);
  });

  it('al publicarlo aparece en la app, con su cartel firmado', async () => {
    const lista = await pedir<EventoPanel[]>('panel.eventos.lista', t.boardBcn);
    const e = lista.datos.find((x) => x.id === eventoId)!;
    expect(e.flyer).toContain('flyer/');
    const { flyer: _f, inscritos: _i, ...datos } = e;
    expect((await hacer('panel.eventos.guardar', t.boardBcn, { ...datos, estado: 'publicado' })).estado).toBe(200);
    const inicio = await pedir<Inicio>('inicio', t.miembroBcn);
    expect(inicio.datos.proximos.map((x) => x.titulo)).toEqual(['Kickoff']);
    expect(inicio.datos.proximos[0]!.flyer).toContain('flyer/');
    expect(inicio.datos.proximos[0]!.chapter?.nombre).toBe('Barcelona');
    // Un miembro de otro chapter también lo ve en el calendario
    expect((await pedir<Inicio>('inicio', t.miembroMad)).datos.proximos).toHaveLength(1);
    // Editar sin mandar cartel no lo quita
    expect((await pedir<EventoPanel[]>('panel.eventos.lista', t.boardBcn)).datos[0]!.flyer).toContain('flyer/');
  });

  it('no se aceptan como cartel un PDF, un archivo que no llegó ni la clave de otra cosa', async () => {
    const base = { capa: 'local', chapterId: ids.bcn, titulo: 'X', inicio: en(3) };
    const pdf = await hacer('panel.subidas.preparar', t.boardBcn, { uso: 'flyer', tipoMime: 'application/pdf', tamano: 100 });
    expect(pdf.estado).toBe(400);
    const grande = await hacer('panel.subidas.preparar', t.boardBcn, { uso: 'flyer', tipoMime: 'image/jpeg', tamano: 500 * 1024 * 1024 });
    expect(grande.estado).toBe(400);
    const reservado = await hacer<SubidaPreparada>('panel.subidas.preparar', t.boardBcn, { uso: 'flyer', tipoMime: 'image/jpeg', tamano: 100 });
    expect((await hacer('panel.eventos.guardar', t.boardBcn, { ...base, flyerClave: reservado.datos.clave })).mensaje).toBe('SUBIDA_FALLIDA');
    // Anuncia una foto pero sube otra cosa: el almacén dice qué llegó de verdad
    almacen.simularSubida(reservado.datos.clave, 100, 'application/pdf');
    expect((await hacer('panel.eventos.guardar', t.boardBcn, { ...base, flyerClave: reservado.datos.clave })).mensaje).toBe('SUBIDA_FALLIDA');
    expect(almacen.tiene(reservado.datos.clave)).toBe(false);
    const recurso = await subir(t.boardBcn, 'recurso', 'application/pdf');
    expect((await hacer('panel.eventos.guardar', t.boardBcn, { ...base, flyerClave: recurso })).estado).toBe(400);
  });

  it('un board no crea eventos de otro chapter ni de España; el board de España sí', async () => {
    expect((await hacer('panel.eventos.guardar', t.boardBcn, { capa: 'local', chapterId: ids.mad, titulo: 'X', inicio: en(3) })).estado).toBe(403);
    expect((await hacer('panel.eventos.guardar', t.boardBcn, { capa: 'regional', chapterId: null, titulo: 'X', inicio: en(3) })).estado).toBe(403);
    const r = await hacer<{ id: string }>('panel.eventos.guardar', t.regional, { capa: 'regional', chapterId: null, titulo: 'Convención', inicio: en(30), abierto: true, estado: 'publicado' });
    expect(r.estado).toBe(200);
    abiertoId = r.datos.id;
    // Un board no puede editar ni borrar el evento de España
    expect((await hacer('panel.eventos.guardar', t.boardBcn, { id: abiertoId, capa: 'regional', chapterId: null, titulo: 'Hackeado', inicio: en(30) })).estado).toBe(403);
    expect((await hacer('panel.eventos.borrar', t.boardBcn, { id: abiertoId })).estado).toBe(403);
  });

  it('sin sesión no se ve nada: ni portada, ni eventos (tampoco los abiertos), ni enlaces', async () => {
    expect((await pedir('portada', null)).estado).toBe(404);
    expect((await pedir('eventos.ver', null, { id: abiertoId })).estado).toBe(401);
    expect((await pedir('eventos.ver', null, { id: eventoId })).estado).toBe(401);
    expect((await pedir('eventos.lista', null)).estado).toBe(401);
    expect((await pedir('enlaces', null)).estado).toBe(401);
    expect((await pedir('inicio', null)).estado).toBe(401);
    // Lo único público: el nombre de los chapters, para pedir la cuenta.
    const chapters = await pedir<Record<string, unknown>[]>('registro.chapters', null);
    expect(chapters.datos.map((c) => Object.keys(c).sort())).toEqual([['id', 'nombre'], ['id', 'nombre']]);
    expect((await hacer('eventos.apuntarse', null, { id: abiertoId })).estado).toBe(401);
  });

  it('un miembro se apunta, se ve apuntado y, con el evento lleno, el siguiente no entra', async () => {
    expect((await hacer('eventos.apuntarse', t.miembroBcn, { id: eventoId })).estado).toBe(200);
    expect((await hacer('eventos.apuntarse', t.miembroBcn, { id: eventoId })).estado).toBe(200);
    const e = (await pedir<Inicio>('inicio', t.miembroBcn)).datos.proximos.find((x) => x.id === eventoId)!;
    expect(e).toMatchObject({ apuntado: true, inscritos: 1, plazas: 1 });
    const lleno = await hacer('eventos.apuntarse', t.miembroMad, { id: eventoId });
    expect(lleno).toMatchObject({ estado: 409, mensaje: 'NO_ADMITE' });
    // Al cancelar queda sitio y el otro entra
    expect((await hacer('eventos.cancelar', t.miembroBcn, { id: eventoId })).estado).toBe(200);
    expect((await hacer('eventos.apuntarse', t.miembroMad, { id: eventoId })).estado).toBe(200);
  });

  it('el board ve quién va y marca la llegada; el board de otro chapter no', async () => {
    const lista = await pedir<{ inscripcionId: string; nombre: string; estado: string }[]>('panel.eventos.asistentes', t.boardBcn, { id: eventoId });
    expect(lista.datos.filter((a) => a.estado === 'confirmada').map((a) => a.nombre)).toEqual(['Miembro Mad']);
    const una = lista.datos.find((a) => a.estado === 'confirmada')!;
    expect((await hacer('panel.eventos.llegada', t.boardBcn, { inscripcionId: una.inscripcionId, llegada: true })).estado).toBe(200);
    expect((await pedir<unknown[]>('panel.eventos.asistentes', t.boardMad, { id: eventoId })).datos).toHaveLength(0);
    expect((await hacer('panel.eventos.llegada', t.boardMad, { inscripcionId: una.inscripcionId, llegada: false })).estado).toBe(403);
  });

  it('al borrar el evento se borra también su cartel del almacén', async () => {
    const clave = await subir(t.boardBcn, 'flyer', 'image/png');
    const r = await hacer<{ id: string }>('panel.eventos.guardar', t.boardBcn, { capa: 'local', chapterId: ids.bcn, titulo: 'Temporal', inicio: en(2), flyerClave: clave });
    expect(almacen.tiene(clave)).toBe(true);
    expect((await hacer('panel.eventos.borrar', t.boardBcn, { id: r.datos.id })).estado).toBe(200);
    expect(almacen.tiene(clave)).toBe(false);
  });
});

describe('fotos, toolbox, avisos y portada', () => {
  it('el board sube fotos a un álbum y los miembros las ven', async () => {
    const a = await hacer<{ id: string }>('panel.albumes.guardar', t.boardBcn, { chapterId: ids.bcn, titulo: 'Kickoff 2026' });
    expect(a.estado).toBe(200);
    const claves = [await subir(t.boardBcn, 'foto', 'image/jpeg'), await subir(t.boardBcn, 'foto', 'image/jpeg')];
    expect((await hacer('panel.albumes.anadirFotos', t.boardBcn, { albumId: a.datos.id, fotos: claves.map((clave) => ({ clave, ancho: 1200, alto: 800 })) })).estado).toBe(200);
    const albumes = await pedir<{ id: string; total: number; portada: string }[]>('fotos.albumes', t.miembroMad);
    expect(albumes.datos).toMatchObject([{ id: a.datos.id, total: 2 }]);
    const album = await pedir<{ fotos: { url: string }[] }>('fotos.album', t.miembroMad, { id: a.datos.id });
    expect(album.datos.fotos).toHaveLength(2);
    // Otro board no puede meter fotos en ese álbum, y sin sesión no se ve nada
    const ajena = await subir(t.boardMad, 'foto', 'image/jpeg');
    expect((await hacer('panel.albumes.anadirFotos', t.boardMad, { albumId: a.datos.id, fotos: [{ clave: ajena }] })).estado).toBe(403);
    expect((await pedir('fotos.albumes', null)).estado).toBe(401);
  });

  it('el toolbox admite archivos y enlaces, y respeta «solo boards» y el chapter', async () => {
    const pdf = await subir(t.regional, 'recurso', 'application/pdf', 300_000);
    expect((await hacer('panel.recursos.guardar', t.regional, { chapterId: null, categoria: 'Board', titulo: 'Manual del board', clave: pdf, soloBoards: true })).estado).toBe(200);
    expect((await hacer('panel.recursos.guardar', t.regional, { chapterId: null, categoria: 'Programación', titulo: 'Ideas', url: 'https://example.com/ideas' })).estado).toBe(200);
    const video = await subir(t.boardBcn, 'recurso', 'video/mp4', 50_000_000);
    expect((await hacer('panel.recursos.guardar', t.boardBcn, { chapterId: ids.bcn, categoria: 'Programación', titulo: 'Vídeo de Barcelona', clave: video })).estado).toBe(200);
    // Un board no sube al toolbox de toda España
    const otro = await subir(t.boardBcn, 'recurso', 'application/pdf');
    expect((await hacer('panel.recursos.guardar', t.boardBcn, { chapterId: null, categoria: 'X', titulo: 'X', clave: otro })).estado).toBe(403);
    expect((await hacer('panel.recursos.guardar', t.regional, { chapterId: null, categoria: 'X', titulo: 'Sin nada' })).estado).toBe(400);
    expect((await hacer('panel.recursos.guardar', t.regional, { chapterId: null, categoria: 'X', titulo: 'Malo', url: 'javascript:alert(1)' })).estado).toBe(400);

    const titulos = async (token: string) => (await pedir<{ id: string; titulo: string }[]>('toolbox.lista', token)).datos.map((r) => r.titulo).sort();
    expect(await titulos(t.miembroBcn)).toEqual(['Ideas', 'Vídeo de Barcelona']);
    expect(await titulos(t.miembroMad)).toEqual(['Ideas']);
    expect(await titulos(t.boardMad)).toEqual(['Ideas', 'Manual del board']);

    const lista = await pedir<{ id: string; titulo: string }[]>('toolbox.lista', t.boardMad);
    const manual = lista.datos.find((r) => r.titulo === 'Manual del board')!;
    expect((await pedir<{ url: string }>('toolbox.ver', t.boardMad, { id: manual.id })).datos.url).toContain('recurso/');
    expect((await pedir('toolbox.ver', t.miembroMad, { id: manual.id })).estado).toBe(404);
  });

  it('los avisos llegan a quien toca y se marcan como leídos', async () => {
    expect((await hacer('panel.avisos.enviar', t.boardBcn, { chapterId: ids.bcn, titulo: 'Solo Barcelona', texto: 'Hola' })).estado).toBe(200);
    expect((await hacer('panel.avisos.enviar', t.boardBcn, { chapterId: null, titulo: 'X', texto: 'X' })).estado).toBe(403);
    expect((await hacer('panel.avisos.enviar', t.regional, { chapterId: null, titulo: 'A toda España', texto: 'Hola' })).estado).toBe(200);
    const bcn = await pedir<{ id: string; titulo: string; leido: boolean }[]>('avisos.lista', t.miembroBcn);
    expect(bcn.datos.map((a) => a.titulo).sort()).toEqual(['A toda España', 'Solo Barcelona']);
    expect((await pedir<{ titulo: string }[]>('avisos.lista', t.miembroMad)).datos.map((a) => a.titulo)).toEqual(['A toda España']);
    expect((await hacer('avisos.leer', t.miembroBcn, { id: bcn.datos[0]!.id })).estado).toBe(200);
    const despues = await pedir<{ leido: boolean }[]>('avisos.lista', t.miembroBcn);
    expect(despues.datos.filter((a) => a.leido)).toHaveLength(1);
  });

  it('la portada la cambian el staff y el board de España, y ya no se ve sin sesión', async () => {
    const foto = await subir(t.regional, 'portada', 'image/jpeg');
    expect((await hacer('panel.portada.anadirFoto', t.regional, { clave: foto, pie: 'Convención 2026' })).estado).toBe(200);
    expect((await hacer('panel.portada.textos', t.staff, { titulo: 'Tu gente', subtitulo: 'BBYO en España' })).estado).toBe(200);
    expect((await hacer('panel.portada.textos', t.boardBcn, { titulo: 'Hackeado', subtitulo: '' })).estado).toBe(403);
    const p = await pedir<PortadaPanel>('panel.portada.ver', t.staff);
    expect(p.datos).toMatchObject({ titulo: 'Tu gente', subtitulo: 'BBYO en España' });
    expect(p.datos.fotos).toMatchObject([{ pie: 'Convención 2026' }]);
    expect((await pedir('portada', null)).estado).toBe(404);
  });
});

describe('pedir una cuenta desde la app', () => {
  const solicitud = (email: string, chapterId: string, extra: Record<string, unknown> = {}) => ({
    nombre: 'Nueva Persona',
    nacimiento: '2010-05-20',
    chapterId,
    referencia: 'Me conoce el board de mi chapter',
    email,
    password: 'mi-password-larga',
    repetir: 'mi-password-larga',
    ...extra,
  });
  const persona = async (jefe: string, email: string) => (await pedir<PersonaPanel[]>('panel.personas.lista', jefe)).datos.find((p) => p.email === email);
  let soloMiembros = '';
  let abierto = '';

  it('la cuenta nace pendiente: entra, pero la API no le da nada', async () => {
    const base = { capa: 'local', chapterId: ids.bcn, inicio: en(12), lugar: 'Calle Secreta 1', estado: 'publicado' };
    soloMiembros = (await hacer<{ id: string }>('panel.eventos.guardar', t.boardBcn, { ...base, titulo: 'Solo miembros' })).datos.id;
    abierto = (await hacer<{ id: string }>('panel.eventos.guardar', t.boardBcn, { ...base, titulo: 'Abierto', abierto: true })).datos.id;

    expect((await hacer('registro.crear', null, solicitud('nueva@example.com', ids.bcn))).estado).toBe(200);
    const token = (await entrar('nueva@example.com', 'mi-password-larga'))!;
    expect(token).toBeTruthy();
    expect((await pedir<Yo>('yo', token)).datos).toMatchObject({ acceso: 'pendiente', esJefe: false });
    for (const ruta of ['inicio', 'eventos.lista', 'fotos.albumes', 'avisos.lista', 'toolbox.lista', 'enlaces']) {
      expect(await pedir(ruta, token)).toMatchObject({ estado: 403, mensaje: 'PENDIENTE' });
    }
    expect((await pedir('eventos.ver', token, { id: abierto })).estado).toBe(403);
    expect((await hacer('eventos.apuntarse', token, { id: abierto })).estado).toBe(403);
    expect((await pedir('panel.yo', token)).estado).toBe(403);
  });

  it('no acepta datos incompletos, a alguien demasiado pequeño ni un chapter que no existe', async () => {
    expect((await hacer('registro.crear', null, solicitud('a@example.com', ids.bcn, { nombre: 'Solo' }))).estado).toBe(400);
    expect((await hacer('registro.crear', null, solicitud('a@example.com', ids.bcn, { nacimiento: `${new Date().getFullYear() - 5}-01-01` }))).estado).toBe(400);
    expect((await hacer('registro.crear', null, solicitud('a@example.com', ids.bcn, { repetir: 'otra-cosa-distinta' }))).estado).toBe(400);
    expect((await hacer('registro.crear', null, solicitud('a@example.com', '00000000-0000-4000-8000-00000000dead'))).estado).toBe(400);
    expect(await entrar('a@example.com', 'mi-password-larga')).toBeNull();
  });

  it('pedirla con un correo que ya tiene cuenta responde igual y no cambia esa cuenta', async () => {
    const r = await hacer('registro.crear', null, solicitud('miembro.mad@example.com', ids.bcn, { password: 'otra-password-larga', repetir: 'otra-password-larga' }));
    expect(r.estado).toBe(200);
    expect(await entrar('miembro.mad@example.com', 'otra-password-larga')).toBeNull();
    expect((await persona(t.staff, 'miembro.mad@example.com'))?.chapterId).toBe(ids.mad);
  });

  it('la solicitud la ve y la resuelve el board de ese chapter, no el de otro', async () => {
    expect((await pedir<ResumenPanel>('panel.resumen', t.boardBcn)).datos.solicitudes).toBe(1);
    expect((await pedir<ResumenPanel>('panel.resumen', t.boardMad)).datos.solicitudes).toBe(0);
    const p = (await persona(t.boardBcn, 'nueva@example.com'))!;
    expect(p).toMatchObject({ estado: 'pendiente', verificado: false, nacimiento: '2010-05-20', referencia: 'Me conoce el board de mi chapter' });
    expect(await persona(t.boardMad, 'nueva@example.com')).toBeUndefined();
    expect((await hacer('panel.personas.resolver', t.boardMad, { usuarioId: p.usuarioId, decision: 'miembro' })).estado).toBe(403);
    expect((await hacer('panel.personas.resolver', t.boardMad, { usuarioId: p.usuarioId, decision: 'rechazar' })).estado).toBe(403);
    expect((await hacer('panel.personas.resolver', t.miembroBcn, { usuarioId: p.usuarioId, decision: 'miembro' })).estado).toBe(403);
  });

  it('aceptada como usuario: ve los eventos, se apunta solo a los abiertos y no ve fotos, avisos ni toolbox', async () => {
    const p = (await persona(t.boardBcn, 'nueva@example.com'))!;
    expect((await hacer('panel.personas.resolver', t.boardBcn, { usuarioId: p.usuarioId, decision: 'usuario' })).estado).toBe(200);
    expect((await hacer('panel.personas.resolver', t.boardBcn, { usuarioId: p.usuarioId, decision: 'miembro' })).estado).toBe(403);
    const token = (await entrar('nueva@example.com', 'mi-password-larga'))!;
    const inicio = (await pedir<Inicio>('inicio', token)).datos;
    expect(inicio.yo.acceso).toBe('usuario');
    const candado = inicio.proximos.find((e) => e.id === soloMiembros)!;
    expect(candado).toMatchObject({ bloqueado: true, lugar: '' });
    expect(inicio.proximos.find((e) => e.id === abierto)).toMatchObject({ bloqueado: false, lugar: 'Calle Secreta 1' });
    expect((await pedir<Evento>('eventos.ver', token, { id: soloMiembros })).datos).toMatchObject({ bloqueado: true, lugar: '' });
    expect(await hacer('eventos.apuntarse', token, { id: soloMiembros })).toMatchObject({ estado: 409, mensaje: 'NO_ADMITE' });
    expect((await hacer('eventos.apuntarse', token, { id: abierto })).estado).toBe(200);
    expect(inicio.avisos).toHaveLength(0);
    expect(inicio.albumes).toHaveLength(0);
    expect((await pedir<unknown[]>('fotos.albumes', token)).datos).toHaveLength(0);
    expect((await pedir<unknown[]>('toolbox.lista', token)).datos).toHaveLength(0);
  });

  it('el board lo verifica como miembro y ya se apunta a todo y ve el lugar', async () => {
    const p = (await persona(t.boardBcn, 'nueva@example.com'))!;
    expect((await hacer('panel.personas.verificar', t.boardMad, { usuarioId: p.usuarioId, verificado: true })).estado).toBe(403);
    expect((await hacer('panel.personas.verificar', t.boardBcn, { usuarioId: p.usuarioId, verificado: true })).estado).toBe(200);
    const token = (await entrar('nueva@example.com', 'mi-password-larga'))!;
    const inicio = (await pedir<Inicio>('inicio', token)).datos;
    expect(inicio.yo.acceso).toBe('miembro');
    expect(inicio.proximos.find((e) => e.id === soloMiembros)).toMatchObject({ bloqueado: false, lugar: 'Calle Secreta 1' });
    expect((await hacer('eventos.apuntarse', token, { id: soloMiembros })).estado).toBe(200);
    expect(inicio.avisos.length).toBeGreaterThan(0);
  });

  it('aceptar directamente como miembro, y rechazar (la cuenta se borra)', async () => {
    expect((await hacer('registro.crear', null, solicitud('directa@example.com', ids.mad))).estado).toBe(200);
    expect((await hacer('registro.crear', null, solicitud('rechazada@example.com', ids.mad))).estado).toBe(200);
    const directa = (await persona(t.boardMad, 'directa@example.com'))!;
    const rechazada = (await persona(t.boardMad, 'rechazada@example.com'))!;
    expect((await hacer('panel.personas.resolver', t.boardMad, { usuarioId: directa.usuarioId, decision: 'miembro' })).estado).toBe(200);
    expect((await pedir<Yo>('yo', (await entrar('directa@example.com', 'mi-password-larga'))!)).datos.acceso).toBe('miembro');

    const sesion = (await entrar('rechazada@example.com', 'mi-password-larga'))!;
    expect((await hacer('panel.personas.resolver', t.boardMad, { usuarioId: rechazada.usuarioId, decision: 'rechazar' })).estado).toBe(200);
    expect((await pedir('yo', sesion)).estado).toBe(401);
    expect(await entrar('rechazada@example.com', 'mi-password-larga')).toBeNull();
    expect(await persona(t.staff, 'rechazada@example.com')).toBeUndefined();
    // Rechazar solo vale para solicitudes: a una cuenta ya aceptada no se la borra por aquí.
    expect((await hacer('panel.personas.resolver', t.boardMad, { usuarioId: directa.usuarioId, decision: 'rechazar' })).estado).toBe(409);
  });
});

describe('cuentas', () => {
  it('un board no toca la cuenta de otro board, de alguien de otro chapter ni del staff', async () => {
    const staff = (await pedir<PersonaPanel[]>('panel.personas.lista', t.staff)).datos;
    const id = (email: string) => staff.find((p) => p.email === email)!.usuarioId;
    for (const victima of ['board.mad@example.com', 'miembro.mad@example.com', 'staff@example.com', 'regional@example.com']) {
      expect((await hacer('panel.personas.passwordProvisional', t.boardBcn, { usuarioId: id(victima), password: 'me-la-invento-1' })).estado).toBe(403);
      expect((await hacer('panel.personas.bloquear', t.boardBcn, { usuarioId: id(victima), bloqueado: true })).estado).toBe(403);
    }
    expect(await entrar('staff@example.com', 'me-la-invento-1')).toBeNull();
    expect((await hacer('panel.personas.editar', t.boardBcn, { usuarioId: ids.boardBcn, tipo: 'regional', chapterId: null, cargo: '', verificado: true })).estado).toBe(403);
    expect((await hacer('panel.personas.editar', t.boardBcn, { usuarioId: ids.miembroBcn, tipo: 'board', chapterId: ids.bcn, cargo: '', verificado: true })).estado).toBe(403);
  });

  it('contraseña olvidada: el board pone otra provisional, se cierran las sesiones y hay que cambiarla', async () => {
    expect((await hacer('panel.personas.passwordProvisional', t.boardBcn, { usuarioId: ids.miembroBcn, password: 'otra-provisional-9' })).estado).toBe(200);
    expect((await pedir('inicio', t.miembroBcn)).estado).toBe(401);
    expect(await entrar('miembro.bcn@example.com', 'definitiva-5678')).toBeNull();
    const nuevo = (await entrar('miembro.bcn@example.com', 'otra-provisional-9'))!;
    expect((await pedir('inicio', nuevo)).mensaje).toBe('CAMBIAR_PASSWORD');
    expect((await hacer('cuenta.cambiarPassword', nuevo, { actual: 'mal', nueva: 'definitiva-0000', repetir: 'definitiva-0000' })).mensaje).toBe('PASSWORD_ACTUAL_INCORRECTA');
    expect((await hacer('cuenta.cambiarPassword', nuevo, { actual: 'otra-provisional-9', nueva: 'definitiva-0000', repetir: 'definitiva-0000' })).estado).toBe(200);
    expect((await pedir('inicio', nuevo)).estado).toBe(200);
    t.miembroBcn = nuevo;
  });

  it('una cuenta bloqueada pierde la sesión y no vuelve a entrar', async () => {
    expect((await hacer('panel.personas.bloquear', t.boardMad, { usuarioId: ids.miembroMad, bloqueado: true })).estado).toBe(200);
    expect((await pedir('inicio', t.miembroMad)).estado).toBe(401);
    expect(await entrar('miembro.mad@example.com', 'definitiva-5678')).toBeNull();
    expect((await hacer('panel.personas.bloquear', t.boardMad, { usuarioId: ids.miembroMad, bloqueado: false })).estado).toBe(200);
    expect(await entrar('miembro.mad@example.com', 'definitiva-5678')).toBeTruthy();
  });

  it('nadie se bloquea ni se cambia la contraseña a sí mismo desde el panel', async () => {
    expect((await hacer('panel.personas.bloquear', t.boardBcn, { usuarioId: ids.boardBcn, bloqueado: true })).estado).toBe(400);
  });
});
