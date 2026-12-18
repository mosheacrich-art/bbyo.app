import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Redirect, router } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { colors, fontSize, radius, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { Logotipo } from '@/components/Logotipo';
import { FondoMarca } from '@/components/FondoMarca';
import { Boton } from '@/components/Boton';
import { Aviso } from '@/components/Aviso';
import { destinoDe, useCuenta } from '@/lib/cuenta';

/**
 * Cuenta pedida y todavía sin aceptar: no se ve nada de BBYO, solo que el board la está revisando.
 * La app lo comprueba sola (al volver a ella y cada minuto) y también con el botón; en cuanto la aceptan, entra.
 */
export default function Pendiente() {
  const cuenta = useCuenta();
  const insets = useSafeAreaInsets();
  const [comprobando, setComprobando] = useState(false);
  const [sigue, setSigue] = useState(false);
  const entrada = useRef(new Animated.Value(0)).current;
  const pulso = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(entrada, { toValue: 1, duration: 520, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }).start();
    const latido = Animated.loop(
      Animated.sequence([
        Animated.timing(pulso, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulso, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    latido.start();
    return () => latido.stop();
  }, [entrada, pulso]);

  const { estado, restaurada } = cuenta;
  if (estado.fase === 'fuera' && !restaurada) return null;
  if (estado.fase !== 'pendiente') return <Redirect href={destinoDe(estado.fase === 'fuera' ? null : estado.fase)} />;

  async function comprobar() {
    if (estado.fase !== 'pendiente') return;
    setSigue(false);
    setComprobando(true);
    const r = await cuenta.entrar(estado.token);
    setComprobando(false);
    if (r === 'pendiente' || r === 'red') setSigue(r === 'pendiente');
    else router.replace(destinoDe(r));
  }

  const salir = async () => {
    await cuenta.salir();
    router.replace('/login');
  };

  return (
    <View style={styles.fondo}>
      <StatusBar style="light" />
      <FondoMarca />
      <View style={[styles.marca, { paddingTop: insets.top }]}>
        <Logotipo tono="claro" alto={48} />
      </View>

      <Animated.View
        style={[styles.hoja, { paddingBottom: insets.bottom + spacing.lg }, { opacity: entrada, transform: [{ translateY: entrada.interpolate({ inputRange: [0, 1], outputRange: [48, 0] }) }] }]}
      >
        <View style={styles.reloj}>
          <Animated.View style={[styles.onda, { opacity: pulso.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: pulso.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] }) }] }]} />
          <Feather name="clock" size={26} color={colors.marca} />
        </View>
        <Text style={styles.antetitulo}>{t.pendiente.antetitulo.toUpperCase()}</Text>
        <Text style={styles.titulo} accessibilityRole="header">
          {t.pendiente.titulo}
        </Text>
        <Text style={styles.texto}>{t.pendiente.texto(estado.chapter)}</Text>
        <Text style={styles.nota}>{t.pendiente.queVeras}</Text>
        {sigue ? <Aviso tipo="info" texto={t.pendiente.sigue} /> : null}
        <Boton titulo={t.pendiente.comprobar} tituloCargando={t.pendiente.comprobando} cargando={comprobando} onPress={comprobar} />
        <Boton variante="texto" titulo={t.pendiente.salir} onPress={salir} style={{ alignSelf: 'center' }} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.marca },
  marca: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 120 },
  hoja: { backgroundColor: colors.white, borderTopLeftRadius: radius.xl + 4, borderTopRightRadius: radius.xl + 4, paddingHorizontal: spacing.lg + 4, paddingTop: spacing.xl, gap: spacing.md },
  reloj: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.suave, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  onda: { position: 'absolute', width: 64, height: 64, borderRadius: 32, backgroundColor: colors.acento },
  antetitulo: { ...tipo.bodyBold, fontSize: fontSize.micro, letterSpacing: 1.4, color: colors.lox },
  titulo: { ...tipo.heading, fontSize: fontSize.title, lineHeight: 34, letterSpacing: -0.8, color: colors.inkTitle },
  texto: { ...tipo.body, fontSize: fontSize.body + 1, lineHeight: 25, color: colors.ink },
  nota: { ...tipo.body, fontSize: fontSize.caption + 1, lineHeight: 21, color: colors.inkMuted, marginBottom: spacing.xs },
});
