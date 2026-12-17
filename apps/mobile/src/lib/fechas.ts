import { t } from '@bbyo/i18n';

/** Fechas en español y siempre en hora de Madrid, esté donde esté el móvil. */
const ZONA = 'Europe/Madrid';
const f = (opciones: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', { timeZone: ZONA, ...opciones });

const DIA = f({ day: 'numeric' });
const MES_CORTO = f({ month: 'short' });
const MES_LARGO = f({ month: 'long', year: 'numeric' });
const SEMANA = f({ weekday: 'long' });
const LARGA = f({ weekday: 'long', day: 'numeric', month: 'long' });
const CORTA = f({ weekday: 'short', day: 'numeric', month: 'short' });
const HORA = f({ hour: '2-digit', minute: '2-digit' });
const CLAVE_DIA = f({ year: 'numeric', month: '2-digit', day: '2-digit' });

const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const dia = (iso: string) => DIA.format(new Date(iso));
export const mesCorto = (iso: string) => MES_CORTO.format(new Date(iso)).replace('.', '').toUpperCase();
export const mesLargo = (iso: string) => mayuscula(MES_LARGO.format(new Date(iso)));
export const diaSemana = (iso: string) => mayuscula(SEMANA.format(new Date(iso)));
export const fechaLarga = (iso: string) => mayuscula(LARGA.format(new Date(iso)));
export const fechaCorta = (iso: string) => mayuscula(CORTA.format(new Date(iso)).replace(/\./g, ''));
export const hora = (iso: string) => HORA.format(new Date(iso));

/** Días naturales que faltan (0 = hoy), contados en Madrid. */
export function diasHasta(iso: string, ahora = new Date()): number {
  const medianoche = (d: Date) => {
    const [dd, mm, aa] = CLAVE_DIA.format(d).split('/').map(Number);
    return Date.UTC(aa!, mm! - 1, dd!);
  };
  return Math.round((medianoche(new Date(iso)) - medianoche(ahora)) / 86_400_000);
}

/** «Hoy · 18:30», «Mañana · 18:30» o «Jue 24 dic · 18:30». */
export function cuando(iso: string): string {
  const d = diasHasta(iso);
  const diaTexto = d === 0 ? t.comun.hoy : d === 1 ? t.comun.manana : fechaCorta(iso);
  return `${diaTexto} · ${hora(iso)}`;
}

export const yaPaso = (iso: string) => new Date(iso).getTime() < Date.now();

export function precio(centimos: number): string {
  if (centimos === 0) return t.comun.gratis;
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: centimos % 100 === 0 ? 0 : 2 }).format(centimos / 100);
}
