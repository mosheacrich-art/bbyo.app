import { useState } from 'react';
import { Check, Images, Pencil, Plus, Trash2, X } from 'lucide-react';
import { albumSchema, erroresPorCampo, type AlbumPanel, type EventoPanel } from '@bbyo/shared';
import { api, type Jefe } from '../api';
import { FiltroChapter, InsigniaAmbito, SelectorAmbito, aChapterId, ambitoInicial, deChapterId, gestiona, pasaFiltro } from '../comun';
import { ErrorSubida, aceptar, mismoOrigen, subir } from '../subidas';
import { mensajeDe } from '../textos';
import { Aviso, Barra, Boton, BotonIcono, CabeceraPagina, Campo, Confirmar, ErrorAccion, Estado, Insignia, Selector, Vacio, Ventana, ZonaArchivos } from '../ui';
import { fechaCorta, useAccion, useConsulta } from '../util';

type FotoAlbum = AlbumPanel['fotos'][number];

export function Fotos({ jefe }: { jefe: Jefe }) {
  const consulta = useConsulta<AlbumPanel[]>('panel.albumes.lista');
  const [filtro, setFiltro] = useState('todos');
  const [editando, setEditando] = useState<AlbumPanel | 'nuevo' | null>(null);
  const [borrando, setBorrando] = useState<AlbumPanel | null>(null);
  const borrar = useAccion();
  const albumes = (consulta.datos ?? []).filter((a) => pasaFiltro(filtro, a.chapterId));

  return (
    <>
      <CabeceraPagina
        titulo="Fotos"
        texto="Álbumes de cada evento. Solo se ven en la app las fotos publicadas."
        derecha={
          <Boton onClick={() => setEditando('nuevo')}>
            <Plus size={18} aria-hidden /> Nuevo álbum
          </Boton>
        }
      />
      <div className="mb-5 empty:hidden">
        <FiltroChapter jefe={jefe} valor={filtro} onCambio={setFiltro} />
      </div>
      <Estado consulta={consulta}>
        {() =>
          albumes.length === 0 ? (
            <Vacio icono={<Images size={26} aria-hidden />} titulo="Todavía no hay álbumes" texto="Crea uno y sube de golpe todas las fotos del evento." accion={<Boton onClick={() => setEditando('nuevo')}>Nuevo álbum</Boton>} />
          ) : (
            <div className="flex flex-col gap-4">
              {albumes.map((a) => (
                <TarjetaAlbum key={a.id} jefe={jefe} album={a} recargar={consulta.recargar} onEditar={() => setEditando(a)} onBorrar={() => setBorrando(a)} />
              ))}
            </div>
          )
        }
      </Estado>

      {editando ? (
        <FormularioAlbum
          jefe={jefe}
          album={editando === 'nuevo' ? null : editando}
          onCerrar={() => setEditando(null)}
          onGuardado={() => {
            setEditando(null);
            void consulta.recargar();
          }}
        />
      ) : null}
      {borrando ? (
        <Confirmar
          titulo="¿Borrar este álbum?"
          texto={`Se borrará «${borrando.titulo}» con sus ${borrando.fotos.length} fotos. No se puede deshacer.`}
          accion="Borrar álbum"
          ocupado={borrar.ocupado}
          error={borrar.error}
          onCancelar={() => {
            borrar.limpiar();
            setBorrando(null);
          }}
          onConfirmar={async () => {
            if (await borrar.hacer(() => api.mutacion('panel.albumes.borrar', { id: borrando.id }))) {
              setBorrando(null);
              void consulta.recargar();
            }
          }}
        />
      ) : null}
    </>
  );
}

