import { useState } from 'react';
import { Megaphone, Plus, Trash2 } from 'lucide-react';
import { avisoSchema, erroresPorCampo, type AvisoPanel, type EventoPanel } from '@bbyo/shared';
import { api, type Jefe } from '../api';
import { ESPANA, FiltroChapter, InsigniaAmbito, SelectorAmbito, aChapterId, ambitoInicial, chapterDe, deChapterId, gestiona, pasaFiltro } from '../comun';
import { AreaTexto, Boton, BotonIcono, CabeceraPagina, Campo, Confirmar, ErrorAccion, Estado, Selector, Vacio, Ventana } from '../ui';
import { fechaCorta, fechaHora, useAccion, useConsulta } from '../util';

export function Avisos({ jefe }: { jefe: Jefe }) {
  const consulta = useConsulta<AvisoPanel[]>('panel.avisos.lista');
  const [filtro, setFiltro] = useState('todos');
  const [nuevo, setNuevo] = useState(false);
  const [borrando, setBorrando] = useState<AvisoPanel | null>(null);
  const borrar = useAccion();
  const avisos = (consulta.datos ?? []).filter((a) => pasaFiltro(filtro, a.chapterId));

  return (
    <>
      <CabeceraPagina
        titulo="Avisos"
        texto="Mensajes cortos que llegan a la app de tu chapter o de toda España."
        derecha={
          <Boton onClick={() => setNuevo(true)}>
            <Plus size={18} aria-hidden /> Nuevo aviso
          </Boton>
        }
      />
      <div className="mb-5 empty:hidden">
        <FiltroChapter jefe={jefe} valor={filtro} onCambio={setFiltro} />
      </div>
      <Estado consulta={consulta}>
        {() =>
          avisos.length === 0 ? (
            <Vacio icono={<Megaphone size={26} aria-hidden />} titulo="No se ha enviado ningún aviso" texto="Úsalos para lo que no puede esperar: un cambio de hora, un recordatorio, una buena noticia." accion={<Boton onClick={() => setNuevo(true)}>Nuevo aviso</Boton>} />
          ) : (
            <ul className="flex flex-col gap-3">
              {avisos.map((a) => (
                <li key={a.id} className="flex gap-3 rounded-[28px] bg-white p-5 shadow-tarjeta">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
                      <InsigniaAmbito jefe={jefe} chapterId={a.chapterId} />
                      <span>
                        {fechaHora(a.fecha)}
                        {a.autor ? ` · ${a.autor}` : ''}
                      </span>
                    </div>
                    <p className="mt-2 text-[17px] font-extrabold tracking-[-0.02em] text-ink-title">{a.titulo}</p>
                    <p className="mt-1 text-[15px] leading-relaxed whitespace-pre-line text-ink-muted">{a.texto}</p>
                  </div>
                  {gestiona(jefe, a.chapterId) ? (
                    <BotonIcono etiqueta={`Borrar el aviso ${a.titulo}`} onClick={() => setBorrando(a)} className="hover:text-danger">
                      <Trash2 size={17} aria-hidden />
                    </BotonIcono>
                  ) : null}
                </li>
              ))}
            </ul>
          )
        }
      </Estado>

      {nuevo ? (
        <FormularioAviso
          jefe={jefe}
          onCerrar={() => setNuevo(false)}
          onEnviado={() => {
            setNuevo(false);
            void consulta.recargar();
          }}
        />
      ) : null}
      {borrando ? (
        <Confirmar
          titulo="¿Borrar este aviso?"
          texto={`«${borrando.titulo}» desaparecerá de la app de todo el mundo.`}
          accion="Borrar aviso"
          ocupado={borrar.ocupado}
          error={borrar.error}
          onCancelar={() => {
            borrar.limpiar();
            setBorrando(null);
          }}
          onConfirmar={async () => {
            if (await borrar.hacer(() => api.mutacion('panel.avisos.borrar', { id: borrando.id }))) {
              setBorrando(null);
              void consulta.recargar();
            }
          }}
        />
      ) : null}
    </>
  );
}

function FormularioAviso({ jefe, onCerrar, onEnviado }: { jefe: Jefe; onCerrar: () => void; onEnviado: () => void }) {
  const eventos = useConsulta<EventoPanel[]>('panel.eventos.lista');
  const [ambito, setAmbito] = useState(ambitoInicial(jefe));
  const [titulo, setTitulo] = useState('');
  const [texto, setTexto] = useState('');
  const [eventoId, setEventoId] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const accion = useAccion();
  const ahora = Date.now();
  const proximos = (eventos.datos ?? []).filter((e) => e.estado === 'publicado' && Date.parse(e.fin ?? e.inicio) >= ahora && (ambito === ESPANA ? true : deChapterId(e.chapterId) === ambito || e.chapterId === null)).sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
  const destino = ambito === ESPANA ? 'toda España' : (chapterDe(jefe, ambito)?.nombre ?? 'tu chapter');

  const enviar = async () => {
    const r = avisoSchema.safeParse({ chapterId: aChapterId(ambito), titulo, texto, eventoId: eventoId || null });
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    if (await accion.hacer(() => api.mutacion<{ id: string }>('panel.avisos.enviar', r.data))) onEnviado();
  };

  return (
    <Ventana
      titulo="Nuevo aviso"
      subtitulo="Llega al momento y no se puede editar después."
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="fantasma" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton cargando={accion.ocupado} onClick={() => void enviar()}>
            Enviar a {destino}
          </Boton>
        </>
      }
    >
      <ErrorAccion error={accion.error} />
      <SelectorAmbito
        jefe={jefe}
        etiqueta="¿A quién?"
        valor={ambito}
        onCambio={(a) => {
          setAmbito(a);
          setEventoId('');
        }}
        error={errores.chapterId}
      />
      <Campo etiqueta="Título" value={titulo} onChange={(e) => setTitulo(e.target.value)} error={errores.titulo} maxLength={100} placeholder="Cambio de hora del sábado" />
      <AreaTexto etiqueta="Mensaje" value={texto} onChange={(e) => setTexto(e.target.value)} error={errores.texto} maxLength={1200} rows={5} ayuda={`${texto.length} / 1200`} />
      <Selector etiqueta="Evento (opcional)" value={eventoId} onChange={(e) => setEventoId(e.target.value)} error={errores.eventoId} ayuda="El aviso llevará un botón para abrir ese evento.">
        <option value="">Sin evento</option>
        {proximos.map((e) => (
          <option key={e.id} value={e.id}>
            {e.titulo} · {fechaCorta(e.inicio)}
          </option>
        ))}
      </Selector>
    </Ventana>
  );
}
