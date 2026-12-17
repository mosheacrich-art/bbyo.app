import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing, tipo } from '@bbyo/theme';

type Props = {
  titulo: string;
  accion?: { texto: string; onPress: () => void };
};

/** Título de sección, grueso, con una acción opcional a la derecha. */
export function SeccionTitulo({ titulo, accion }: Props) {
  return (
    <View style={styles.fila}>
      <Text style={styles.titulo} accessibilityRole="header">
        {titulo}
      </Text>
      {accion ? (
        <Pressable onPress={accion.onPress} accessibilityRole="button" hitSlop={10} style={styles.accion}>
          <Text style={styles.accionTexto}>{accion.texto}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: spacing.sm + 4,
    minHeight: 28,
  },
  titulo: {
    ...tipo.heading,
    fontSize: fontSize.h2,
    lineHeight: 27,
    letterSpacing: -0.5,
    color: colors.inkTitle,
  },
  accion: {
    minHeight: 32,
    justifyContent: 'center',
  },
  accionTexto: {
    ...tipo.bodySemiBold,
    fontSize: fontSize.caption + 2,
    color: colors.marca,
  },
});
