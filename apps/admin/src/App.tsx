import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { CalendarDays, FolderOpen, Images, LayoutDashboard, LogOut, Megaphone, Menu, Settings, Smartphone, Users, type LucideIcon } from 'lucide-react';
import type { Yo } from '@bbyo/shared';
import { api, ErrorApi, sesion, type Jefe } from './api';
import { CambiarPassword, Entrar, SinPermiso } from './Acceso';
import { Avatar, Boton, Cargando, Aviso, Punto, Ventana } from './ui';
import { mensajeDe, TIPOS } from './textos';
import { cn } from './lib/cn';
import { Simbolo } from './Logo';
import { Resumen } from './pantallas/Resumen';
import { Eventos } from './pantallas/Eventos';
import { Fotos } from './pantallas/Fotos';
import { Toolbox } from './pantallas/Toolbox';
import { Avisos } from './pantallas/Avisos';
import { Portada } from './pantallas/Portada';
import { Personas } from './pantallas/Personas';
import { Ajustes } from './pantallas/Ajustes';

type Seccion = 'resumen' | 'eventos' | 'fotos' | 'toolbox' | 'avisos' | 'personas' | 'portada' | 'ajustes';
type Entrada = { id: Seccion; texto: string; icono: LucideIcon; solo?: 'nacional' };

const SECCIONES: Entrada[] = [
  { id: 'resumen', texto: 'Resumen', icono: LayoutDashboard },
  { id: 'eventos', texto: 'Eventos', icono: CalendarDays },
  { id: 'fotos', texto: 'Fotos', icono: Images },
  { id: 'toolbox', texto: 'Toolbox', icono: FolderOpen },
  { id: 'avisos', texto: 'Avisos', icono: Megaphone },
  { id: 'personas', texto: 'Personas', icono: Users },
  { id: 'portada', texto: 'Portada', icono: Smartphone, solo: 'nacional' },
  { id: 'ajustes', texto: 'Ajustes', icono: Settings, solo: 'nacional' },
];

