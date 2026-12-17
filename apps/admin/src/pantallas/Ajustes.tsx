import { useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { chapterSchema, enlaceSchema, erroresPorCampo, type Chapter } from '@bbyo/shared';
import { colors } from '@bbyo/theme';
import { api, type Jefe } from '../api';
import { Boton, BotonIcono, CabeceraPagina, Campo, Confirmar, ErrorAccion, Estado, Punto, Tarjeta, TituloSeccion, Ventana } from '../ui';
import { useAccion, useConsulta } from '../util';

type EnlaceFila = { id: string; titulo: string; url: string; nota: string; orden: number };

export function Ajustes({ jefe, alCambiarChapters }: { jefe: Jefe; alCambiarChapters: () => Promise<void> }) {
  const enlaces = useConsulta<EnlaceFila[]>('panel.enlaces.lista');
  const [chapter, setChapter] = useState<Chapter | 'nuevo' | null>(null);
  const [enlace, setEnlace] = useState<EnlaceFila | 'nuevo' | null>(null);
  const [borrando, setBorrando] = useState<EnlaceFila | null>(null);
  const borrar = useAccion();

  return (
    <>
      <CabeceraPagina titulo="Ajustes" texto="Los chapters de BBYO España y los enlaces de interés que salen en la app." />
      <div className="flex flex-col gap-5">
        <Tarjeta>
          <TituloSeccion
            accion={
              jefe.ambito.staff ? (
                <Boton variante="secundario" tamano="pequeno" onClick={() => setChapter('nuevo')}>
                  <Plus size={16} aria-hidden /> Nuevo chapter
                </Boton>
              ) : undefined
            }
          >
            Chapters
          </TituloSeccion>
          <ul>
            {jefe.chapters.map((c, i) => (
              <li key={c.id} className={`flex min-h-14 items-center gap-3 py-2 ${i > 0 ? 'border-t border-hairline' : ''}`}>
                <Punto color={c.color} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-bold text-ink">{c.nombre}</span>
                  <span className="block truncate text-[13px] text-ink-muted">{c.ciudad}</span>
                </span>
                {jefe.ambito.staff ? (
                  <BotonIcono etiqueta={`Editar ${c.nombre}`} onClick={() => setChapter(c)}>
                    <Pencil size={17} aria-hidden />
                  </BotonIcono>
                ) : null}
              </li>
            ))}
          </ul>
          {!jefe.ambito.staff ? <p className="mt-3 text-[13px] text-ink-muted">Solo el staff puede crear o cambiar chapters.</p> : null}
        </Tarjeta>

        <Tarjeta>
          <TituloSeccion
            accion={
              <Boton variante="secundario" tamano="pequeno" onClick={() => setEnlace('nuevo')}>
                <Plus size={16} aria-hidden /> Nuevo enlace
              </Boton>
            }
          >
            Enlaces de interés
          </TituloSeccion>
          <Estado consulta={enlaces}>
            {(lista) =>
              lista.length === 0 ? (
                <p className="text-[15px] text-ink-muted">Todavía no hay enlaces. Añade la web de BBYO, el Instagram, el formulario de inscripción…</p>
              ) : (
                <ul>
                  {lista.map((e, i) => (
                    <li key={e.id} className={`flex min-h-14 items-center gap-3 py-2 ${i > 0 ? 'border-t border-hairline' : ''}`}>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[16px] font-bold text-ink">{e.titulo}</span>
                        <span className="block truncate text-[13px] text-ink-muted">{e.nota || e.url}</span>
                      </span>
                      <a href={e.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${e.titulo}`} className="flex size-9 items-center justify-center rounded-full text-ink-muted transition-colors duration-150 hover:bg-fill max-md:size-11">
                        <ExternalLink size={17} aria-hidden />
                      </a>
                      <BotonIcono etiqueta={`Editar ${e.titulo}`} onClick={() => setEnlace(e)}>
                        <Pencil size={17} aria-hidden />
                      </BotonIcono>
                      <BotonIcono etiqueta={`Borrar ${e.titulo}`} onClick={() => setBorrando(e)} className="hover:text-danger">
                        <Trash2 size={17} aria-hidden />
                      </BotonIcono>
                    </li>
                  ))}
                </ul>
              )
            }
          </Estado>
        </Tarjeta>
      </div>

      {chapter ? (
        <FormularioChapter
          chapter={chapter === 'nuevo' ? null : chapter}
          onCerrar={() => setChapter(null)}
          onGuardado={() => {
            setChapter(null);
            void alCambiarChapters();
          }}
        />
      ) : null}
      {enlace ? (
        <FormularioEnlace
          enlace={enlace === 'nuevo' ? null : enlace}
          siguiente={(enlaces.datos ?? []).reduce((m, e) => Math.max(m, e.orden + 1), 0)}
          onCerrar={() => setEnlace(null)}
          onGuardado={() => {
            setEnlace(null);
            void enlaces.recargar();
          }}
        />
      ) : null}
      {borrando ? (
        <Confirmar
          titulo="¿Borrar este enlace?"
          texto={`«${borrando.titulo}» dejará de salir en la app.`}
          accion="Borrar enlace"
          ocupado={borrar.ocupado}
          error={borrar.error}
          onCancelar={() => {
            borrar.limpiar();
            setBorrando(null);
          }}
          onConfirmar={async () => {
            if (await borrar.hacer(() => api.mutacion('panel.enlaces.borrar', { id: borrando.id }))) {
              setBorrando(null);
              void enlaces.recargar();
            }
          }}
        />
      ) : null}
    </>
  );
}

const aSlug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 30);

function FormularioChapter({ chapter, onCerrar, onGuardado }: { chapter: Chapter | null; onCerrar: () => void; onGuardado: () => void }) {
  const [v, setV] = useState({ nombre: chapter?.nombre ?? '', ciudad: chapter?.ciudad ?? '', slug: chapter?.slug ?? '', color: chapter?.color ?? colors.marca });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const accion = useAccion();
  const pon = (k: keyof typeof v, valor: string) => setV((a) => ({ ...a, [k]: valor }));

  const guardar = async () => {
    const r = chapterSchema.safeParse({ id: chapter?.id, ...v, slug: v.slug || aSlug(v.nombre) });
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    if (await accion.hacer(() => api.mutacion('panel.chapters.guardar', r.data))) onGuardado();
  };

  return (
    <Ventana
      titulo={chapter ? 'Editar chapter' : 'Nuevo chapter'}
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="fantasma" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton cargando={accion.ocupado} onClick={() => void guardar()}>
            Guardar
          </Boton>
        </>
      }
    >
      <ErrorAccion error={accion.error} />
      <Campo etiqueta="Nombre" value={v.nombre} onChange={(e) => pon('nombre', e.target.value)} error={errores.nombre} maxLength={60} />
      <Campo etiqueta="Ciudad" value={v.ciudad} onChange={(e) => pon('ciudad', e.target.value)} error={errores.ciudad} maxLength={60} />
      <Campo etiqueta="Identificador" value={v.slug} onChange={(e) => pon('slug', e.target.value)} error={errores.slug} placeholder={aSlug(v.nombre) || 'barcelona'} ayuda="Minúsculas, números y guiones. Si lo dejas vacío se saca del nombre." autoCapitalize="none" />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="color-chapter" className="text-[13px] font-semibold text-ink-muted">
          Color
        </label>
        <div className="flex items-center gap-3">
          <input id="color-chapter" type="color" value={/^#[0-9a-fA-F]{6}$/.test(v.color) ? v.color : undefined} onChange={(e) => pon('color', e.target.value)} className="size-12 shrink-0 cursor-pointer rounded-2xl bg-fill p-1" />
          <span className="text-[14px] text-ink-muted">{v.color ? v.color.toUpperCase() : 'Elige el color con el que se distingue el chapter.'}</span>
        </div>
        {errores.color ? (
          <p role="alert" className="text-[13px] font-semibold text-danger">
            {errores.color}
          </p>
        ) : null}
      </div>
    </Ventana>
  );
}

function FormularioEnlace({ enlace, siguiente, onCerrar, onGuardado }: { enlace: EnlaceFila | null; siguiente: number; onCerrar: () => void; onGuardado: () => void }) {
  const [v, setV] = useState({ titulo: enlace?.titulo ?? '', url: enlace?.url ?? '', nota: enlace?.nota ?? '' });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const accion = useAccion();
  const pon = (k: keyof typeof v, valor: string) => setV((a) => ({ ...a, [k]: valor }));

  const guardar = async () => {
    const r = enlaceSchema.safeParse({ id: enlace?.id, ...v, orden: enlace?.orden ?? siguiente });
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    if (await accion.hacer(() => api.mutacion('panel.enlaces.guardar', r.data))) onGuardado();
  };

  return (
    <Ventana
      titulo={enlace ? 'Editar enlace' : 'Nuevo enlace'}
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="fantasma" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton cargando={accion.ocupado} onClick={() => void guardar()}>
            Guardar
          </Boton>
        </>
      }
    >
      <ErrorAccion error={accion.error} />
      <Campo etiqueta="Título" value={v.titulo} onChange={(e) => pon('titulo', e.target.value)} error={errores.titulo} maxLength={120} />
      <Campo etiqueta="Enlace" type="url" inputMode="url" value={v.url} onChange={(e) => pon('url', e.target.value)} error={errores.url} placeholder="https://…" />
      <Campo etiqueta="Nota (opcional)" value={v.nota} onChange={(e) => pon('nota', e.target.value)} error={errores.nota} maxLength={200} />
    </Ventana>
  );
}
