import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors, fontSize, radius, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { erroresPorCampo, loginSchema } from '@bbyo/shared';
import { Logotipo } from '@/components/Logotipo';
import { FondoMarca } from '@/components/FondoMarca';
import { Campo } from '@/components/Campo';
import { Boton } from '@/components/Boton';
import { Aviso } from '@/components/Aviso';
import { api } from '@/lib/api';
import { guardarSesion } from '@/lib/sesion';
import { destinoDe, useCuenta } from '@/lib/cuenta';

/**
 * La primera pantalla de la app: sin cuenta no se ve nada de BBYO. Se entra, o se pide una cuenta
 * (que el board del chapter tiene que aceptar).
 */
export default function Login() {
  const cuenta = useCuenta();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [ayuda, setAyuda] = useState(false);
  const [cargando, setCargando] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);
  const insets = useSafeAreaInsets();
  /** La hoja blanca sube y la marca aparece. */
  const entrada = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(entrada, { toValue: 1, duration: 520, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }).start();
  }, [entrada]);

  async function entrar() {
    setErrorGeneral(null);
    const datos = loginSchema.safeParse({ email, password });
    if (!datos.success) {
      setErrores(erroresPorCampo(datos.error));
      return;
    }
    setErrores({});
    setCargando(true);
    const res = await api.iniciarSesion(datos.data);
    if (!res.ok) {
      setCargando(false);
      setErrorGeneral(res.error === 'credenciales' ? t.login.errorCredenciales : t.login.errorGenerico);
      return;
    }
    await guardarSesion(res.valor);
    const r = await cuenta.entrar(res.valor);
    setCargando(false);
    setPassword('');
    if (r === 'dentro' || r === 'cambiar' || r === 'pendiente') router.replace(destinoDe(r));
    else setErrorGeneral(r === 'sesion' ? t.login.sesionCaducada : t.login.errorGenerico);
  }

  return (
    <View style={styles.fondo}>
      <StatusBar style="light" />
      <FondoMarca />
      <View style={[styles.marca, { paddingTop: insets.top }]}>
        <Animated.View style={{ opacity: entrada, transform: [{ scale: entrada.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }}>
          <Logotipo tono="claro" alto={62} />
        </Animated.View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View
          style={[
            styles.hoja,
            { paddingBottom: insets.bottom + spacing.lg },
            { opacity: entrada, transform: [{ translateY: entrada.interpolate({ inputRange: [0, 1], outputRange: [48, 0] }) }] },
          ]}
        >
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.formulario} bounces={false}>
            <Text style={styles.titulo} accessibilityRole="header">
              {t.login.titulo}
            </Text>

            {errorGeneral ? <Aviso texto={errorGeneral} /> : null}

            <Campo
              etiqueta={t.login.email}
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                if (errores.email) setErrores((e) => ({ ...e, email: '' }));
              }}
              error={errores.email || undefined}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="username"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />

            <View>
              <Campo
                ref={passwordRef}
                etiqueta={t.login.password}
                value={password}
                onChangeText={(v) => {
                  setPassword(v);
                  if (errores.password) setErrores((e) => ({ ...e, password: '' }));
                }}
                error={errores.password || undefined}
                secreto
                autoCapitalize="none"
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={entrar}
              />
              <Boton variante="texto" titulo={t.login.olvidada} onPress={() => setAyuda((a) => !a)} style={styles.olvidada} />
              {ayuda ? <Aviso tipo="info" texto={t.login.olvidadaTexto} /> : null}
            </View>

            <Boton titulo={t.login.entrar} tituloCargando={t.login.entrando} cargando={cargando} onPress={entrar} />

            <View style={styles.sinCuenta}>
              <Text style={styles.sinCuentaTexto}>{t.login.sinCuenta}</Text>
              <Boton variante="texto" titulo={t.login.crearCuenta} onPress={() => router.push('/registro')} />
            </View>
            <Text style={styles.privado}>{t.login.privado}</Text>
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.marca },
  marca: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 150 },
  hoja: { backgroundColor: colors.white, borderTopLeftRadius: radius.xl + 4, borderTopRightRadius: radius.xl + 4 },
  formulario: { paddingHorizontal: spacing.lg + 4, paddingTop: spacing.xl, gap: spacing.md + 4 },
  titulo: { ...tipo.heading, fontSize: fontSize.title, lineHeight: 34, letterSpacing: -0.6, color: colors.inkTitle, marginBottom: spacing.xs },
  olvidada: { alignSelf: 'flex-end', marginTop: spacing.xs },
  sinCuenta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', columnGap: spacing.sm },
  sinCuentaTexto: { ...tipo.body, fontSize: fontSize.body, color: colors.inkMuted },
  privado: { ...tipo.body, fontSize: fontSize.caption, color: colors.inkMuted, textAlign: 'center', marginTop: -spacing.sm },
});
