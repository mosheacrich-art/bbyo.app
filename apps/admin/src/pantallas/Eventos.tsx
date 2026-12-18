import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ImagePlus, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { erroresPorCampo, eventoSchema, type Asistente, type Capa, type EstadoEvento, type EventoPanel } from '@bbyo/shared';
import { api, type Jefe } from '../api';
import { FiltroChapter, InsigniaAmbito, SelectorAmbito, gestiona, pasaFiltro } from '../comun';
import { aceptar, mismoOrigen, subir } from '../subidas';
import { CAPAS, ESTADOS, mensajeDe } from '../textos';
import { AreaTexto, Aviso, Barra, Boton, BotonIcono, CabeceraPagina, Campo, Cargando, Confirmar, ErrorAccion, Estado, Insignia, Interruptor, Segmentos, Selector, Vacio, Ventana, ZonaArchivos, type Tono } from '../ui';
import { aCampoFecha, deCampoFecha, diaMes, euros, fechaHora, useAccion, useConsulta } from '../util';

type Vista = 'proximos' | 'pasados' | 'borradores';
const VISTAS = [
  { valor: 'proximos', texto: 'Próximos' },
  { valor: 'pasados', texto: 'Pasados' },
  { valor: 'borradores', texto: 'Borradores' },
] as const;
const TONO_ESTADO: Record<EstadoEvento, Tono> = { borrador: 'aviso', publicado: 'exito', cancelado: 'peligro' };

