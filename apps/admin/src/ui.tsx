import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AlertCircle, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { mensajeDe } from './textos';

/* Piezas del panel: el mismo aire que la app (píldoras, tarjetas blancas sin borde, títulos gruesos). */

type VarianteBoton = 'principal' | 'secundario' | 'fantasma' | 'peligro';
const estilosBoton: Record<VarianteBoton, string> = {
  principal: 'bg-marca text-white hover:bg-marca-oscura active:bg-marca-oscura',
  secundario: 'bg-fill text-marca hover:bg-suave',
  fantasma: 'text-marca hover:bg-fill',
  peligro: 'bg-danger-soft text-danger hover:brightness-95',
};

type PropsBoton = ButtonHTMLAttributes<HTMLButtonElement> & { variante?: VarianteBoton; tamano?: 'normal' | 'pequeno'; cargando?: boolean };

export function Boton({ variante = 'principal', tamano = 'normal', cargando = false, className, children, disabled, ...props }: PropsBoton) {
  return (
    <button
      type="button"
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-bold whitespace-nowrap transition-[background-color,transform,filter,opacity] duration-150 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45',
        tamano === 'normal' ? 'min-h-11 px-5 text-[15px]' : 'min-h-9 px-3.5 text-[13px] max-md:min-h-11',
        estilosBoton[variante],
        className,
      )}
      {...props}
    >
      {cargando ? <Loader2 size={16} className="gira" aria-hidden /> : null}
      {children}
    </button>
  );
}

/** Botón redondo solo con icono; `etiqueta` es lo que lee el lector de pantalla. */
export function BotonIcono({ etiqueta, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { etiqueta: string }) {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink-muted transition-[background-color,transform] duration-150 hover:bg-fill active:scale-90 disabled:opacity-40 max-md:size-11',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Tarjeta({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn('rounded-[28px] bg-white p-5 shadow-tarjeta md:p-6', className)}>{children}</section>;
}

export function CabeceraPagina({ titulo, texto, derecha }: { titulo: string; texto?: string; derecha?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 className="text-[34px] leading-[1.1] font-extrabold tracking-[-0.03em] text-ink-title">{titulo}</h1>
        {texto ? <p className="mt-1.5 text-[16px] leading-relaxed text-ink-muted">{texto}</p> : null}
      </div>
      {derecha ? <div className="flex flex-wrap items-center gap-2">{derecha}</div> : null}
    </header>
  );
}

export function TituloSeccion({ children, accion }: { children: ReactNode; accion?: ReactNode }) {
  return (
    <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
      <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-ink-title">{children}</h2>
      {accion}
    </div>
  );
}

export type Tono = 'neutro' | 'marca' | 'acento' | 'exito' | 'aviso' | 'peligro' | 'lox';
const estilosTono: Record<Tono, string> = {
  neutro: 'bg-fill text-ink-muted',
  marca: 'bg-suave text-marca',
  acento: 'bg-acento-suave text-marca-oscura',
  exito: 'bg-success-soft text-success',
  aviso: 'bg-warning-soft text-warning',
  peligro: 'bg-danger-soft text-danger',
  lox: 'bg-lox-suave text-lox',
};

export function Insignia({ tono = 'neutro', children, className }: { tono?: Tono; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-bold whitespace-nowrap', estilosTono[tono], className)}>{children}</span>;
}

/** Punto con el color del chapter (el color es un dato, no un estilo). */
export function Punto({ color }: { color: string }) {
  return <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}

const base =
  'w-full rounded-2xl bg-fill px-4 text-[15px] text-ink placeholder:text-ink-muted/70 outline-none transition-[background-color,box-shadow] duration-150 focus:bg-white focus:ring-2 focus:ring-marca disabled:opacity-60';

type PropsCampo = { etiqueta: string; error?: string; ayuda?: string; className?: string };

function Envoltorio({ id, etiqueta, error, ayuda, className, children }: PropsCampo & { id: string; children: ReactNode }) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-[13px] font-semibold text-ink-muted">
        {etiqueta}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-[13px] font-semibold text-danger">
          {error}
        </p>
      ) : ayuda ? (
        <p className="text-[13px] text-ink-muted">{ayuda}</p>
      ) : null}
    </div>
  );
}

export function Campo({ etiqueta, error, ayuda, className, ...props }: PropsCampo & Omit<InputHTMLAttributes<HTMLInputElement>, 'className'>) {
  const id = useId();
  return (
    <Envoltorio id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} className={className}>
      <input id={id} aria-invalid={!!error || undefined} aria-describedby={error ? `${id}-error` : undefined} className={cn(base, 'h-12', error && 'ring-2 ring-danger')} {...props} />
    </Envoltorio>
  );
}

export function AreaTexto({ etiqueta, error, ayuda, className, ...props }: PropsCampo & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'>) {
  const id = useId();
  return (
    <Envoltorio id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} className={className}>
      <textarea id={id} rows={4} aria-invalid={!!error || undefined} className={cn(base, 'resize-y py-3 leading-relaxed', error && 'ring-2 ring-danger')} {...props} />
    </Envoltorio>
  );
}

