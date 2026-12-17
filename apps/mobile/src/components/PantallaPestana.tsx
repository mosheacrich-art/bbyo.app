import { useRef, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import Feather from '@expo/vector-icons/Feather';
import { colors, fontSize, spacing, tipo } from '@bbyo/theme';
import { useCuenta } from '@/lib/cuenta';
import { useSubirAlInicio } from '@/lib/pestanaActiva';
import { t } from '@bbyo/i18n';

type Props = {
  titulo: string;
  subtitulo?: string;
  derecha?: ReactNode;
  /** Acción en su propia fila, encima del título (p. ej. «Entrar» en la parte pública). */
  arriba?: ReactNode;
  /** Pantallas que se abren encima de las pestañas (avisos, citas): botón «Volver». */
  volver?: () => void;
  children: ReactNode;
};

/** Estructura de las pantallas con pestañas: título grande, fondo gris y contenido con scroll. */
export function PantallaPestana({ titulo, subtitulo, derecha, arriba, volver, children }: Props) {
  const { estado } = useCuenta();
  const etiqueta = estado.fase === 'dentro' && estado.datos.yo.esPrueba ? t.comun.cuentaPrueba : null;
  const lista = useRef<ComponentRef<typeof ScrollView>>(null);
  useSubirAlInicio(lista);
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" />
      <ScrollView ref={lista} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {volver ? (
          <Pressable onPress={volver} accessibilityRole="button" accessibilityLabel={t.comun.volver} hitSlop={12} style={styles.volver}>
            <Feather name="chevron-left" size={20} color={colors.marca} />
            <Text style={styles.volverTexto}>{t.comun.volver}</Text>
          </Pressable>
        ) : null}
        {arriba ? <View style={styles.arriba}>{arriba}</View> : null}
        <View style={styles.cabecera}>
          <View style={styles.titulos}>
            {etiqueta ? <Text style={styles.demo}>{etiqueta}</Text> : null}
            <Text style={styles.titulo} accessibilityRole="header">
              {titulo}
            </Text>
            {subtitulo ? <Text style={styles.subtitulo}>{subtitulo}</Text> : null}
          </View>
          {derecha}
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.canvasApp,
  },
  scroll: {
    paddingHorizontal: spacing.lg - 4,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.lg + 4,
  },
  volver: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, alignSelf: 'flex-start', marginBottom: -spacing.md },
  volverTexto: { ...tipo.bodySemiBold, fontSize: fontSize.body, color: colors.marca },
  arriba: { alignItems: 'flex-end', marginBottom: -spacing.md },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  titulos: {
    flex: 1,
    gap: 2,
  },
  demo: {
    ...tipo.bodySemiBold,
    fontSize: fontSize.caption - 1,
    color: colors.marca,
    marginBottom: 2,
  },
  titulo: {
    ...tipo.heading,
    fontSize: fontSize.largeTitle,
    lineHeight: 40,
    letterSpacing: -1,
    color: colors.inkTitle,
  },
  subtitulo: {
    ...tipo.body,
    fontSize: fontSize.body,
    color: colors.inkMuted,
  },
});
