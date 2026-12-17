import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import { erroresPorCampo, portadaTextosSchema, type PortadaPanel } from '@bbyo/shared';
import { api, type Jefe } from '../api';
import { aceptar, mismoOrigen, subir } from '../subidas';
import { mensajeDe } from '../textos';
import { AreaTexto, Aviso, Barra, Boton, BotonIcono, CabeceraPagina, Campo, ErrorAccion, Estado, Tarjeta, TituloSeccion, ZonaArchivos } from '../ui';
import { useAccion, useConsulta } from '../util';

type FotoPortada = PortadaPanel['fotos'][number];

export function Portada({ jefe }: { jefe: Jefe }) {
  const consulta = useConsulta<PortadaPanel>('panel.portada.ver');
  return (
    <>
      <CabeceraPagina titulo="Portada" texto="Lo primero que ve quien abre la app sin haber entrado: el lema y las fotos de fondo." />
      <Estado consulta={consulta}>{(p) => <Contenido jefe={jefe} portada={p} recargar={consulta.recargar} />}</Estado>
    </>
  );
}

function Contenido({ jefe, portada, recargar }: { jefe: Jefe; portada: PortadaPanel; recargar: () => Promise<void> }) {
  const [titulo, setTitulo] = useState(portada.titulo);
  const [subtitulo, setSubtitulo] = useState(portada.subtitulo);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardado, setGuardado] = useState(false);
  const textos = useAccion();
  const fotos = useAccion();
  const [progreso, setProgreso] = useState<number | null>(null);
  const [fallo, setFallo] = useState<unknown>(null);
  const ordenadas = [...portada.fotos].sort((a, b) => a.orden - b.orden);
  const cambiado = titulo !== portada.titulo || subtitulo !== portada.subtitulo;

  const guardarTextos = async () => {
    const r = portadaTextosSchema.safeParse({ titulo, subtitulo });
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    if (await textos.hacer(() => api.mutacion('panel.portada.textos', r.data))) {
      setGuardado(true);
      await recargar();
    }
  };

  const anadir = async (archivos: File[]) => {
    setFallo(null);
    try {
      for (const archivo of archivos) {
        setProgreso(0);
        const s = await subir(archivo, 'portada', setProgreso);
        await api.mutacion('panel.portada.anadirFoto', { clave: s.clave, pie: '' });
      }
    } catch (e) {
      setFallo(e);
    } finally {
      setProgreso(null);
      await recargar();
    }
  };

  /** Intercambia el orden de una foto con su vecina. */
  const mover = async (i: number, paso: -1 | 1) => {
    const a = ordenadas[i];
    const b = ordenadas[i + paso];
    if (!a || !b) return;
    await fotos.hacer(async () => {
      // Si dos fotos tuvieran el mismo orden, intercambiarlo no las movería: se usa la posición.
      await api.mutacion('panel.portada.editarFoto', { id: a.id, pie: a.pie, orden: a.orden === b.orden ? i + paso : b.orden });
      await api.mutacion('panel.portada.editarFoto', { id: b.id, pie: b.pie, orden: a.orden === b.orden ? i : a.orden });
    });
    await recargar();
  };

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1fr_300px]">
      <div className="flex flex-col gap-5">
        <Tarjeta className="flex flex-col gap-4">
          <TituloSeccion>Lema</TituloSeccion>
          <ErrorAccion error={textos.error} />
          <AreaTexto
            etiqueta="Título"
            value={titulo}
            onChange={(e) => {
              setTitulo(e.target.value);
              setGuardado(false);
            }}
            error={errores.titulo}
            maxLength={80}
            rows={2}
            ayuda="Corto y con fuerza. Un salto de línea parte el título en dos."
          />
          <Campo
            etiqueta="Subtítulo"
            value={subtitulo}
            onChange={(e) => {
              setSubtitulo(e.target.value);
              setGuardado(false);
            }}
            error={errores.subtitulo}
            maxLength={160}
          />
          <div className="flex items-center gap-3">
            <Boton cargando={textos.ocupado} disabled={!cambiado} onClick={() => void guardarTextos()}>
              Guardar lema
            </Boton>
            {guardado && !cambiado ? (
              <span role="status" className="aparece text-[14px] font-bold text-success">
                Guardado
              </span>
            ) : null}
          </div>
        </Tarjeta>

        <Tarjeta className="flex flex-col gap-4">
          <TituloSeccion>Fotos de fondo</TituloSeccion>
          <ErrorAccion error={fotos.error} />
          {fallo ? <Aviso>{mensajeDe(fallo, 'portada')}</Aviso> : null}
          {ordenadas.length === 0 ? <p className="text-[15px] text-ink-muted">Sin fotos, la portada usa el azul de BBYO. Sube tres o cuatro buenas: mejor verticales y con gente.</p> : null}
          <ul className="flex flex-col gap-3">
            {ordenadas.map((f, i) => (
              <FilaFoto key={f.id} foto={f} primera={i === 0} ultima={i === ordenadas.length - 1} ocupado={fotos.ocupado} onMover={(paso) => void mover(i, paso)} recargar={recargar} />
            ))}
          </ul>
          {progreso !== null ? (
            <div className="flex flex-col gap-2 rounded-3xl bg-canvas p-4" aria-live="polite">
              <p className="text-[14px] font-bold text-ink">Subiendo la foto…</p>
              <Barra valor={progreso} etiqueta="Progreso de la subida" />
            </div>
          ) : (
            <ZonaArchivos aceptar={aceptar('portada')} multiple texto="Añadir fotos" ayuda="JPG o PNG. Se reducen solas antes de subir." deshabilitado={!jefe.almacen} onArchivos={(a) => void anadir(a)} />
          )}
        </Tarjeta>
      </div>

      {/* Así se verá en el móvil */}
      <div className="lg:sticky lg:top-9">
        <p className="mb-2 text-[13px] font-semibold text-ink-muted">Así se ve en la app</p>
        <div className="relative mx-auto aspect-[9/17] w-full max-w-[300px] overflow-hidden rounded-[40px] bg-marca shadow-ventana">
          {ordenadas[0] ? <img src={mismoOrigen(ordenadas[0].url)} alt="" className="absolute inset-0 size-full object-cover" /> : null}
          <div className="absolute inset-0 bg-gradient-to-t from-marca-oscura via-marca-oscura/40 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-2 p-6 text-white">
            <p className="text-[30px] leading-[1.05] font-extrabold tracking-[-0.03em] whitespace-pre-line">{titulo || ' '}</p>
            <p className="text-[14px] leading-snug text-suave">{subtitulo}</p>
            <span className="mt-3 flex h-12 items-center justify-center rounded-full bg-white text-[15px] font-bold text-marca">Entrar</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function FilaFoto({ foto, primera, ultima, ocupado, onMover, recargar }: { foto: FotoPortada; primera: boolean; ultima: boolean; ocupado: boolean; onMover: (paso: -1 | 1) => void; recargar: () => Promise<void> }) {
  const [pie, setPie] = useState(foto.pie);
  const accion = useAccion();
  useEffect(() => setPie(foto.pie), [foto.pie]);

  const guardarPie = async () => {
    if (pie.trim() === foto.pie) return;
    await accion.hacer(() => api.mutacion('panel.portada.editarFoto', { id: foto.id, pie, orden: foto.orden }));
    await recargar();
  };
  const borrar = async () => {
    await accion.hacer(() => api.mutacion('panel.portada.borrarFoto', { id: foto.id }));
    await recargar();
  };

  return (
    <li className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <img src={mismoOrigen(foto.url)} alt="" loading="lazy" className="size-[72px] shrink-0 rounded-2xl bg-suave object-cover" />
        <div className="min-w-0 flex-1">
          <label className="sr-only" htmlFor={`pie-${foto.id}`}>
            Pie de foto
          </label>
          <input
            id={`pie-${foto.id}`}
            value={pie}
            maxLength={80}
            placeholder="Pie de foto (opcional)"
            onChange={(e) => setPie(e.target.value)}
            onBlur={() => void guardarPie()}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            className="h-11 w-full rounded-2xl bg-fill px-4 text-[15px] text-ink outline-none transition-[background-color,box-shadow] duration-150 placeholder:text-ink-muted/70 focus:bg-white focus:ring-2 focus:ring-marca"
          />
        </div>
        <div className="flex shrink-0 items-center">
          <BotonIcono etiqueta="Subir la foto un puesto" disabled={primera || ocupado} onClick={() => onMover(-1)}>
            <ArrowUp size={17} aria-hidden />
          </BotonIcono>
          <BotonIcono etiqueta="Bajar la foto un puesto" disabled={ultima || ocupado} onClick={() => onMover(1)}>
            <ArrowDown size={17} aria-hidden />
          </BotonIcono>
          <BotonIcono etiqueta="Borrar la foto" disabled={accion.ocupado} onClick={() => void borrar()} className="hover:text-danger">
            <Trash2 size={17} aria-hidden />
          </BotonIcono>
        </div>
      </div>
      <ErrorAccion error={accion.error} />
    </li>
  );
}