export function Selector({ etiqueta, error, ayuda, className, children, ...props }: PropsCampo & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'>) {
  const id = useId();
  return (
    <Envoltorio id={id} etiqueta={etiqueta} error={error} ayuda={ayuda} className={className}>
      <select id={id} aria-invalid={!!error || undefined} className={cn(base, 'h-12 appearance-none pr-9', error && 'ring-2 ring-danger')} {...props}>
        {children}
      </select>
    </Envoltorio>
  );
}

/** Selector de dos a cuatro opciones en forma de píldora. */
export function Segmentos<T extends string>({ opciones, valor, onCambio, etiqueta, className }: { opciones: readonly { valor: T; texto: string }[]; valor: T; onCambio: (v: T) => void; etiqueta: string; className?: string }) {
  return (
    <div role="tablist" aria-label={etiqueta} className={cn('inline-flex max-w-full overflow-x-auto rounded-full bg-fill p-[3px]', className)}>
      {opciones.map((o) => {
        const activo = o.valor === valor;
        return (
          <button
            key={o.valor}
            type="button"
            role="tab"
            aria-selected={activo}
            onClick={() => onCambio(o.valor)}
            className={cn(
              'min-h-9 flex-1 rounded-full px-4 text-[14px] whitespace-nowrap transition-[background-color,color,box-shadow] duration-200 ease-out max-md:min-h-11',
              activo ? 'bg-white font-bold text-marca shadow-tarjeta' : 'font-semibold text-ink-muted hover:text-ink',
            )}
          >
            {o.texto}
          </button>
        );
      })}
    </div>
  );
}

export function Interruptor({ activo, onCambio, etiqueta, ayuda }: { activo: boolean; onCambio: (v: boolean) => void; etiqueta: string; ayuda?: string }) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <span id={id} className="min-w-0">
        <span className="block text-[15px] font-semibold text-ink">{etiqueta}</span>
        {ayuda ? <span className="block text-[13px] text-ink-muted">{ayuda}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={activo}
        aria-labelledby={id}
        onClick={() => onCambio(!activo)}
        className={cn('relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors duration-200', activo ? 'bg-marca' : 'bg-border')}
      >
        <span className={cn('absolute top-[3px] left-[3px] size-6 rounded-full bg-white shadow transition-transform duration-200 ease-out', activo && 'translate-x-5')} />
      </button>
    </div>
  );
}

export function Barra({ valor, etiqueta }: { valor: number; etiqueta?: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, valor)) * 100);
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-suave" role="progressbar" aria-label={etiqueta} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-marca transition-[width] duration-200 ease-out" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Aviso({ tono = 'peligro', children }: { tono?: 'peligro' | 'exito' | 'aviso' | 'marca'; children: ReactNode }) {
  return (
    <div role={tono === 'peligro' ? 'alert' : 'status'} className={cn('llega flex items-start gap-2.5 rounded-2xl px-4 py-3 text-[14px] font-semibold', estilosTono[tono])}>
      <AlertCircle size={18} className="mt-px shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** El error de una acción, traducido. No pinta nada si no hay error. */
export function ErrorAccion({ error }: { error: unknown }) {
  return error ? <Aviso>{mensajeDe(error)}</Aviso> : null;
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2.5 py-16 text-[15px] font-semibold text-ink-muted">
      <Loader2 size={18} className="gira" aria-hidden />
      {texto}
    </div>
  );
}

export function Vacio({ icono, titulo, texto, accion }: { icono?: ReactNode; titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <div className="llega flex flex-col items-center gap-2 rounded-[28px] bg-white px-6 py-14 text-center shadow-tarjeta">
      {icono ? <div className="mb-1 flex size-14 items-center justify-center rounded-full bg-suave text-marca">{icono}</div> : null}
      <p className="text-[18px] font-extrabold tracking-[-0.02em] text-ink-title">{titulo}</p>
      {texto ? <p className="max-w-sm text-[15px] text-ink-muted">{texto}</p> : null}
      {accion ? <div className="mt-3">{accion}</div> : null}
    </div>
  );
}

/** Carga, error o contenido de una consulta, siempre igual en todas las pantallas. */
export function Estado<T>({ consulta, children }: { consulta: { datos: T | null; cargando: boolean; error: unknown; recargar: () => Promise<void> }; children: (datos: T) => ReactNode }) {
  if (consulta.datos !== null) return <>{children(consulta.datos)}</>;
  if (consulta.cargando) return <Cargando />;
  return (
    <div className="flex flex-col items-start gap-3">
      <Aviso>{mensajeDe(consulta.error)}</Aviso>
      <Boton variante="secundario" onClick={() => void consulta.recargar()}>
        Reintentar
      </Boton>
    </div>
  );
}

/**
 * Ventana emergente: en escritorio, una tarjeta centrada; en móvil, una hoja que sube desde abajo.
 * Se cierra con la X, con Escape o tocando fuera. El foco entra al abrir y vuelve a donde estaba al cerrar.
 */
export function Ventana({ titulo, subtitulo, onCerrar, children, pie, ancho = 'normal' }: { titulo: string; subtitulo?: string; onCerrar: () => void; children: ReactNode; pie?: ReactNode; ancho?: 'normal' | 'ancho' }) {
  const caja = useRef<HTMLDivElement>(null);
  const idTitulo = useId();
  const cerrar = useRef(onCerrar);
  cerrar.current = onCerrar;

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    caja.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar.current();
      if (e.key !== 'Tab' || !caja.current) return;
      const enfocables = caja.current.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];
      if (!primero || !ultimo) return;
      if (e.shiftKey && (document.activeElement === primero || document.activeElement === caja.current)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    };
    document.addEventListener('keydown', tecla);
    const desborde = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', tecla);
      document.body.style.overflow = desborde;
      antes?.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
      <div className="aparece absolute inset-0 bg-scrim" onClick={onCerrar} aria-hidden />
      <div
        ref={caja}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        className={cn(
          'crece relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[32px] bg-white shadow-ventana outline-none md:max-h-[88dvh] md:rounded-[32px]',
          ancho === 'ancho' ? 'md:max-w-3xl' : 'md:max-w-xl',
        )}
      >
        <div className="flex items-start gap-4 px-6 pt-5 pb-3">
          <div className="min-w-0 flex-1">
            <h2 id={idTitulo} className="text-[26px] leading-tight font-extrabold tracking-[-0.03em] text-ink-title">
              {titulo}
            </h2>
            {subtitulo ? <p className="mt-0.5 text-[15px] text-ink-muted">{subtitulo}</p> : null}
          </div>
          <BotonIcono etiqueta="Cerrar" onClick={onCerrar} className="bg-fill">
            <X size={18} aria-hidden />
          </BotonIcono>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 pt-1 pb-6">{children}</div>
        {pie ? <div className="flex flex-wrap items-center justify-end gap-2 border-t border-hairline px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{pie}</div> : null}
      </div>
    </div>
  );
}

