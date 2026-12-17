import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { colors, festivos, fontSize, radius, shadow, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { SeccionTitulo } from '@/components/SeccionTitulo';
import { Tarjeta } from '@/components/Tarjeta';
import { Revelar, useSinMovimiento } from '@/components/Revelar';
import { CarruselEventos } from '@/components/CarruselEventos';
import { Hueco, Vacio } from '@/components/Estado';
import { MARGEN_PORTADA, PantallaPortada } from '@/components/publico/PantallaPortada';
import { useCuenta } from '@/lib/cuenta';
import { usePortada } from '@/lib/portada';

type Icono = keyof typeof Feather.glyphMap;

/** Portada de la app: el lema sobre las fotos que suben los jefes, el acceso de los miembros y lo que viene. */
export default function Descubre() {
  const p = t.publico;
  const { portada, fase, recargar } = usePortada();
  const dentro = useCuenta().estado.fase === 'dentro';
  const [cifrasVistas, setCifrasVistas] = useState(false);

  return (
    <PantallaPortada tamano="grande" fotos={portada.fotos} antetitulo={p.antetitulo} titulo={portada.titulo} subtitulo={portada.subtitulo}>
      <Revelar retraso={350}>
        <Pressable
          onPress={() => (dentro ? router.navigate('/inicio') : router.push('/login'))}
          accessibilityRole="button"
          accessibilityLabel={p.entrar}
          style={({ pressed }) => [styles.entrar, pressed && styles.pulsada]}
        >
          <View style={styles.entrarTextos}>
            <Text style={styles.entrarTitulo}>{p.yaSoyMiembro}</Text>
            <Text style={styles.entrarTexto}>{p.yaSoyMiembroTexto}</Text>
          </View>
          <View style={styles.flecha}>
            <Feather name="arrow-right" size={20} color={colors.white} />
          </View>
        </Pressable>
      </Revelar>

      <Revelar retraso={450}>
        <SeccionTitulo titulo={p.proximos} />
        <Text style={styles.intro}>{p.proximosTexto}</Text>
        {fase === 'cargando' ? (
          <View style={styles.huecos}>
            <Hueco alto={300} ancho={188} />
            <Hueco alto={300} ancho={188} />
          </View>
        ) : fase === 'error' ? (
          <Vacio icono="wifi-off" texto={t.comun.sinConexion} reintentar={recargar} />
        ) : portada.eventos.length === 0 ? (
          <Vacio icono="calendar" texto={p.sinEventos} />
        ) : (
          <CarruselEventos eventos={portada.eventos} margen={MARGEN_PORTADA} />
        )}
      </Revelar>

      <View>
        <Revelar>
          <SeccionTitulo titulo={p.queEs} />
        </Revelar>
        <View style={styles.pila}>
          {p.pilares.map((pilar, i) => (
            <Revelar key={pilar.titulo} retraso={i * 90}>
              <Tarjeta style={styles.pilar}>
                <View style={[styles.pilarIcono, { backgroundColor: festivos[(i * 2 + 1) % festivos.length] }]}>
                  <Feather name={pilar.icono as Icono} size={22} color={colors.white} />
                </View>
                <View style={styles.pilarTextos}>
                  <Text style={styles.pilarTitulo}>{pilar.titulo}</Text>
                  <Text style={styles.parrafo}>{pilar.texto}</Text>
                </View>
              </Tarjeta>
            </Revelar>
          ))}
        </View>
      </View>

      {fase === 'listo' ? (
        <Revelar alVer={() => setCifrasVistas(true)}>
          <View style={styles.cifras}>
            <Text style={styles.cifrasTitulo}>{p.enCifras.toUpperCase()}</Text>
            <View style={styles.cifrasFila}>
              <Cifra hasta={portada.chapters.length} texto={p.cifraChapters} enMarcha={cifrasVistas} />
              <View style={styles.cifrasLinea} />
              <Cifra hasta={portada.eventos.length} texto={p.cifraEventos} enMarcha={cifrasVistas} />
            </View>
          </View>
        </Revelar>
      ) : null}

      {portada.enlaces.length > 0 ? (
        <Revelar>
          <SeccionTitulo titulo={p.enlaces} />
          <Tarjeta style={styles.enlaces}>
            {portada.enlaces.map((e, i) => (
              <Pressable
                key={e.id}
                onPress={() => Linking.openURL(e.url).catch(() => {})}
                accessibilityRole="link"
                accessibilityLabel={e.titulo}
                style={({ pressed }) => [styles.enlace, i > 0 && styles.separado, pressed && styles.enlacePulsado]}
              >
                <View style={styles.enlaceTextos}>
                  <Text style={styles.enlaceTitulo}>{e.titulo}</Text>
                  {e.nota ? <Text style={styles.nota}>{e.nota}</Text> : null}
                </View>
                <Feather name="arrow-up-right" size={18} color={colors.inkMuted} />
              </Pressable>
            ))}
          </Tarjeta>
        </Revelar>
      ) : null}

      <Text style={styles.propuesta}>{p.propuesta}</Text>
    </PantallaPortada>
  );
}

/** Un número que cuenta desde cero la primera vez que entra en pantalla. */
function Cifra({ hasta, texto, enMarcha }: { hasta: number; texto: string; enMarcha: boolean }) {
  const sinMovimiento = useSinMovimiento();
  const [valor, setValor] = useState(0);
  const avance = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!enMarcha) return;
    if (sinMovimiento) {
      setValor(hasta);
      return;
    }
    const id = avance.addListener(({ value }) => setValor(Math.round(value * hasta)));
    avance.setValue(0);
    Animated.timing(avance, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => avance.removeListener(id);
  }, [enMarcha, hasta, sinMovimiento, avance]);

  return (
    <View style={styles.cifra} accessible accessibilityLabel={`${hasta} ${texto}`}>
      <Text style={styles.cifraNumero}>{valor}</Text>
      <Text style={styles.cifraTexto}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pulsada: { transform: [{ scale: 0.98 }], opacity: 0.95 },
  entrar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    paddingVertical: spacing.md + 2,
    paddingLeft: spacing.lg - 2,
    paddingRight: spacing.md,
    ...shadow.hero,
  },
  entrarTextos: { flex: 1, gap: 3 },
  entrarTitulo: { ...tipo.heading, fontSize: fontSize.lead, letterSpacing: -0.3, color: colors.inkTitle },
  entrarTexto: { ...tipo.body, fontSize: fontSize.caption + 1, lineHeight: 19, color: colors.inkMuted },
  flecha: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.marca, alignItems: 'center', justifyContent: 'center' },

  intro: { ...tipo.body, fontSize: fontSize.body - 1, lineHeight: 22, color: colors.inkMuted, marginTop: -spacing.sm, marginBottom: spacing.md, paddingHorizontal: spacing.xs },
  huecos: { flexDirection: 'row', gap: spacing.sm + 4, overflow: 'hidden' },
  pila: { gap: spacing.sm + 4 },
  parrafo: { ...tipo.body, fontSize: fontSize.body - 1, lineHeight: 22, color: colors.inkMuted },

  pilar: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md + 2 },
  pilarIcono: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  pilarTextos: { flex: 1, gap: 2 },
  pilarTitulo: { ...tipo.heading, fontSize: fontSize.lead, letterSpacing: -0.4, color: colors.inkTitle },

  cifras: { backgroundColor: colors.marca, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.md, overflow: 'hidden' },
  cifrasTitulo: { ...tipo.bodyBold, fontSize: fontSize.micro + 1, letterSpacing: 1.4, color: colors.acento },
  cifrasFila: { flexDirection: 'row', alignItems: 'center' },
  cifrasLinea: { width: 1, alignSelf: 'stretch', backgroundColor: colors.lineaSobreMarca, marginHorizontal: spacing.lg },
  cifra: { flex: 1, gap: 2 },
  cifraNumero: { ...tipo.heading, fontSize: 52, lineHeight: 56, letterSpacing: -2.5, color: colors.white, fontVariant: ['tabular-nums'] },
  cifraTexto: { ...tipo.bodySemiBold, fontSize: fontSize.caption + 1, color: colors.suave },

  enlaces: { paddingVertical: spacing.xs, paddingHorizontal: spacing.lg - 2 },
  enlace: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 60, paddingVertical: spacing.sm + 4 },
  enlacePulsado: { opacity: 0.6 },
  separado: { borderTopWidth: 1, borderTopColor: colors.hairline },
  enlaceTextos: { flex: 1, gap: 2 },
  enlaceTitulo: { ...tipo.bodySemiBold, fontSize: fontSize.body, color: colors.ink },
  nota: { ...tipo.body, fontSize: fontSize.caption, color: colors.inkMuted },
  propuesta: { ...tipo.body, fontSize: fontSize.caption - 1, color: colors.inkMuted, textAlign: 'center' },
});
