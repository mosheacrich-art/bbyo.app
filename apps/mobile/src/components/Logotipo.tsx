import { StyleSheet, Text, View } from 'react-native';
import { colors, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';

type Props = {
  /** "claro" sobre fondo índigo o sobre una foto, "oscuro" sobre fondo blanco. */
  tono: 'claro' | 'oscuro';
  /** Alto de las letras en puntos. */
  alto?: number;
  conPais?: boolean;
};

/**
 * Marca de la app: «BBYO» en letra gruesa y apretada y, al lado, «España».
 * Es texto, no el logotipo oficial: la propuesta todavía no tiene la autorización de marca de BBYO.
 */
export function Logotipo({ tono, alto = 28, conPais = true }: Props) {
  const color = tono === 'claro' ? colors.white : colors.marca;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t.marca.completo} style={styles.fila}>
      <Text style={[styles.marca, { color, fontSize: alto, lineHeight: alto * 1.08 }]}>{t.marca.nombre}</Text>
      {conPais ? <Text style={[styles.pais, { color: tono === 'claro' ? colors.acento : colors.lox, fontSize: alto * 0.4 }]}>{t.marca.pais.toUpperCase()}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  marca: { ...tipo.heading, fontWeight: '900', letterSpacing: -1.5 },
  pais: { ...tipo.bodyBold, letterSpacing: 2, marginBottom: 4 },
});
