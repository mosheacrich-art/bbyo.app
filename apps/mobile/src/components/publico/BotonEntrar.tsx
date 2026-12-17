import { Pressable, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { colors, fontSize, radius, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { useCuenta } from '@/lib/cuenta';

/** Acceso de los miembros a su zona, en la cabecera de la parte pública. Con la sesión abierta, vuelve directo a su inicio. */
export function BotonEntrar({ tono = 'claro' }: { tono?: 'oscuro' | 'claro' }) {
  const claro = tono === 'claro';
  const dentro = useCuenta().estado.fase === 'dentro';
  const texto = dentro ? t.pestanas.inicio : t.publico.entrar;
  return (
    <Pressable
      onPress={() => (dentro ? router.navigate('/inicio') : router.push('/login'))}
      accessibilityRole="button"
      accessibilityLabel={texto}
      hitSlop={6}
      style={({ pressed }) => [styles.boton, claro && styles.claro, pressed && styles.pulsado]}
    >
      <Feather name={dentro ? 'home' : 'user'} size={16} color={claro ? colors.marcaOscura : colors.white} />
      <Text style={[styles.texto, claro && styles.textoClaro]}>{texto}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  boton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.marca },
  pulsado: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  /** Sobre una foto o sobre índigo: blanco con el texto oscuro. */
  claro: { backgroundColor: colors.white },
  texto: { ...tipo.bodyBold, fontSize: fontSize.caption + 1, color: colors.white },
  textoClaro: { color: colors.marcaOscura },
});
