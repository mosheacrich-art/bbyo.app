import { StyleSheet, Text, View } from 'react-native';
import { colors, tipo } from '@bbyo/theme';

type Props = {
  nombre: string;
  apellidos?: string;
  tamano?: number;
  /** `marca`: sobre fondo claro · `suave`: sobre la cabecera índigo. */
  tono?: 'marca' | 'suave';
};

export function Avatar({ nombre, apellidos = '', tamano = 44, tono = 'marca' }: Props) {
  const iniciales = `${nombre.charAt(0)}${apellidos.charAt(0)}`.toUpperCase();
  const petroleo = tono === 'marca';
  return (
    <View
      style={[
        styles.circulo,
        {
          width: tamano,
          height: tamano,
          borderRadius: tamano / 2,
          backgroundColor: petroleo ? colors.marca : colors.suave,
        },
      ]}
    >
      <Text style={[styles.iniciales, { fontSize: tamano * 0.38, color: petroleo ? colors.white : colors.marca }]}>
        {iniciales}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circulo: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iniciales: {
    ...tipo.bodyBold,
    letterSpacing: 0.5,
  },
});
