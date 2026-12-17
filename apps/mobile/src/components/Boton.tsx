import { ActivityIndicator, Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import { colors, fontSize, radius, spacing, tipo } from '@bbyo/theme';

type Variante =
  /** Turquesa sobre fondo índigo: acción principal sobre la marca. */
  | 'acento'
  /** Petróleo sobre fondo claro: acción principal de los formularios. */
  | 'principal'
  /** Borde blanco sobre fondo índigo. */
  | 'contornoClaro'
  /** Solo texto, para enlaces como "¿Has olvidado tu contraseña?". */
  | 'texto'
  /** Solo texto sobre fondo índigo. */
  | 'textoClaro';

type Props = {
  titulo: string;
  onPress: () => void;
  variante?: Variante;
  cargando?: boolean;
  tituloCargando?: string;
  deshabilitado?: boolean;
  style?: ViewStyle;
};

const estilos: Record<Variante, { fondo: string; pulsado: string; texto: string; borde?: string }> = {
  acento: { fondo: colors.acento, pulsado: colors.suave, texto: colors.marcaOscura },
  principal: { fondo: colors.marca, pulsado: colors.marcaOscura, texto: colors.white },
  contornoClaro: { fondo: 'transparent', pulsado: 'rgba(255,255,255,0.12)', texto: colors.white, borde: colors.white },
  texto: { fondo: 'transparent', pulsado: colors.suave, texto: colors.marca },
  textoClaro: { fondo: 'transparent', pulsado: colors.lineaSobreMarca, texto: colors.acento },
};

export function Boton({
  titulo,
  onPress,
  variante = 'principal',
  cargando = false,
  tituloCargando,
  deshabilitado = false,
  style,
}: Props) {
  const e = estilos[variante];
  const inactivo = deshabilitado || cargando;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactivo}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      style={({ pressed }) => [
        styles.base,
        variante === 'texto' || variante === 'textoClaro' ? styles.texto : null,
        {
          backgroundColor: pressed ? e.pulsado : e.fondo,
          borderColor: e.borde ?? 'transparent',
          borderWidth: e.borde ? 1.5 : 0,
          opacity: deshabilitado ? 0.5 : 1,
        },
        style,
      ]}
    >
      {cargando ? <ActivityIndicator color={e.texto} style={styles.spinner} /> : null}
      <Text style={[styles.titulo, { color: e.texto }, variante === 'texto' || variante === 'textoClaro' ? styles.tituloTexto : null]}>
        {cargando && tituloCargando ? tituloCargando : titulo}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 54,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  texto: {
    minHeight: 44,
    paddingHorizontal: 0,
    alignSelf: 'flex-start',
  },
  titulo: {
    ...tipo.bodyBold,
    fontSize: fontSize.lead,
  },
  tituloTexto: {
    ...tipo.bodySemiBold,
    fontSize: fontSize.body,
  },
  spinner: {
    marginRight: spacing.sm,
  },
});
