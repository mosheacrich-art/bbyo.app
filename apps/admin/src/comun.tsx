import type { Chapter } from '@bbyo/shared';
import type { Jefe } from './api';
import { Insignia, Punto, Selector } from './ui';

/** Valor de <select> para «toda España» (el chapterId null de la API). */
export const ESPANA = 'espana';
export const aChapterId = (valor: string): string | null => (valor === ESPANA ? null : valor);
export const deChapterId = (id: string | null): string => id ?? ESPANA;

/** El ámbito en el que un jefe crea cosas por defecto: su chapter, o toda España si es nacional. */
export const ambitoInicial = (jefe: Jefe): string => (jefe.ambito.nacional ? ESPANA : (jefe.ambito.chapterId ?? ESPANA));

/** ¿Puede este jefe cambiar algo de ese chapter (o de toda España si es null)? */
export const gestiona = (jefe: Jefe, chapterId: string | null): boolean => jefe.ambito.nacional || (chapterId !== null && chapterId === jefe.ambito.chapterId);

export const chapterDe = (jefe: Jefe, id: string | null): Chapter | null => (id ? (jefe.chapters.find((c) => c.id === id) ?? null) : null);

/** «¿Para quién?»: un chapter o toda España. A un board solo le sale su chapter. */
export function SelectorAmbito({ jefe, valor, onCambio, etiqueta = '¿Para quién?', conEspana = true, error }: { jefe: Jefe; valor: string; onCambio: (v: string) => void; etiqueta?: string; conEspana?: boolean; error?: string }) {
  const chapters = jefe.ambito.nacional ? jefe.chapters : jefe.chapters.filter((c) => c.id === jefe.ambito.chapterId);
  return (
    <Selector etiqueta={etiqueta} value={valor} onChange={(e) => onCambio(e.target.value)} disabled={!jefe.ambito.nacional} error={error}>
      {jefe.ambito.nacional && conEspana ? <option value={ESPANA}>Toda España</option> : null}
      {chapters.map((c) => (
        <option key={c.id} value={c.id}>
          {c.ciudad && c.ciudad !== c.nombre ? `${c.nombre} · ${c.ciudad}` : c.nombre}
        </option>
      ))}
    </Selector>
  );
}

/** Filtro de listas para quien ve varios chapters. */
export function FiltroChapter({ jefe, valor, onCambio }: { jefe: Jefe; valor: string; onCambio: (v: string) => void }) {
  if (!jefe.ambito.nacional) return null;
  return (
    <div className="w-full sm:w-56">
      <label className="sr-only" htmlFor="filtro-chapter">
        Filtrar por chapter
      </label>
      <select id="filtro-chapter" value={valor} onChange={(e) => onCambio(e.target.value)} className="h-11 w-full appearance-none rounded-full bg-white px-4 text-[14px] font-semibold text-ink shadow-tarjeta outline-none focus-visible:ring-2 focus-visible:ring-marca">
        <option value="todos">Todos</option>
        <option value={ESPANA}>Toda España</option>
        {jefe.chapters.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nombre}
          </option>
        ))}
      </select>
    </div>
  );
}

export const pasaFiltro = (filtro: string, chapterId: string | null) => filtro === 'todos' || deChapterId(chapterId) === filtro;

export function InsigniaAmbito({ jefe, chapterId }: { jefe: Jefe; chapterId: string | null }) {
  const c = chapterDe(jefe, chapterId);
  if (!chapterId) return <Insignia tono="marca">España</Insignia>;
  return (
    <Insignia>
      {c ? <Punto color={c.color} /> : null}
      {c?.nombre ?? 'Chapter'}
    </Insignia>
  );
}