const deHash = (): Seccion => {
  const s = window.location.hash.replace(/^#\/?/, '') as Seccion;
  return SECCIONES.some((x) => x.id === s) ? s : 'resumen';
};

type Estado = { fase: 'cargando' } | { fase: 'fuera'; aviso?: string } | { fase: 'cambiar' } | { fase: 'sin_permiso' } | { fase: 'error'; error: unknown } | { fase: 'dentro'; jefe: Jefe };

export function App() {
  const [estado, setEstado] = useState<Estado>({ fase: 'cargando' });

  const comprobar = useCallback(async () => {
    try {
      const yo = await api.consulta<Yo>('yo');
      if (yo.cambiarPassword) return setEstado({ fase: 'cambiar' });
      const jefe = await api.consulta<Jefe>('panel.yo');
      setEstado({ fase: 'dentro', jefe });
    } catch (e) {
      if (e instanceof ErrorApi && e.codigo === 'UNAUTHORIZED') setEstado({ fase: 'fuera' });
      else if (e instanceof ErrorApi && e.codigo === 'FORBIDDEN') setEstado({ fase: 'sin_permiso' });
      else if (e instanceof ErrorApi && e.message === 'CAMBIAR_PASSWORD') setEstado({ fase: 'cambiar' });
      else setEstado({ fase: 'error', error: e });
    }
  }, []);

  useEffect(() => {
    void comprobar();
  }, [comprobar]);

  // Cualquier pantalla que reciba un 401 avisa: la sesión caducó o la cerró otro jefe.
  useEffect(() => {
    const fuera = () => setEstado((e) => (e.fase === 'dentro' ? { fase: 'fuera', aviso: 'Tu sesión se ha cerrado. Vuelve a entrar.' } : e));
    window.addEventListener('bbyo:sin-sesion', fuera);
    return () => window.removeEventListener('bbyo:sin-sesion', fuera);
  }, []);

  const salir = async () => {
    await sesion.salir();
    setEstado({ fase: 'fuera' });
  };

  if (estado.fase === 'cargando') return <Cargando />;
  if (estado.fase === 'fuera') return <Entrar alEntrar={comprobar} aviso={estado.aviso} />;
  if (estado.fase === 'cambiar') return <CambiarPassword alCambiar={comprobar} alSalir={salir} />;
  if (estado.fase === 'sin_permiso') return <SinPermiso alSalir={salir} />;
  if (estado.fase === 'error')
    return (
      <div className="mx-auto flex max-w-md flex-col items-start gap-3 p-8">
        <Aviso>{mensajeDe(estado.error)}</Aviso>
        <Boton variante="secundario" onClick={() => void comprobar()}>
          Reintentar
        </Boton>
      </div>
    );
  return <Panel jefe={estado.jefe} salir={salir} recargarJefe={comprobar} />;
}

function Panel({ jefe, salir, recargarJefe }: { jefe: Jefe; salir: () => void; recargarJefe: () => Promise<void> }) {
  const [seccion, setSeccion] = useState<Seccion>(deHash);
  const [menu, setMenu] = useState(false);
  const visibles = SECCIONES.filter((s) => !s.solo || jefe.ambito.nacional);
  const actual = visibles.some((s) => s.id === seccion) ? seccion : 'resumen';

  useEffect(() => {
    const cambio = () => setSeccion(deHash());
    window.addEventListener('hashchange', cambio);
    return () => window.removeEventListener('hashchange', cambio);
  }, []);

  const ir = (s: Seccion) => {
    window.location.hash = `/${s}`;
    setSeccion(s);
    setMenu(false);
    window.scrollTo({ top: 0 });
  };

  const ambito = jefe.ambito.staff ? 'Toda España · Staff' : jefe.ambito.nacional ? 'Toda España' : (jefe.chapter?.nombre ?? 'Sin chapter');
  const pantallas: Record<Seccion, ReactNode> = {
    resumen: <Resumen jefe={jefe} ir={(s) => ir(s)} />,
    eventos: <Eventos jefe={jefe} />,
    fotos: <Fotos jefe={jefe} />,
    toolbox: <Toolbox jefe={jefe} />,
    avisos: <Avisos jefe={jefe} />,
    personas: <Personas jefe={jefe} />,
    portada: <Portada jefe={jefe} />,
    ajustes: <Ajustes jefe={jefe} alCambiarChapters={recargarJefe} />,
  };

  const tarjetaAmbito = (
    <div className="flex items-center gap-3 rounded-3xl bg-marca p-4 text-white">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-white text-marca"><Simbolo /></span>
      <span className="min-w-0 leading-tight">
        <span className="block text-[12px] font-bold tracking-wide text-acento uppercase">BBYO España</span>
        <span className="flex items-center gap-1.5 truncate text-[17px] font-extrabold tracking-[-0.02em]">
          {jefe.chapter && !jefe.ambito.nacional ? <Punto color={jefe.chapter.color} /> : null}
          <span className="truncate">{ambito}</span>
        </span>
      </span>
    </div>
  );

  const cuenta = (
    <div className="flex items-center gap-3">
      <Avatar nombre={jefe.nombre} />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-[14px] font-bold text-ink">{jefe.nombre}</span>
        <span className="block truncate text-[12px] text-ink-muted">{jefe.cargo ?? (jefe.tipo ? TIPOS[jefe.tipo] : '')}</span>
      </span>
      <button type="button" onClick={salir} aria-label="Cerrar sesión" title="Cerrar sesión" className="flex size-11 items-center justify-center rounded-full text-ink-muted transition-colors duration-150 hover:bg-fill hover:text-danger">
        <LogOut size={18} aria-hidden />
      </button>
    </div>
  );

  const enlace = (s: Entrada, enMenu = false) => {
    const activo = s.id === actual;
    return (
      <a
        key={s.id}
        href={`#/${s.id}`}
        aria-current={activo ? 'page' : undefined}
        onClick={(e) => {
          e.preventDefault();
          ir(s.id);
        }}
        className={cn(
          'flex min-h-11 items-center gap-3 rounded-full px-4 text-[15px] transition-[background-color,color] duration-150 ease-out',
          activo ? 'bg-marca font-bold text-white' : 'font-semibold text-ink-muted hover:bg-fill hover:text-ink',
          enMenu && 'min-h-[52px] text-[16px]',
        )}
      >
        <s.icono size={19} strokeWidth={2} aria-hidden />
        {s.texto}
      </a>
    );
  };

  const principales = visibles.slice(0, 4);

  return (
    <div className="min-h-full md:pl-[272px]">
      {/* Escritorio: barra lateral */}
      <aside className="fixed inset-y-0 left-0 hidden w-[272px] flex-col gap-5 p-4 md:flex">
        {tarjetaAmbito}
        <nav aria-label="Secciones" className="flex flex-1 flex-col gap-1 overflow-y-auto">
          {visibles.map((s) => enlace(s))}
        </nav>
        <div className="rounded-3xl bg-white p-3 shadow-tarjeta">{cuenta}</div>
      </aside>

      <main className="mx-auto max-w-[1080px] px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32 md:px-8 md:pt-9 md:pb-16">
        {!jefe.almacen ? (
          <div className="mb-5">
            <Aviso tono="aviso">El almacén de archivos no está configurado: se puede escribir, pero no subir carteles, fotos ni documentos.</Aviso>
          </div>
        ) : null}
        <div key={actual} className="llega">
          {pantallas[actual]}
        </div>
      </main>

      {/* Móvil: barra de pestañas flotante en píldora, como la de la app */}
      <nav aria-label="Secciones" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex gap-0.5 rounded-full bg-glass-bar p-[5px] shadow-barra md:hidden">
        {principales.map((s) => {
          const activo = s.id === actual;
          return (
            <a
              key={s.id}
              href={`#/${s.id}`}
              aria-current={activo ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault();
                ir(s.id);
              }}
              className={cn('flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition-colors duration-200', activo ? 'bg-marca text-white' : 'text-ink-muted')}
            >
              <s.icono size={21} aria-hidden />
              {s.texto}
            </a>
          );
        })}
        <button
          type="button"
          onClick={() => setMenu(true)}
          aria-haspopup="dialog"
          className={cn('flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition-colors duration-200', principales.some((s) => s.id === actual) ? 'text-ink-muted' : 'bg-marca text-white')}
        >
          <Menu size={21} aria-hidden />
          Más
        </button>
      </nav>

      {menu ? (
        <Ventana titulo="Panel" subtitulo={ambito} onCerrar={() => setMenu(false)}>
          <nav aria-label="Todas las secciones" className="flex flex-col gap-1">
            {visibles.map((s) => enlace(s, true))}
          </nav>
          <div className="rounded-3xl bg-canvas p-3">{cuenta}</div>
        </Ventana>
      ) : null}
    </div>
  );
}

export type PropsPantalla = { jefe: Jefe };
