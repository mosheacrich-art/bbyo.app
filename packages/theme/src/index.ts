/**
 * Tema de la app de BBYO España (propuesta no oficial).
 * Ningún color ni fuente se escribe a mano fuera de este archivo.
 * Los nombres dicen para qué sirve cada color, no qué color es: así se cambia la paleta sin tocar pantallas.
 */

export const colors = {
  /** Índigo: color principal de la marca. */
  marca: '#1A03B5',
  /** Índigo noche: estado pulsado, fondos a sangre y texto sobre el acento. */
  marcaOscura: '#10066E',
  /** Cian: acento (botón principal sobre fondo oscuro, insignias). */
  acento: '#00D7EB',
  /** Azul niebla: fondos suaves y texto secundario sobre la marca. */
  suave: '#D9E1FF',
  /** Rosa «lox»: segundo acento, para lo que pide atención sin ser un error. */
  lox: '#E42158',
  loxSuave: '#FDE7EE',
  white: '#FFFFFF',
  /** Texto principal sobre fondo claro. */
  ink: '#1B1B2B',
  /** Texto secundario sobre fondo claro. */
  inkMuted: '#5A5F7A',
  /** Bordes de campos y separadores. */
  border: '#CDD3EE',
  danger: '#B3261E',
  dangerSoft: '#FCEDEC',
  success: '#1E7A4C',
  successSoft: '#E2F3EA',
  warning: '#8A5A00',
  warningSoft: '#FDF1D8',
  /** Fondo general de páginas claras fuera de la app. */
  canvas: '#F6F7FD',
  /** Acento translúcido para halos y rellenos suaves sobre la marca. */
  acentoSuave: 'rgba(0, 215, 235, 0.18)',
  /** Línea clara translúcida sobre la marca. */
  lineaSobreMarca: 'rgba(217, 225, 255, 0.28)',
  /** Texto secundario sobre la marca. */
  suaveApagado: 'rgba(217, 225, 255, 0.72)',
  /** Superficie translúcida sobre la marca (botones de la cabecera). */
  cristalSobreMarca: 'rgba(255, 255, 255, 0.12)',
  /** Línea fina que separa superficies claras, en lugar de sombras. */
  hairline: 'rgba(16, 6, 110, 0.10)',
  /** Fondo de las pantallas de la app (gris neutro de iOS); las tarjetas blancas destacan sin borde. */
  canvasApp: '#F2F2F7',
  /** Títulos grandes de la app: casi negro. */
  inkTitle: '#0D0B24',
  /** Relleno gris translúcido: controles segmentados, botones secundarios, fichas. */
  fill: 'rgba(118, 118, 128, 0.12)',
  /** Barra de pestañas flotante, casi opaca. */
  glassBar: 'rgba(255, 255, 255, 0.94)',
  /** Velo oscuro detrás de una ventana emergente. */
  scrim: 'rgba(10, 4, 60, 0.55)',
} as const;

/** Colores del confeti y de los chapters. */
export const festivos = ['#1A03B5', '#E42158', '#F8450A', '#00D7EB', '#F8F90A', '#6BBD00'] as const;

/**
 * Tipografía de la app (estilo iOS): la fuente del sistema (San Francisco en iPhone, Roboto en Android),
 * con el peso en el propio estilo. Se usa con spread: `titulo: { ...tipo.heading, fontSize: … }`.
 */
export const tipo = {
  /** Títulos: grueso. */
  heading: { fontFamily: 'System', fontWeight: '800' },
  /** Títulos secundarios y cifras. */
  headingRegular: { fontFamily: 'System', fontWeight: '700' },
  body: { fontFamily: 'System', fontWeight: '400' },
  bodySemiBold: { fontFamily: 'System', fontWeight: '600' },
  bodyBold: { fontFamily: 'System', fontWeight: '700' },
} as const;

/** Familias para la web (panel). Fuentes del sistema: no se descarga nada. */
export const webFonts = {
  heading: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  body: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 24,
  xl: 30,
  pill: 999,
} as const;

export const fontSize = {
  micro: 11,
  caption: 13,
  body: 16,
  lead: 18,
  h2: 22,
  title: 28,
  /** Título grande de pantalla, como en las apps de iOS. */
  largeTitle: 34,
  display: 36,
} as const;

/** Sombras suaves teñidas de índigo (iOS/web usan shadow*, Android elevation). */
export const shadow = {
  /** Muy suave: las tarjetas blancas se separan del fondo gris sin borde. */
  card: {
    shadowColor: '#10066E',
    shadowOpacity: 0.06,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 1,
  },
  /** Barra de pestañas flotante. */
  bar: {
    shadowColor: '#10066E',
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  hero: {
    shadowColor: '#10066E',
    shadowOpacity: 0.24,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8,
  },
} as const;

/** Variables CSS (--bb-*) para el panel web: los colores se siguen definiendo solo aquí. */
export function variablesCss(): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const [nombre, valor] of Object.entries(colors)) vars[`--bb-${nombre}`] = valor;
  vars['--bb-font-heading'] = webFonts.heading;
  vars['--bb-font-body'] = webFonts.body;
  return vars;
}

export const theme = { colors, tipo, webFonts, spacing, radius, fontSize, shadow, festivos } as const;
export type Theme = typeof theme;
export { logo } from './logo';
