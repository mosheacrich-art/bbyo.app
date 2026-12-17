import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { colors, fontSize, radius, tipo } from '@bbyo/theme';

type Props<T extends string> = {
  opciones: readonly { valor: T; texto: string }[];
  valor: T;
  onCambio: (valor: T) => void;
};

/** Selector de dos o tres vistas en forma de píldora (p. ej. "Te pedimos / Te entregamos"). */
export function Segmentos<T extends string>({ opciones, valor, onCambio }: Props<T>) {
  return (
    <View style={styles.segmentos} accessibilityRole="tablist">
      {opciones.map((o) => {
        const activo = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            onPress={() => {
              if (activo) return;
              if (Platform.OS !== 'web') Haptics.selectionAsync();
              onCambio(o.valor);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: activo }}
            style={[styles.segmento, activo && styles.segmentoActivo]}
          >
            <Text style={[styles.texto, activo && styles.textoActivo]} numberOfLines={1}>
              {o.texto}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segmentos: {
    flexDirection: 'row',
    backgroundColor: colors.fill,
    borderRadius: radius.pill,
    padding: 3,
  },
  segmento: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  segmentoActivo: {
    backgroundColor: colors.white,
    shadowColor: colors.marcaOscura,
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  texto: { ...tipo.bodySemiBold, fontSize: fontSize.body - 1, color: colors.inkMuted },
  textoActivo: { ...tipo.bodyBold, color: colors.marca },
});
