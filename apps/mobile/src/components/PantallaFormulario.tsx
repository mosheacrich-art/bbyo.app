import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { colors, fontSize, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { Logotipo } from './Logotipo';

type Props = {
  titulo: string;
  texto?: string;
  /** La pantalla de iniciar sesión es la primera: no tiene a dónde volver. */
  sinVolver?: boolean;
  children: ReactNode;
};

/** Estructura común de las pantallas de acceso: volver, logotipo, título y formulario. */
export function PantallaFormulario({ titulo, texto, sinVolver = false, children }: Props) {
  const volver = () => (router.canGoBack() ? router.back() : router.replace('/login'));

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.cabecera}>
            {sinVolver ? <View /> : <Pressable
              onPress={volver}
              accessibilityRole="button"
              accessibilityLabel={t.comun.volver}
              hitSlop={12}
              style={({ pressed }) => [styles.volver, pressed ? styles.volverPulsado : null]}
            >
              <Text style={styles.volverTexto}>‹ {t.comun.volver}</Text>
            </Pressable>}
            <Logotipo tono="oscuro" alto={26} />
          </View>

          <Text style={styles.titulo} accessibilityRole="header">
            {titulo}
          </Text>
          {texto ? <Text style={styles.texto}>{texto}</Text> : null}

          <View style={styles.formulario}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.white,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    marginBottom: spacing.lg,
  },
  volver: {
    minHeight: 44,
    justifyContent: 'center',
    paddingRight: spacing.sm,
    borderRadius: 8,
  },
  volverPulsado: {
    opacity: 0.6,
  },
  volverTexto: {
    ...tipo.bodySemiBold,
    fontSize: fontSize.body,
    color: colors.marca,
  },
  titulo: {
    ...tipo.heading,
    fontSize: fontSize.title,
    lineHeight: 36,
    color: colors.ink,
  },
  texto: {
    ...tipo.body,
    fontSize: fontSize.body,
    lineHeight: 24,
    color: colors.inkMuted,
    marginTop: spacing.sm,
  },
  formulario: {
    marginTop: spacing.xl,
    gap: spacing.lg,
  },
});
