import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { colors, fontSize, radius, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { Boton } from '@/components/Boton';

/** Algo que existe pero que solo ven los miembros (fotos, toolbox): un candado y cómo hacerse miembro. */
export function SoloMiembros({ icono, texto }: { icono: keyof typeof Feather.glyphMap; texto: string }) {
  return (
    <View style={styles.caja}>
      <View style={styles.circulo}>
        <Feather name={icono} size={24} color={colors.marca} />
        <View style={styles.candado}>
          <Feather name="lock" size={12} color={colors.white} />
        </View>
      </View>
      <Text style={styles.texto}>{texto}</Text>
      <Boton variante="texto" titulo={t.eventos.hazteMiembro} onPress={() => router.push('/unete')} style={styles.boton} />
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { alignItems: 'center', gap: spacing.sm + 2, paddingVertical: spacing.xl, paddingHorizontal: spacing.lg, backgroundColor: colors.white, borderRadius: radius.xl },
  circulo: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.suave, alignItems: 'center', justifyContent: 'center' },
  candado: { position: 'absolute', right: -4, bottom: -4, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.lox, borderWidth: 2, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  texto: { ...tipo.body, fontSize: fontSize.body, lineHeight: 23, color: colors.inkMuted, textAlign: 'center' },
  boton: { alignSelf: 'center' },
});