export function Eventos({ jefe }: { jefe: Jefe }) {
  const consulta = useConsulta<EventoPanel[]>('panel.eventos.lista');
  const [vista, setVista] = useState<Vista>('proximos');
  const [filtro, setFiltro] = useState('todos');
  const [editando, setEditando] = useState<EventoPanel | 'nuevo' | null>(null);
  const [asistentes, setAsistentes] = useState<EventoPanel | null>(null);
  const [borrando, setBorrando] = useState<EventoPanel | null>(null);
  const borrar = useAccion();

  const lista = useMemo(() => {
    const ahora = Date.now();
    const todos = (consulta.datos ?? []).filter((e) => pasaFiltro(filtro, e.chapterId));
    if (vista === 'borradores') return todos.filter((e) => e.estado === 'borrador');
    const conFecha = todos.filter((e) => e.estado !== 'borrador');
    const fin = (e: EventoPanel) => Date.parse(e.fin ?? e.inicio);
    return vista === 'proximos' ? conFecha.filter((e) => fin(e) >= ahora).sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio)) : conFecha.filter((e) => fin(e) < ahora).sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio));
  }, [consulta.datos, vista, filtro]);

  return (
    <>
      <CabeceraPagina
        titulo="Eventos"
        texto="Lo que publiques aquí aparece en el calendario de la app."
        derecha={
          <Boton onClick={() => setEditando('nuevo')}>
            <Plus size={18} aria-hidden /> Nuevo evento
          </Boton>
        }
      />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmentos etiqueta="Qué eventos ver" opciones={VISTAS} valor={vista} onCambio={setVista} className="max-sm:w-full" />
        <FiltroChapter jefe={jefe} valor={filtro} onCambio={setFiltro} />
      </div>
      <Estado consulta={consulta}>
        {() =>
          lista.length === 0 ? (
            <Vacio
              icono={<CalendarDays size={26} aria-hidden />}
              titulo={vista === 'borradores' ? 'No hay borradores' : vista === 'pasados' ? 'Todavía no hay eventos pasados' : 'No hay eventos próximos'}
              texto={vista === 'proximos' ? 'Crea uno y ponle cartel: es lo primero que se ve en la app.' : undefined}
              accion={vista === 'proximos' ? <Boton onClick={() => setEditando('nuevo')}>Nuevo evento</Boton> : undefined}
            />
          ) : (
            <ul key={`${vista}${filtro}`} className="llega grid grid-cols-1 gap-3 lg:grid-cols-2">
              {lista.map((e) => {
                const f = diaMes(e.inicio);
                const mio = gestiona(jefe, e.chapterId);
                return (
                  <li key={e.id} className="flex min-w-0 gap-4 rounded-[28px] bg-white p-3 shadow-tarjeta">
                    <div className="relative size-[104px] shrink-0 overflow-hidden rounded-[20px] bg-suave">
                      {e.flyer ? (
                        <img src={mismoOrigen(e.flyer)} alt="" loading="lazy" className="size-full object-cover" />
                      ) : (
                        <div className="flex size-full flex-col items-center justify-center leading-none text-marca">
                          <span className="text-[12px] font-bold">{f.mes}</span>
                          <span className="text-[34px] font-extrabold tracking-[-0.03em]">{f.dia}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col py-1 pr-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Insignia tono={TONO_ESTADO[e.estado]}>{ESTADOS[e.estado]}</Insignia>
                        <InsigniaAmbito jefe={jefe} chapterId={e.chapterId} />
                        {e.capa === 'global' ? <Insignia tono="acento">Internacional</Insignia> : null}
                        {e.abierto ? <Insignia tono="lox">Abierto a todos</Insignia> : <Insignia>Solo miembros</Insignia>}
                      </div>
                      <p className="mt-1.5 truncate text-[17px] font-extrabold tracking-[-0.02em] text-ink-title">{e.titulo}</p>
                      <p className="truncate text-[14px] text-ink-muted">
                        {fechaHora(e.inicio)}
                        {e.lugar ? ` · ${e.lugar}` : ''}
                      </p>
                      <div className="mt-auto flex items-center justify-between gap-2 pt-1.5">
                        <p className="truncate text-[13px] font-semibold text-ink-muted">
                          {euros(e.precioCentimos)} · {e.inscritos}
                          {e.plazas ? ` / ${e.plazas}` : ''} apuntados
                        </p>
                        <div className="flex shrink-0 items-center">
                          <BotonIcono etiqueta={`Asistentes de ${e.titulo}`} onClick={() => setAsistentes(e)}>
                            <Users size={18} aria-hidden />
                          </BotonIcono>
                          {mio ? (
                            <>
                              <BotonIcono etiqueta={`Editar ${e.titulo}`} onClick={() => setEditando(e)}>
                                <Pencil size={17} aria-hidden />
                              </BotonIcono>
                              <BotonIcono etiqueta={`Borrar ${e.titulo}`} onClick={() => setBorrando(e)} className="hover:text-danger">
                                <Trash2 size={17} aria-hidden />
                              </BotonIcono>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        }
      </Estado>

      {editando ? (
        <FormularioEvento
          jefe={jefe}
          evento={editando === 'nuevo' ? null : editando}
          onCerrar={() => setEditando(null)}
          onGuardado={(estado) => {
            setEditando(null);
            if (estado === 'borrador') setVista('borradores');
            void consulta.recargar();
          }}
        />
      ) : null}
      {asistentes ? <VentanaAsistentes evento={asistentes} puedeMarcar={gestiona(jefe, asistentes.chapterId)} onCerrar={() => setAsistentes(null)} /> : null}
      {borrando ? (
        <Confirmar
          titulo="¿Borrar este evento?"
          texto={`«${borrando.titulo}» desaparecerá de la app junto con su cartel y sus ${borrando.inscritos} inscripciones. No se puede deshacer. Si solo se suspende, mejor márcalo como cancelado.`}
          accion="Borrar evento"
          ocupado={borrar.ocupado}
          error={borrar.error}
          onCancelar={() => {
            borrar.limpiar();
            setBorrando(null);
          }}
          onConfirmar={async () => {
            if (await borrar.hacer(() => api.mutacion('panel.eventos.borrar', { id: borrando.id }))) {
              setBorrando(null);
              void consulta.recargar();
            }
          }}
        />
      ) : null}
    </>
  );
}

type Cartel = { tipo: 'igual' } | { tipo: 'quitar' } | { tipo: 'nuevo'; archivo: File; vista: string };

function FormularioEvento({ jefe, evento, onCerrar, onGuardado }: { jefe: Jefe; evento: EventoPanel | null; onCerrar: () => void; onGuardado: (estado: EstadoEvento) => void }) {
  const nacional = jefe.ambito.nacional;
  const [v, setV] = useState({
    capa: (evento?.capa ?? (nacional ? 'regional' : 'local')) as Capa,
    chapter: evento?.chapterId ?? jefe.ambito.chapterId ?? jefe.chapters[0]?.id ?? '',
    titulo: evento?.titulo ?? '',
    descripcion: evento?.descripcion ?? '',
    inicio: aCampoFecha(evento?.inicio ?? null),
    fin: aCampoFecha(evento?.fin ?? null),
    lugar: evento?.lugar ?? '',
    precio: evento && evento.precioCentimos > 0 ? (evento.precioCentimos / 100).toFixed(2).replace('.', ',') : '',
    plazas: evento?.plazas ? String(evento.plazas) : '',
    abierto: evento?.abierto ?? false,
    estado: (evento?.estado ?? 'publicado') as EstadoEvento,
  });
  const [cartel, setCartel] = useState<Cartel>({ tipo: 'igual' });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [progreso, setProgreso] = useState<number | null>(null);
  const [fallo, setFallo] = useState<unknown>(null);
  const [ocupado, setOcupado] = useState(false);
  const pon = <K extends keyof typeof v>(k: K, valor: (typeof v)[K]) => setV((a) => ({ ...a, [k]: valor }));

  // La vista previa es una URL del navegador: se libera al cambiar de cartel o cerrar.
  const vista = cartel.tipo === 'nuevo' ? cartel.vista : null;
  useEffect(() => () => void (vista && URL.revokeObjectURL(vista)), [vista]);

  const imagen = cartel.tipo === 'nuevo' ? cartel.vista : cartel.tipo === 'igual' && evento?.flyer ? mismoOrigen(evento.flyer) : null;

  const guardar = async () => {
    const propios: Record<string, string> = {};
    const precio = v.precio.trim() === '' ? 0 : Number(v.precio.trim().replace(',', '.'));
    if (!Number.isFinite(precio) || precio < 0) propios.precio = 'Escribe un precio en euros, por ejemplo 12,50.';
    const plazas = v.plazas.trim() === '' ? null : Number(v.plazas);
    if (plazas !== null && (!Number.isInteger(plazas) || plazas <= 0)) propios.plazas = 'Escribe un número de plazas, o déjalo vacío si no hay límite.';
    const inicio = deCampoFecha(v.inicio);
    if (!inicio) propios.inicio = 'Elige el día y la hora.';
    const r = eventoSchema.safeParse({
      id: evento?.id,
      capa: v.capa,
      chapterId: v.capa === 'local' ? v.chapter || null : null,
      titulo: v.titulo,
      descripcion: v.descripcion,
      inicio: inicio ?? '',
      fin: deCampoFecha(v.fin),
      lugar: v.lugar,
      precioCentimos: Number.isFinite(precio) ? Math.round(precio * 100) : 0,
      plazas: propios.plazas ? null : plazas,
      abierto: v.abierto,
      estado: v.estado,
    });
    const todos = { ...(r.success ? {} : erroresPorCampo(r.error)), ...propios };
    setErrores(todos);
    if (!r.success || Object.keys(todos).length > 0) return;

    setOcupado(true);
    setFallo(null);
    try {
      let flyerClave: string | null | undefined;
      if (cartel.tipo === 'quitar') flyerClave = null;
      if (cartel.tipo === 'nuevo') {
        setProgreso(0);
        flyerClave = (await subir(cartel.archivo, 'flyer', setProgreso)).clave;
      }
      await api.mutacion<{ id: string }>('panel.eventos.guardar', { ...r.data, ...(flyerClave !== undefined ? { flyerClave } : {}) });
      onGuardado(v.estado);
    } catch (e) {
      setFallo(e);
    } finally {
      setOcupado(false);
      setProgreso(null);
    }
  };

  return (
    <Ventana
      ancho="ancho"
      titulo={evento ? 'Editar evento' : 'Nuevo evento'}
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="fantasma" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton cargando={ocupado} onClick={() => void guardar()}>
            {v.estado === 'borrador' ? 'Guardar borrador' : evento ? 'Guardar cambios' : 'Publicar evento'}
          </Boton>
        </>
      }
    >
      {fallo ? <Aviso>{mensajeDe(fallo, 'flyer')}</Aviso> : null}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-[220px_1fr]">
        <div className="flex flex-col gap-2">
          <p className="text-[13px] font-semibold text-ink-muted">Cartel</p>
          {imagen ? (
            <>
              <div className="overflow-hidden rounded-3xl bg-suave">
                <img src={imagen} alt="Vista previa del cartel" className="aspect-[4/5] w-full object-cover" />
              </div>
              {progreso !== null ? <Barra valor={progreso} etiqueta="Subiendo el cartel" /> : null}
              <Boton variante="peligro" tamano="pequeno" disabled={ocupado} onClick={() => setCartel(evento?.flyer ? { tipo: 'quitar' } : { tipo: 'igual' })}>
                <Trash2 size={15} aria-hidden /> Quitar cartel
              </Boton>
            </>
          ) : null}
          <ZonaArchivos
            aceptar={aceptar('flyer')}
            texto={imagen ? 'Cambiar cartel' : 'Subir cartel'}
            ayuda={imagen ? undefined : 'JPG o PNG. Arrástralo aquí o tócalo para elegirlo.'}
            deshabilitado={ocupado || !jefe.almacen}
            onArchivos={(a) => a[0] && setCartel({ tipo: 'nuevo', archivo: a[0], vista: URL.createObjectURL(a[0]) })}
          />
          {!imagen ? (
            <p className="flex items-center gap-1.5 text-[13px] text-ink-muted">
              <ImagePlus size={15} aria-hidden /> Sin cartel se verá la fecha en grande.
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-4">
          <Campo etiqueta="Título" value={v.titulo} onChange={(e) => pon('titulo', e.target.value)} error={errores.titulo} maxLength={120} />
          {nacional ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Selector etiqueta="¿De quién es?" value={v.capa} onChange={(e) => pon('capa', e.target.value as Capa)} error={errores.capa}>
                <option value="local">{CAPAS.local}</option>
                <option value="regional">{CAPAS.regional}</option>
                <option value="global">{CAPAS.global}</option>
              </Selector>
              {v.capa === 'local' ? <SelectorAmbito jefe={jefe} etiqueta="Chapter" conEspana={false} valor={v.chapter} onCambio={(c) => pon('chapter', c)} error={errores.chapterId} /> : null}
            </div>
          ) : (
            <p className="text-[14px] text-ink-muted">
              Evento de <strong className="text-ink">{jefe.chapter?.nombre ?? 'tu chapter'}</strong>.
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo etiqueta="Empieza" type="datetime-local" value={v.inicio} onChange={(e) => pon('inicio', e.target.value)} error={errores.inicio} />
            <Campo etiqueta="Termina (opcional)" type="datetime-local" value={v.fin} min={v.inicio || undefined} onChange={(e) => pon('fin', e.target.value)} error={errores.fin} />
          </div>
          <Campo etiqueta="Lugar" value={v.lugar} onChange={(e) => pon('lugar', e.target.value)} error={errores.lugar} maxLength={200} placeholder="Dónde quedáis" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Campo etiqueta="Precio (€)" inputMode="decimal" value={v.precio} onChange={(e) => pon('precio', e.target.value)} error={errores.precio ?? errores.precioCentimos} placeholder="Vacío = gratis" />
            <Campo etiqueta="Plazas" inputMode="numeric" value={v.plazas} onChange={(e) => pon('plazas', e.target.value)} error={errores.plazas} placeholder="Vacío = sin límite" />
          </div>
          <AreaTexto etiqueta="Descripción" value={v.descripcion} onChange={(e) => pon('descripcion', e.target.value)} error={errores.descripcion} maxLength={4000} rows={5} />
          <Interruptor activo={v.abierto} onCambio={(a) => pon('abierto', a)} etiqueta="Abierto a quien no es miembro" ayuda="Puede apuntarse cualquiera con cuenta aceptada. Sin marcar es solo para miembros: los demás lo ven con candado, sin el lugar y sin poder apuntarse." />
          <div className="flex flex-col gap-1.5">
            <p className="text-[13px] font-semibold text-ink-muted">Estado</p>
            <Segmentos
              etiqueta="Estado del evento"
              opciones={[
                { valor: 'borrador', texto: ESTADOS.borrador },
                { valor: 'publicado', texto: ESTADOS.publicado },
                { valor: 'cancelado', texto: ESTADOS.cancelado },
              ]}
              valor={v.estado}
              onCambio={(e) => pon('estado', e)}
            />
            <p className="text-[13px] text-ink-muted">{v.estado === 'borrador' ? 'Solo lo veis los jefes.' : v.estado === 'publicado' ? 'Lo ve todo el mundo al que le toca.' : 'Sigue en la app, marcado como cancelado.'}</p>
          </div>
        </div>
      </div>
    </Ventana>
  );
}

function VentanaAsistentes({ evento, puedeMarcar, onCerrar }: { evento: EventoPanel; puedeMarcar: boolean; onCerrar: () => void }) {
  const consulta = useConsulta<Asistente[]>('panel.eventos.asistentes', { id: evento.id });
  const accion = useAccion();
  const [marcando, setMarcando] = useState<string | null>(null);
  const confirmados = (consulta.datos ?? []).filter((a) => a.estado === 'confirmada');
  const cancelados = (consulta.datos ?? []).filter((a) => a.estado === 'cancelada');
  const llegados = confirmados.filter((a) => a.llegada).length;

  const marcar = async (a: Asistente) => {
    setMarcando(a.inscripcionId);
    await accion.hacer(() => api.mutacion('panel.eventos.llegada', { inscripcionId: a.inscripcionId, llegada: !a.llegada }));
    await consulta.recargar();
    setMarcando(null);
  };

  return (
    <Ventana titulo="Asistentes" subtitulo={`${evento.titulo} · ${fechaHora(evento.inicio)}`} onCerrar={onCerrar}>
      <ErrorAccion error={accion.error} />
      {consulta.datos === null ? (
        consulta.cargando ? (
          <Cargando />
        ) : (
          <Aviso>{mensajeDe(consulta.error)}</Aviso>
        )
      ) : confirmados.length === 0 && cancelados.length === 0 ? (
        <p className="py-10 text-center text-[15px] text-ink-muted">Todavía no se ha apuntado nadie.</p>
      ) : (
        <>
          <p className="text-[14px] font-semibold text-ink-muted" aria-live="polite">
            {confirmados.length} {confirmados.length === 1 ? 'apuntado' : 'apuntados'}
            {evento.plazas ? ` de ${evento.plazas}` : ''} · {llegados} {llegados === 1 ? 'ha llegado' : 'han llegado'}
          </p>
          <ul className="flex flex-col">
            {confirmados.map((a, i) => (
              <li key={a.inscripcionId} className={`flex min-h-14 items-center gap-3 py-2 ${i > 0 ? 'border-t border-hairline' : ''}`}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-bold text-ink">{a.nombre}</span>
                  <span className="block truncate text-[13px] text-ink-muted">{a.email}</span>
                </span>
                {puedeMarcar ? (
                  <Boton variante={a.llegada ? 'principal' : 'secundario'} tamano="pequeno" aria-pressed={!!a.llegada} cargando={marcando === a.inscripcionId} onClick={() => void marcar(a)}>
                    {a.llegada ? 'Ha llegado' : 'Marcar llegada'}
                  </Boton>
                ) : a.llegada ? (
                  <Insignia tono="exito">Ha llegado</Insignia>
                ) : null}
              </li>
            ))}
          </ul>
          {cancelados.length > 0 ? (
            <p className="text-[13px] text-ink-muted">
              Se borraron: {cancelados.map((a) => a.nombre).join(', ')}.
            </p>
          ) : null}
        </>
      )}
    </Ventana>
  );
}
