import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing, tipo } from '@bbyo/theme';

type Props = {
  texto: string;
  tipo?: 'error' | 'info';
};

/** Mensaje destacado encima de un formulario (error del servidor, confirmación de envío). */
export function Aviso({ texto, tipo = 'error' }: Props) {
  const esError = tipo === 'error';
  return (
    <View
      accessibilityRole={esError ? 'alert' : 'summary'}
      accessibilityLiveRegion="polite"
      style={[
        styles.caja,
        { backgroundColor: esError ? colors.dangerSoft : colors.suave },
      ]}
    >
      <Text style={[styles.texto, { color: esError ? colors.danger : colors.marcaOscura }]}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  caja: {
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md,
  },
  texto: {
    ...tipo.bodySemiBold,
    fontSize: fontSize.body,
    lineHeight: 22,
  },
});
