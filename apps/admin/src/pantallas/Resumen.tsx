import { CalendarDays, ChevronRight, FileClock, ImageUp, UserPlus } from 'lucide-react';
import type { ResumenPanel } from '@bbyo/shared';
import type { Jefe } from '../api';
import { InsigniaAmbito } from '../comun';
import { CabeceraPagina, Estado, Insignia, Punto, Tarjeta, TituloSeccion, Vacio } from '../ui';
import { diaMes, fechaHora, useConsulta } from '../util';

type Destino = 'eventos' | 'fotos' | 'personas';

export function Resumen({ jefe, ir }: { jefe: Jefe; ir: (s: Destino) => void }) {
  const consulta = useConsulta<ResumenPanel>('panel.resumen');
  const nombre = jefe.nombre.split(' ')[0] ?? jefe.nombre;

  return (
    <>
      <CabeceraPagina titulo={`Hola, ${nombre}`} texto={jefe.ambito.nacional ? 'Así está BBYO España hoy.' : `Así está ${jefe.chapter?.nombre ?? 'tu chapter'} hoy.`} />
      <Estado consulta={consulta}>
        {(r) => (
          <div className="flex flex-col gap-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Pendiente icono={<UserPlus size={22} aria-hidden />} numero={r.solicitudes} texto={r.solicitudes === 1 ? 'cuenta por aceptar' : 'cuentas por aceptar'} onClick={() => ir('personas')} />
              <Pendiente icono={<ImageUp size={22} aria-hidden />} numero={r.fotosPendientes} texto={r.fotosPendientes === 1 ? 'foto por revisar' : 'fotos por revisar'} onClick={() => ir('fotos')} />
              <Pendiente icono={<FileClock size={22} aria-hidden />} numero={r.borradores} texto={r.borradores === 1 ? 'evento en borrador' : 'eventos en borrador'} onClick={() => ir('eventos')} />
            </div>

            <section>
              <TituloSeccion>{r.chapters.length === 1 ? 'Tu chapter' : 'Chapters'}</TituloSeccion>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {r.chapters.map((c) => (
                  <Tarjeta key={c.id} className="flex flex-col gap-4">
                    <p className="flex items-center gap-2 text-[17px] font-extrabold tracking-[-0.02em] text-ink-title">
                      <Punto color={c.color} />
                      {c.nombre}
                    </p>
                    <dl className="flex gap-6">
                      <Cifra numero={c.miembros} texto="miembros" />
                      <Cifra numero={c.proximos} texto="próximos eventos" />
                    </dl>
                  </Tarjeta>
                ))}
              </div>
            </section>

            <section>
              <TituloSeccion
                accion={
                  <button type="button" onClick={() => ir('eventos')} className="flex min-h-11 items-center gap-0.5 rounded-full px-3 text-[14px] font-bold text-marca transition-colors duration-150 hover:bg-fill">
                    Ver todos <ChevronRight size={16} aria-hidden />
                  </button>
                }
              >
                Lo próximo
              </TituloSeccion>
              {r.proximos.length === 0 ? (
                <Vacio icono={<CalendarDays size={26} aria-hidden />} titulo="No hay nada en el calendario" texto="Crea el siguiente evento desde Eventos." />
              ) : (
                <Tarjeta className="!p-2">
                  <ul>
                    {r.proximos.map((e, i) => {
                      const f = diaMes(e.inicio);
                      return (
                        <li key={e.id} className={i > 0 ? 'border-t border-hairline' : undefined}>
                          <div className="flex items-center gap-4 p-3">
                            <div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-suave leading-none text-marca">
                              <span className="text-[11px] font-bold">{f.mes}</span>
                              <span className="text-[22px] font-extrabold tracking-[-0.03em]">{f.dia}</span>
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[16px] font-bold text-ink">{e.titulo}</p>
                              <p className="truncate text-[14px] text-ink-muted">
                                {fechaHora(e.inicio)}
                                {e.lugar ? ` · ${e.lugar}` : ''}
                              </p>
                            </div>
                            <div className="hidden shrink-0 items-center gap-2 sm:flex">
                              <InsigniaAmbito jefe={jefe} chapterId={e.chapterId} />
                              <Insignia tono="acento">
                                {e.inscritos}
                                {e.plazas ? ` / ${e.plazas}` : ''} apuntados
                              </Insignia>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </Tarjeta>
              )}
            </section>
          </div>
        )}
      </Estado>
    </>
  );
}

function Cifra({ numero, texto }: { numero: number; texto: string }) {
  return (
    <div>
      <dd className="text-[30px] leading-none font-extrabold tracking-[-0.03em] text-ink-title">{numero}</dd>
      <dt className="mt-1 text-[13px] font-semibold text-ink-muted">{texto}</dt>
    </div>
  );
}

function Pendiente({ icono, numero, texto, onClick }: { icono: React.ReactNode; numero: number; texto: string; onClick: () => void }) {
  const hay = numero > 0;
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-4 rounded-[28px] bg-white p-5 text-left shadow-tarjeta transition-transform duration-150 ease-out active:scale-[0.98]">
      <span className={`flex size-12 shrink-0 items-center justify-center rounded-full ${hay ? 'bg-lox-suave text-lox' : 'bg-success-soft text-success'}`}>{icono}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[26px] leading-none font-extrabold tracking-[-0.03em] text-ink-title">{numero}</span>
        <span className="mt-1 block text-[14px] font-semibold text-ink-muted">{texto}</span>
      </span>
      <ChevronRight size={20} className="text-ink-muted" aria-hidden />
    </button>
  );
}
