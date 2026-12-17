import { Pressable, StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { shadow, colors, fontSize, tipo } from '@bbyo/theme';

type Props = {
  icono: keyof typeof Feather.glyphMap;
  etiqueta: string;
  onPress: () => void;
  /** Número en la esquina (avisos sin leer). Si es 0 no se muestra. */
  insignia?: number;
  /** "claro" sobre la cabecera índigo. */
  tono?: 'claro' | 'oscuro';
};

/** Botón redondo de cabecera (citas, avisos), de 44 px para que se pulse bien. */
export function BotonIcono({ icono, etiqueta, onPress, insignia = 0, tono = 'oscuro' }: Props) {
  const claro = tono === 'claro';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      hitSlop={4}
      style={({ pressed }) => [styles.boton, claro && styles.botonClaro, pressed && (claro ? styles.pulsadoClaro : styles.pulsado)]}
    >
      <Feather name={icono} size={19} color={claro ? colors.white : colors.marca} />
      {insignia > 0 ? (
        <View style={[styles.insignia, claro && styles.insigniaClaro]}>
          <Text style={styles.insigniaTexto}>{insignia > 9 ? '9+' : insignia}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  boton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: 'transparent',
    ...shadow.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulsado: { backgroundColor: colors.suave },
  botonClaro: { backgroundColor: colors.cristalSobreMarca, borderColor: colors.lineaSobreMarca },
  pulsadoClaro: { backgroundColor: colors.lineaSobreMarca },
  insigniaClaro: { borderColor: colors.marca },
  insignia: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.acento,
    borderWidth: 2,
    borderColor: colors.canvasApp,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insigniaTexto: { ...tipo.bodyBold, fontSize: fontSize.micro - 1, color: colors.marcaOscura },
});
