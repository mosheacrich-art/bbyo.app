import { useMemo, useState } from 'react';
import { ExternalLink, FileText, FolderOpen, Link2, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { erroresPorCampo, recursoSchema, type RecursoPanel } from '@bbyo/shared';
import { api, type Jefe } from '../api';
import { FiltroChapter, InsigniaAmbito, SelectorAmbito, aChapterId, ambitoInicial, deChapterId, gestiona, pasaFiltro } from '../comun';
import { aceptar, mismoOrigen, subir } from '../subidas';
import { mensajeDe } from '../textos';
import { AreaTexto, Aviso, Barra, Boton, BotonIcono, CabeceraPagina, Campo, Confirmar, ErrorAccion, Estado, Insignia, Interruptor, Segmentos, TituloSeccion, Vacio, Ventana, ZonaArchivos } from '../ui';
import { tamano, useAccion, useConsulta } from '../util';

const CATEGORIAS = ['Programas', 'Plantillas', 'Guías', 'Formación', 'Logos y marca'];

export function Toolbox({ jefe }: { jefe: Jefe }) {
  const consulta = useConsulta<RecursoPanel[]>('panel.recursos.lista');
  const [filtro, setFiltro] = useState('todos');
  const [editando, setEditando] = useState<RecursoPanel | 'nuevo' | null>(null);
  const [borrando, setBorrando] = useState<RecursoPanel | null>(null);
  const borrar = useAccion();
  const abrir = useAccion();

  const grupos = useMemo(() => {
    const mapa = new Map<string, RecursoPanel[]>();
    for (const r of (consulta.datos ?? []).filter((x) => pasaFiltro(filtro, x.chapterId))) mapa.set(r.categoria, [...(mapa.get(r.categoria) ?? []), r]);
    return [...mapa.entries()].sort(([a], [b]) => a.localeCompare(b, 'es'));
  }, [consulta.datos, filtro]);
  const categorias = useMemo(() => [...new Set([...(consulta.datos ?? []).map((r) => r.categoria), ...CATEGORIAS])], [consulta.datos]);

  const ver = async (r: RecursoPanel) => {
    if (r.tipo === 'enlace' && r.url) return void window.open(r.url, '_blank', 'noopener,noreferrer');
    // La pestaña se abre ya (dentro del clic) para que el navegador no la bloquee; la URL firmada llega después.
    const pestana = window.open('', '_blank');
    const res = await abrir.hacer(() => api.consulta<{ url: string }>('panel.recursos.ver', { id: r.id }));
    if (res && pestana) pestana.location.href = mismoOrigen(res.url);
    else pestana?.close();
  };

  return (
    <>
      <CabeceraPagina
        titulo="Toolbox"
        texto="Documentos, plantillas y enlaces para preparar programas."
        derecha={
          <Boton onClick={() => setEditando('nuevo')}>
            <Plus size={18} aria-hidden /> Añadir recurso
          </Boton>
        }
      />
      <div className="mb-5 flex flex-col gap-3 empty:hidden">
        <FiltroChapter jefe={jefe} valor={filtro} onCambio={setFiltro} />
        <ErrorAccion error={abrir.error} />
      </div>
      <Estado consulta={consulta}>
        {() =>
          grupos.length === 0 ? (
            <Vacio icono={<FolderOpen size={26} aria-hidden />} titulo="El toolbox está vacío" texto="Sube el primer documento o pega un enlace." accion={<Boton onClick={() => setEditando('nuevo')}>Añadir recurso</Boton>} />
          ) : (
            <div className="flex flex-col gap-7">
              {grupos.map(([categoria, recursos]) => (
                <section key={categoria}>
                  <TituloSeccion>{categoria}</TituloSeccion>
                  <ul className="rounded-[28px] bg-white p-2 shadow-tarjeta">
                    {recursos.map((r, i) => {
                      const mio = gestiona(jefe, r.chapterId);
                      return (
                        <li key={r.id} className={`flex items-center gap-3 p-3 ${i > 0 ? 'border-t border-hairline' : ''}`}>
                          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-suave text-marca">{r.tipo === 'enlace' ? <Link2 size={20} aria-hidden /> : <FileText size={20} aria-hidden />}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[16px] font-bold text-ink">{r.titulo}</p>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-muted">
                              <InsigniaAmbito jefe={jefe} chapterId={r.chapterId} />
                              {r.soloBoards ? (
                                <Insignia tono="aviso">
                                  <Lock size={11} aria-hidden /> Solo boards
                                </Insignia>
                              ) : null}
                              <span className="truncate">{r.tipo === 'enlace' ? 'Enlace' : tamano(r.tamano) || 'Archivo'}{r.descripcion ? ` · ${r.descripcion}` : ''}</span>
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center">
                            <BotonIcono etiqueta={`Abrir ${r.titulo}`} onClick={() => void ver(r)}>
                              <ExternalLink size={17} aria-hidden />
                            </BotonIcono>
                            {mio ? (
                              <>
                                <BotonIcono etiqueta={`Editar ${r.titulo}`} onClick={() => setEditando(r)}>
                                  <Pencil size={17} aria-hidden />
                                </BotonIcono>
                                <BotonIcono etiqueta={`Borrar ${r.titulo}`} onClick={() => setBorrando(r)} className="hover:text-danger">
                                  <Trash2 size={17} aria-hidden />
                                </BotonIcono>
                              </>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )
        }
      </Estado>

      {editando ? (
        <FormularioRecurso
          jefe={jefe}
          recurso={editando === 'nuevo' ? null : editando}
          categorias={categorias}
          onCerrar={() => setEditando(null)}
          onGuardado={() => {
            setEditando(null);
            void consulta.recargar();
          }}
        />
      ) : null}
      {borrando ? (
        <Confirmar
          titulo="¿Borrar este recurso?"
          texto={`«${borrando.titulo}» dejará de estar en el toolbox${borrando.tipo === 'archivo' ? ' y el archivo se borrará' : ''}. No se puede deshacer.`}
          accion="Borrar"
          ocupado={borrar.ocupado}
          error={borrar.error}
          onCancelar={() => {
            borrar.limpiar();
            setBorrando(null);
          }}
          onConfirmar={async () => {
            if (await borrar.hacer(() => api.mutacion('panel.recursos.borrar', { id: borrando.id }))) {
              setBorrando(null);
              void consulta.recargar();
            }
          }}
        />
      ) : null}
    </>
  );
}

function FormularioRecurso({ jefe, recurso, categorias, onCerrar, onGuardado }: { jefe: Jefe; recurso: RecursoPanel | null; categorias: string[]; onCerrar: () => void; onGuardado: () => void }) {
  const [modo, setModo] = useState<'archivo' | 'enlace'>(recurso?.tipo ?? (jefe.almacen ? 'archivo' : 'enlace'));
  const [v, setV] = useState({
    titulo: recurso?.titulo ?? '',
    categoria: recurso?.categoria ?? '',
    descripcion: recurso?.descripcion ?? '',
    url: recurso?.tipo === 'enlace' ? (recurso.url ?? '') : '',
    ambito: recurso ? deChapterId(recurso.chapterId) : ambitoInicial(jefe),
    soloBoards: recurso?.soloBoards ?? false,
  });
  const [archivo, setArchivo] = useState<File | null>(null);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [progreso, setProgreso] = useState<number | null>(null);
  const [fallo, setFallo] = useState<unknown>(null);
  const [ocupado, setOcupado] = useState(false);
  const pon = <K extends keyof typeof v>(k: K, valor: (typeof v)[K]) => setV((a) => ({ ...a, [k]: valor }));
  // Al editar, si no se elige archivo ni se cambia el enlace, se deja lo que había.
  const conserva = !!recurso && recurso.tipo === modo;

  const guardar = async () => {
    const base = { id: recurso?.id, chapterId: aChapterId(v.ambito), categoria: v.categoria, titulo: v.titulo, descripcion: v.descripcion, soloBoards: v.soloBoards };
    if (modo === 'archivo' && !archivo && !conserva) return setErrores({ archivo: 'Elige el archivo que quieres subir.' });
    if (modo === 'enlace' && !v.url.trim()) return setErrores({ url: 'Pega el enlace.' });
    // Se valida antes de subir: no tiene sentido mandar 200 MB para luego fallar por el título.
    const previa = recursoSchema.safeParse({ ...base, ...(modo === 'enlace' ? { url: v.url } : {}), ...(modo === 'archivo' && !recurso ? { url: 'https://pendiente.invalid' } : {}) });
    if (!previa.success) return setErrores(erroresPorCampo(previa.error));
    setErrores({});
    setOcupado(true);
    setFallo(null);
    try {
      let clave: string | undefined;
      if (modo === 'archivo' && archivo) {
        setProgreso(0);
        clave = (await subir(archivo, 'recurso', setProgreso)).clave;
      }
      await api.mutacion<{ id: string }>('panel.recursos.guardar', { ...base, ...(clave ? { clave } : {}), ...(modo === 'enlace' ? { url: v.url.trim() } : {}) });
      onGuardado();
    } catch (e) {
      setFallo(e);
    } finally {
      setOcupado(false);
      setProgreso(null);
    }
  };

  return (
    <Ventana
      titulo={recurso ? 'Editar recurso' : 'Añadir al toolbox'}
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="fantasma" onClick={onCerrar} disabled={ocupado}>
            Cancelar
          </Boton>
          <Boton cargando={ocupado} onClick={() => void guardar()}>
            {recurso ? 'Guardar' : 'Añadir'}
          </Boton>
        </>
      }
    >
      {fallo ? <Aviso>{mensajeDe(fallo, 'recurso')}</Aviso> : null}
      <Segmentos
        etiqueta="Tipo de recurso"
        opciones={[
          { valor: 'archivo', texto: 'Archivo' },
          { valor: 'enlace', texto: 'Enlace' },
        ]}
        valor={modo}
        onCambio={setModo}
        className="w-full"
      />
      {modo === 'archivo' ? (
        <div className="flex flex-col gap-2">
          {archivo ? (
            <div className="flex items-center gap-3 rounded-3xl bg-canvas p-4">
              <FileText size={22} className="shrink-0 text-marca" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold text-ink">{archivo.name}</span>
                <span className="block text-[13px] text-ink-muted">{tamano(archivo.size)}</span>
              </span>
              {progreso === null ? (
                <Boton variante="fantasma" tamano="pequeno" onClick={() => setArchivo(null)}>
                  Quitar
                </Boton>
              ) : (
                <span className="text-[14px] font-bold text-marca" aria-live="polite">
                  {Math.round(progreso * 100)} %
                </span>
              )}
            </div>
          ) : (
            <ZonaArchivos
              aceptar={aceptar('recurso')}
              texto={conserva ? 'Cambiar el archivo' : 'Elegir archivo'}
              ayuda={conserva ? `Ahora: ${tamano(recurso?.tamano ?? null) || 'archivo subido'}. Si no eliges otro, se queda el que hay.` : 'PDF, Word, PowerPoint, Excel, imágenes, audio o vídeo. Hasta 200 MB.'}
              deshabilitado={!jefe.almacen}
              onArchivos={(a) => {
                setArchivo(a[0] ?? null);
                if (a[0] && !v.titulo) pon('titulo', a[0].name.replace(/\.[^.]+$/, '').slice(0, 140));
              }}
            />
          )}
          {progreso !== null ? <Barra valor={progreso} etiqueta="Subiendo el archivo" /> : null}
          {errores.archivo ? (
            <p role="alert" className="text-[13px] font-semibold text-danger">
              {errores.archivo}
            </p>
          ) : null}
        </div>
      ) : (
        <Campo etiqueta="Enlace" type="url" inputMode="url" value={v.url} onChange={(e) => pon('url', e.target.value)} error={errores.url} placeholder="https://…" />
      )}
      <Campo etiqueta="Título" value={v.titulo} onChange={(e) => pon('titulo', e.target.value)} error={errores.titulo} maxLength={140} />
      <Campo etiqueta="Categoría" list="categorias-toolbox" value={v.categoria} onChange={(e) => pon('categoria', e.target.value)} error={errores.categoria} maxLength={60} ayuda="Agrupa los recursos en la app. Elige una o escribe una nueva." />
      <datalist id="categorias-toolbox">
        {categorias.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <AreaTexto etiqueta="Descripción (opcional)" value={v.descripcion} onChange={(e) => pon('descripcion', e.target.value)} error={errores.descripcion} maxLength={600} rows={3} />
      <SelectorAmbito jefe={jefe} valor={v.ambito} onCambio={(a) => pon('ambito', a)} error={errores.chapterId} />
      <Interruptor activo={v.soloBoards} onCambio={(a) => pon('soloBoards', a)} etiqueta="Solo boards" ayuda="Los miembros no lo verán en su toolbox." />
    </Ventana>
  );
}
