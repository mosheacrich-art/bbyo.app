import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View, type TextInputInstance } from 'react-native';
import { router } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { colors, fontSize, radius, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { erroresPorCampo, fechaDeTexto, PASSWORD_MIN, registroSchema } from '@bbyo/shared';
import { PantallaFormulario } from '@/components/PantallaFormulario';
import { BarraProgreso } from '@/components/BarraProgreso';
import { Campo } from '@/components/Campo';
import { Boton } from '@/components/Boton';
import { Aviso } from '@/components/Aviso';
import { Cargando } from '@/components/Estado';
import { api } from '@/lib/api';
import { guardarSesion } from '@/lib/sesion';
import { destinoDe, useCuenta } from '@/lib/cuenta';
import { usePedir } from '@/lib/usePedir';

/** Qué campos se comprueban en cada paso, antes de dejar pasar al siguiente. */
const CAMPOS = [['nombre', 'nacimiento'], ['chapterId', 'referencia'], ['email', 'password', 'repetir']] as const;

/**
 * Pedir una cuenta, en tres pasos: quién eres, tu chapter y tu acceso. No se sube ningún documento.
 * La cuenta nace pendiente: al enviarla se entra, pero solo a la pantalla de espera, hasta que el board la acepta.
 */
export default function Registro() {
  const cuenta = useCuenta();
  const [paso, setPaso] = useState(0);
  const [v, setV] = useState({ nombre: '', nacimiento: '', chapterId: '', referencia: '', email: '', password: '', repetir: '' });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const chapters = usePedir(() => api.chaptersRegistro(), []);
  const refs = { nacimiento: useRef<TextInputInstance>(null), password: useRef<TextInputInstance>(null), repetir: useRef<TextInputInstance>(null) };

  // Cada paso entra deslizándose desde el lado hacia el que se avanza.
  const entra = useRef(new Animated.Value(1)).current;
  const sentido = useRef(1);
  useEffect(() => {
    entra.setValue(0);
    Animated.timing(entra, { toValue: 1, duration: 340, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: true }).start();
  }, [paso, entra]);

  const poner = (campo: keyof typeof v) => (valor: string) => {
    setV((x) => ({ ...x, [campo]: valor }));
    if (errores[campo]) setErrores((e) => ({ ...e, [campo]: '' }));
  };

  /** Los datos como los quiere la API (la fecha, en AAAA-MM-DD) y los errores de los campos que se piden. */
  function comprobar(campos: readonly string[]) {
    const r = registroSchema.safeParse({ ...v, nacimiento: fechaDeTexto(v.nacimiento) ?? '' });
    const todos = r.success ? {} : erroresPorCampo(r.error);
    const mios = Object.fromEntries(Object.entries(todos).filter(([c]) => campos.includes(c)));
    setErrores(mios);
    return { ok: Object.keys(mios).length === 0, datos: r.success ? r.data : null };
  }

  function siguiente() {
    setErrorGeneral(null);
    if (!comprobar(CAMPOS[paso]!).ok) return;
    sentido.current = 1;
    setPaso((p) => p + 1);
  }

  function atras() {
    setErrorGeneral(null);
    if (paso === 0) return router.canGoBack() ? router.back() : router.replace('/login');
    sentido.current = -1;
    setPaso((p) => p - 1);
  }

  async function enviar() {
    setErrorGeneral(null);
    const { ok, datos } = comprobar(CAMPOS.flat());
    if (!ok || !datos) return;
    setEnviando(true);
    const r = await api.pedirCuenta(datos);
    if (!r.ok) {
      setEnviando(false);
      return setErrorGeneral(r.error === 'demasiadas' ? t.registro.errorDemasiadas : t.registro.errorGenerico);
    }
    // La API responde igual si ese correo ya tenía cuenta: se sabe al intentar entrar con la contraseña recién escrita.
    const sesion = await api.iniciarSesion({ email: datos.email, password: datos.password });
    if (!sesion.ok) {
      setEnviando(false);
      return setErrorGeneral(sesion.error === 'credenciales' ? t.registro.yaExiste : t.registro.errorGenerico);
    }
    await guardarSesion(sesion.valor);
    const entrada = await cuenta.entrar(sesion.valor);
    setEnviando(false);
    router.replace(destinoDe(entrada === 'red' || entrada === 'sesion' ? null : entrada));
  }

  const total = CAMPOS.length;
  const info = t.registro.pasos[paso]!;

  return (
    <PantallaFormulario titulo={info.titulo} texto={info.texto} sinVolver>
      <View style={styles.progreso}>
        <Text style={styles.paso}>{t.registro.paso(paso + 1, total).toUpperCase()}</Text>
        <BarraProgreso valor={(paso + 1) / total} />
      </View>

      {errorGeneral ? <Aviso texto={errorGeneral} /> : null}

      <Animated.View style={[styles.campos, { opacity: entra, transform: [{ translateX: entra.interpolate({ inputRange: [0, 1], outputRange: [28 * sentido.current, 0] }) }] }]}>
        {paso === 0 ? (
          <>
            <Campo
              etiqueta={t.registro.nombre}
              value={v.nombre}
              onChangeText={poner('nombre')}
              error={errores.nombre || undefined}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              onSubmitEditing={() => refs.nacimiento.current?.focus()}
            />
            <Campo
              ref={refs.nacimiento}
              etiqueta={t.registro.nacimiento}
              value={v.nacimiento}
              onChangeText={poner('nacimiento')}
              error={errores.nacimiento || undefined}
              ayuda={t.registro.nacimientoAyuda}
              placeholder="31/12/2010"
              keyboardType="numbers-and-punctuation"
              autoComplete="birthdate-full"
              returnKeyType="next"
              onSubmitEditing={siguiente}
            />
          </>
        ) : paso === 1 ? (
          <>
            <View style={styles.grupo}>
              <Text style={styles.etiqueta}>{t.registro.chapter}</Text>
              {chapters.estado.fase === 'cargando' ? (
                <Cargando />
              ) : chapters.estado.fase === 'error' ? (
                <>
                  <Aviso texto={t.registro.sinChapters} />
                  <Boton variante="texto" titulo={t.comun.reintentar} onPress={chapters.reintentar} />
                </>
              ) : (
                <View style={styles.chapters} accessibilityRole="radiogroup">
                  {chapters.estado.valor.map((c) => {
                    const elegido = v.chapterId === c.id;
                    return (
                      <Pressable
                        key={c.id}
                        onPress={() => poner('chapterId')(c.id)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: elegido }}
                        accessibilityLabel={c.nombre}
                        style={({ pressed }) => [styles.chapter, elegido && styles.chapterElegido, pressed && !elegido && styles.chapterPulsado]}
                      >
                        {elegido ? <Feather name="check" size={15} color={colors.white} /> : null}
                        <Text style={[styles.chapterTexto, elegido && styles.chapterTextoElegido]}>{c.nombre}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
              {errores.chapterId ? <Text style={styles.error}>{errores.chapterId}</Text> : null}
            </View>
            <Campo
              etiqueta={t.registro.referencia}
              value={v.referencia}
              onChangeText={poner('referencia')}
              error={errores.referencia || undefined}
              ayuda={t.registro.referenciaAyuda}
              autoCapitalize="sentences"
              returnKeyType="next"
              onSubmitEditing={siguiente}
            />
          </>
        ) : (
          <>
            <Campo
              etiqueta={t.registro.email}
              value={v.email}
              onChangeText={poner('email')}
              error={errores.email || undefined}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="username"
              returnKeyType="next"
              onSubmitEditing={() => refs.password.current?.focus()}
            />
            <Campo
              ref={refs.password}
              etiqueta={t.registro.password}
              value={v.password}
              onChangeText={poner('password')}
              error={errores.password || undefined}
              ayuda={t.registro.requisitos(PASSWORD_MIN)}
              secreto
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              passwordRules={`minlength: ${PASSWORD_MIN};`}
              returnKeyType="next"
              onSubmitEditing={() => refs.repetir.current?.focus()}
            />
            <Campo
              ref={refs.repetir}
              etiqueta={t.registro.repetir}
              value={v.repetir}
              onChangeText={poner('repetir')}
              error={errores.repetir || undefined}
              secreto
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={enviar}
            />
          </>
        )}
      </Animated.View>

      {paso < total - 1 ? <Boton titulo={t.registro.siguiente} onPress={siguiente} /> : <Boton titulo={t.registro.enviar} tituloCargando={t.registro.enviando} cargando={enviando} onPress={enviar} />}
      <Boton variante="texto" titulo={paso === 0 ? t.registro.yaTengo : t.registro.atras} onPress={atras} style={{ alignSelf: 'center' }} />
    </PantallaFormulario>
  );
}

const styles = StyleSheet.create({
  progreso: { gap: spacing.sm, marginTop: -spacing.sm },
  paso: { ...tipo.bodyBold, fontSize: fontSize.micro, letterSpacing: 1.2, color: colors.lox },
  campos: { gap: spacing.lg },
  grupo: { gap: spacing.sm },
  etiqueta: { ...tipo.bodySemiBold, fontSize: fontSize.body, color: colors.ink },
  chapters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chapter: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 46, paddingHorizontal: spacing.md + 2, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white },
  chapterElegido: { backgroundColor: colors.marca, borderColor: colors.marca },
  chapterPulsado: { backgroundColor: colors.suave },
  chapterTexto: { ...tipo.bodySemiBold, fontSize: fontSize.body, color: colors.ink },
  chapterTextoElegido: { color: colors.white },
  error: { ...tipo.bodySemiBold, fontSize: fontSize.caption + 1, color: colors.danger },
});