/** Confirmación antes de borrar algo. */
export function Confirmar({ titulo, texto, accion, ocupado, error, onConfirmar, onCancelar }: { titulo: string; texto: string; accion: string; ocupado?: boolean; error?: unknown; onConfirmar: () => void; onCancelar: () => void }) {
  return (
    <Ventana
      titulo={titulo}
      onCerrar={onCancelar}
      pie={
        <>
          <Boton variante="fantasma" onClick={onCancelar}>
            Cancelar
          </Boton>
          <Boton variante="peligro" cargando={ocupado} onClick={onConfirmar}>
            {accion}
          </Boton>
        </>
      }
    >
      <p className="text-[16px] leading-relaxed text-ink-muted">{texto}</p>
      <ErrorAccion error={error} />
    </Ventana>
  );
}

/** Zona para arrastrar archivos o elegirlos. */
export function ZonaArchivos({ aceptar, multiple = false, texto, ayuda, onArchivos, deshabilitado }: { aceptar: string; multiple?: boolean; texto: string; ayuda?: string; onArchivos: (archivos: File[]) => void; deshabilitado?: boolean }) {
  const entrada = useRef<HTMLInputElement>(null);
  const id = useId();
  return (
    <label
      htmlFor={id}
      onDragOver={(e) => {
        e.preventDefault();
        e.currentTarget.dataset.encima = '1';
      }}
      onDragLeave={(e) => delete e.currentTarget.dataset.encima}
      onDrop={(e) => {
        e.preventDefault();
        delete e.currentTarget.dataset.encima;
        if (!deshabilitado) onArchivos(Array.from(e.dataTransfer.files).slice(0, multiple ? undefined : 1));
      }}
      className={cn(
        'flex min-h-28 flex-col items-center justify-center gap-1 rounded-3xl border-2 border-dashed border-border bg-canvas px-4 py-5 text-center transition-colors duration-150 hover:border-marca hover:bg-suave data-[encima]:border-marca data-[encima]:bg-suave has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-marca',
        deshabilitado && 'pointer-events-none opacity-50',
      )}
    >
      <span className="text-[15px] font-bold text-marca">{texto}</span>
      {ayuda ? <span className="text-[13px] text-ink-muted">{ayuda}</span> : null}
      <input
        ref={entrada}
        id={id}
        type="file"
        accept={aceptar}
        multiple={multiple}
        disabled={deshabilitado}
        className="sr-only"
        onChange={(e) => {
          const archivos = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (archivos.length) onArchivos(archivos);
        }}
      />
    </label>
  );
}

export function Avatar({ nombre, tamano = 40 }: { nombre: string; tamano?: number }) {
  const partes = nombre.trim().split(/\s+/);
  const iniciales = `${partes[0]?.[0] ?? ''}${partes[1]?.[0] ?? ''}`.toUpperCase();
  return (
    <span aria-hidden style={{ width: tamano, height: tamano, fontSize: tamano * 0.38 }} className="inline-flex shrink-0 items-center justify-center rounded-full bg-suave font-extrabold text-marca">
      {iniciales}
    </span>
  );
}