function TarjetaAlbum({ jefe, album, recargar, onEditar, onBorrar }: { jefe: Jefe; album: AlbumPanel; recargar: () => Promise<void>; onEditar: () => void; onBorrar: () => void }) {
  const mio = gestiona(jefe, album.chapterId);
  const [subida, setSubida] = useState<{ hechas: number; total: number; fraccion: number } | null>(null);
  const [fallos, setFallos] = useState<string[]>([]);
  const accion = useAccion();
  const pendientes = album.fotos.filter((f) => f.estado === 'pendiente').length;

  const subirFotos = async (archivos: File[]) => {
    setFallos([]);
    accion.limpiar();
    const errores: string[] = [];
    const subidas: { clave: string; ancho: number | null; alto: number | null }[] = [];
    for (const [i, archivo] of archivos.entries()) {
      setSubida({ hechas: i, total: archivos.length, fraccion: 0 });
      try {
        const s = await subir(archivo, 'foto', (fraccion) => setSubida({ hechas: i, total: archivos.length, fraccion }));
        subidas.push({ clave: s.clave, ancho: s.ancho, alto: s.alto });
      } catch (e) {
        errores.push(mensajeDe(e, 'foto'));
        // Sin almacén o sin permiso, las demás fallarán igual.
        if (!(e instanceof ErrorSubida)) break;
      }
    }
    // La API admite 50 fotos por llamada.
    for (let i = 0; i < subidas.length; i += 50) {
      const lote = subidas.slice(i, i + 50);
      const ok = await accion.hacer(() => api.mutacion('panel.albumes.anadirFotos', { albumId: album.id, fotos: lote }));
      if (!ok) break;
    }
    setSubida(null);
    setFallos([...new Set(errores)]);
    await recargar();
  };

  const moderar = async (f: FotoAlbum, estado: 'publicada' | 'rechazada') => {
    await accion.hacer(() => api.mutacion('panel.albumes.moderarFoto', { id: f.id, estado }));
    await recargar();
  };
  const borrarFoto = async (f: FotoAlbum) => {
    await accion.hacer(() => api.mutacion('panel.albumes.borrarFoto', { id: f.id }));
    await recargar();
  };

  return (
    <section className="rounded-[28px] bg-white p-5 shadow-tarjeta md:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-[20px] font-extrabold tracking-[-0.02em] text-ink-title">{album.titulo}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-muted">
            <InsigniaAmbito jefe={jefe} chapterId={album.chapterId} />
            <span>
              {fechaCorta(album.fecha)} · {album.fotos.length} {album.fotos.length === 1 ? 'foto' : 'fotos'}
            </span>
            {pendientes > 0 ? <Insignia tono="lox">{pendientes} por revisar</Insignia> : null}
          </div>
        </div>
        {mio ? (
          <div className="flex items-center">
            <BotonIcono etiqueta={`Editar el álbum ${album.titulo}`} onClick={onEditar}>
              <Pencil size={17} aria-hidden />
            </BotonIcono>
            <BotonIcono etiqueta={`Borrar el álbum ${album.titulo}`} onClick={onBorrar} className="hover:text-danger">
              <Trash2 size={17} aria-hidden />
            </BotonIcono>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-3">
        <ErrorAccion error={accion.error} />
        {fallos.map((f) => (
          <Aviso key={f}>{f}</Aviso>
        ))}
        {album.fotos.length > 0 ? (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {album.fotos.map((f) => (
              <li key={f.id} className="group relative aspect-square overflow-hidden rounded-2xl bg-suave">
                <img src={mismoOrigen(f.url)} alt="" loading="lazy" className={`size-full object-cover transition-opacity duration-200 ${f.estado === 'rechazada' ? 'opacity-35' : ''}`} />
                {f.estado !== 'publicada' ? (
                  <span className="absolute top-1.5 left-1.5">
                    <Insignia tono={f.estado === 'pendiente' ? 'lox' : 'peligro'}>{f.estado === 'pendiente' ? 'Por revisar' : 'Oculta'}</Insignia>
                  </span>
                ) : null}
                {mio ? (
                  <div className="absolute inset-x-1.5 bottom-1.5 flex justify-end gap-1 opacity-100 transition-opacity duration-150 md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                    {f.estado !== 'publicada' ? (
                      <BotonIcono etiqueta="Publicar la foto" onClick={() => void moderar(f, 'publicada')} className="bg-white text-success shadow-tarjeta hover:bg-success-soft max-md:size-9">
                        <Check size={17} aria-hidden />
                      </BotonIcono>
                    ) : null}
                    {f.estado !== 'rechazada' ? (
                      <BotonIcono etiqueta="Ocultar la foto" onClick={() => void moderar(f, 'rechazada')} className="bg-white text-ink shadow-tarjeta max-md:size-9">
                        <X size={17} aria-hidden />
                      </BotonIcono>
                    ) : null}
                    <BotonIcono etiqueta="Borrar la foto" onClick={() => void borrarFoto(f)} className="bg-white text-danger shadow-tarjeta hover:bg-danger-soft max-md:size-9">
                      <Trash2 size={16} aria-hidden />
                    </BotonIcono>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {mio ? (
          subida ? (
            <div className="flex flex-col gap-2 rounded-3xl bg-canvas p-4" aria-live="polite">
              <p className="text-[14px] font-bold text-ink">
                Subiendo foto {subida.hechas + 1} de {subida.total}…
              </p>
              <Barra valor={(subida.hechas + subida.fraccion) / subida.total} etiqueta="Progreso de la subida" />
            </div>
          ) : (
            <ZonaArchivos aceptar={aceptar('foto')} multiple texto="Añadir fotos" ayuda="Elige varias a la vez o arrástralas aquí. Se reducen solas antes de subir." deshabilitado={!jefe.almacen} onArchivos={(a) => void subirFotos(a)} />
          )
        ) : null}
      </div>
    </section>
  );
}

function FormularioAlbum({ jefe, album, onCerrar, onGuardado }: { jefe: Jefe; album: AlbumPanel | null; onCerrar: () => void; onGuardado: () => void }) {
  const eventos = useConsulta<EventoPanel[]>('panel.eventos.lista');
  const [titulo, setTitulo] = useState(album?.titulo ?? '');
  const [ambito, setAmbito] = useState(album ? deChapterId(album.chapterId) : ambitoInicial(jefe));
  const [eventoId, setEventoId] = useState(album?.eventoId ?? '');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const accion = useAccion();
  const delAmbito = (eventos.datos ?? []).filter((e) => deChapterId(e.chapterId) === ambito).sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio));

  const guardar = async () => {
    const r = albumSchema.safeParse({ id: album?.id, chapterId: aChapterId(ambito), titulo, eventoId: eventoId || null });
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    if (await accion.hacer(() => api.mutacion<{ id: string }>('panel.albumes.guardar', r.data))) onGuardado();
  };

  return (
    <Ventana
      titulo={album ? 'Editar álbum' : 'Nuevo álbum'}
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="fantasma" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton cargando={accion.ocupado} onClick={() => void guardar()}>
            {album ? 'Guardar' : 'Crear álbum'}
          </Boton>
        </>
      }
    >
      <ErrorAccion error={accion.error} />
      <Campo etiqueta="Título" value={titulo} onChange={(e) => setTitulo(e.target.value)} error={errores.titulo} maxLength={120} placeholder="Shabatón de invierno" />
      <SelectorAmbito
        jefe={jefe}
        valor={ambito}
        onCambio={(a) => {
          setAmbito(a);
          setEventoId('');
        }}
        error={errores.chapterId}
      />
      <Selector etiqueta="Evento (opcional)" value={eventoId} onChange={(e) => setEventoId(e.target.value)} error={errores.eventoId} ayuda="Si lo enlazas, las fotos salen también en la ficha del evento.">
        <option value="">Sin evento</option>
        {delAmbito.map((e) => (
          <option key={e.id} value={e.id}>
            {e.titulo} · {fechaCorta(e.inicio)}
          </option>
        ))}
      </Selector>
    </Ventana>
  );
}
