import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Feather from '@expo/vector-icons/Feather';
import { colors, fontSize, radius, shadow, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';

type Props = {
  /** Texto pequeño encima del título (p. ej. «Etapa 1 de 5»). */
  etiqueta?: string | null;
  titulo?: string;
  subtitulo?: string;
  /** Cabecera propia en lugar de etiqueta, título y subtítulo. */
  cabecera?: ReactNode;
  /** Franja fija al pie de la ventana (p. ej. anterior / siguiente). */
  pie?: ReactNode;
  children: ReactNode;
};

type Cerrar = (despues?: () => void) => void;
const Contexto = createContext<Cerrar>(() => {});

/** Dentro de una ventana emergente: la cierra con su animación y, si se pasa, hace algo después (ir a otra pantalla). */
export function useCerrarEmergente(): Cerrar {
  return useContext(Contexto);
}

/**
 * Ventana emergente: una tarjeta centrada sobre la pantalla en la que estaba la persona, que se ve
 * oscurecida detrás. Aparece creciendo y se cierra encogiéndose, con la X o tocando fuera.
 * La ruta que la usa va con `presentation: 'transparentModal'` (ver `app/_layout.tsx`).
 */
export function Emergente({ etiqueta, titulo, subtitulo, cabecera, pie, children }: Props) {
  const avance = useRef(new Animated.Value(0)).current;
  const cerrando = useRef(false);

  useEffect(() => {
    Animated.spring(avance, { toValue: 1, useNativeDriver: true, damping: 18, stiffness: 240, mass: 0.9 }).start();
  }, [avance]);

  const cerrar = useCallback<Cerrar>(
    (despues) => {
      if (cerrando.current) return;
      cerrando.current = true;
      Animated.timing(avance, { toValue: 0, duration: 170, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => {
        if (router.canGoBack()) router.back();
        else router.replace('/inicio');
        despues?.();
      });
    },
    [avance],
  );

  return (
    <Contexto.Provider value={cerrar}>
      <View style={styles.pantalla}>
        <StatusBar style="light" />
        <Animated.View style={[styles.velo, { opacity: avance }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => cerrar()} accessibilityRole="button" accessibilityLabel={t.comun.cerrar} />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.tarjeta,
            { opacity: avance, transform: [{ scale: avance.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] },
          ]}
        >
          <View style={styles.cabecera}>
            <View style={styles.titulos}>
              {cabecera ?? (
                <>
                  {etiqueta ? <Text style={styles.etiqueta}>{etiqueta}</Text> : null}
                  {titulo ? (
                    <Text style={styles.titulo} accessibilityRole="header">
                      {titulo}
                    </Text>
                  ) : null}
                  {subtitulo ? <Text style={styles.subtitulo}>{subtitulo}</Text> : null}
                </>
              )}
            </View>
            <Pressable
              onPress={() => cerrar()}
              accessibilityRole="button"
              accessibilityLabel={t.comun.cerrar}
              hitSlop={8}
              style={({ pressed }) => [styles.cerrar, pressed && styles.cerrarPulsado]}
            >
              <Feather name="x" size={18} color={colors.inkMuted} />
            </Pressable>
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.contenido} showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
          {pie}
        </Animated.View>
      </View>
    </Contexto.Provider>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.md },
  velo: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  tarjeta: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '84%',
    borderRadius: radius.xl + 2,
    backgroundColor: colors.white,
    overflow: 'hidden',
    ...shadow.hero,
  },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
    paddingTop: spacing.md + 4,
    paddingBottom: spacing.sm,
  },
  titulos: { flex: 1, gap: 2, paddingTop: 2 },
  etiqueta: { ...tipo.bodySemiBold, fontSize: fontSize.caption, color: colors.marca },
  titulo: { ...tipo.heading, fontSize: fontSize.title, lineHeight: 33, letterSpacing: -0.8, color: colors.inkTitle },
  subtitulo: { ...tipo.body, fontSize: fontSize.body - 1, color: colors.inkMuted },
  cerrar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  cerrarPulsado: { opacity: 0.6, transform: [{ scale: 0.92 }] },
  scroll: { flexGrow: 0 },
  contenido: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.lg },
});
