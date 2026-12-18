import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Feather from '@expo/vector-icons/Feather';
import type { Evento } from '@bbyo/shared';
import { colors, fontSize, radius, shadow, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { Boton } from '@/components/Boton';
import { Aviso } from '@/components/Aviso';
import { BarraProgreso } from '@/components/BarraProgreso';
import { Confeti } from '@/components/Confeti';
import { FondoMarca } from '@/components/FondoMarca';
import { Cargando, Vacio } from '@/components/Estado';
import { Candado, Origen } from '@/components/TarjetaEvento';
import { api } from '@/lib/api';
import { useCuenta } from '@/lib/cuenta';
import { dia, fechaLarga, hora, mesCorto, precio, yaPaso } from '@/lib/fechas';
import { usePedir } from '@/lib/usePedir';

/**
 * Ficha de un evento: el cartel en grande, los datos y apuntarse. Solo con sesión.
 * Un evento solo para miembros lo ve también quien no lo es, pero con candado: sin lugar y sin poder apuntarse.
 */
export default function FichaEvento() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const cuenta = useCuenta();
  const token = cuenta.estado.fase === 'dentro' ? cuenta.estado.token : null;
  // El evento vive en los datos de la cuenta (cambia al momento al apuntarse); si no está ahí, se pide.
  const deLaCuenta = cuenta.estado.fase === 'dentro' ? cuenta.estado.datos.proximos.find((e) => e.id === id) : undefined;
  const pedido = usePedir(async () => (token ? api.evento(token, id) : ({ ok: false, error: 'sesion' } as const)), [token, id]);
  const evento = deLaCuenta ?? (pedido.estado.fase === 'listo' ? pedido.estado.valor : null);

  if (cuenta.estado.fase === 'fuera' && !cuenta.restaurada) return null;
  if (cuenta.estado.fase !== 'dentro') return <Redirect href={cuenta.estado.fase === 'pendiente' ? '/pendiente' : cuenta.estado.fase === 'cambiar' ? '/cambiar-password' : '/login'} />;

  if (!evento) {
    return (
      <View style={styles.pantalla}>
        <StatusBar style="dark" />
        <Volver oscuro />
        <View style={styles.espera}>{pedido.estado.fase === 'cargando' ? <Cargando /> : <Vacio icono="calendar" texto={t.eventos.noEncontrado} reintentar={pedido.reintentar} />}</View>
      </View>
    );
  }
  return <Ficha evento={evento} />;
}

function Volver({ oscuro = false }: { oscuro?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      accessibilityRole="button"
      accessibilityLabel={t.comun.volver}
      hitSlop={8}
      style={({ pressed }) => [styles.volver, { top: insets.top + spacing.sm }, oscuro && styles.volverOscuro, pressed && styles.pulsado]}
    >
      <Feather name="chevron-left" size={24} color={colors.inkTitle} />
    </Pressable>
  );
}

function Ficha({ evento: e }: { evento: Evento }) {
  const cuenta = useCuenta();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [ancho, setAncho] = useState(Math.min(width, 430));
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [disparo, setDisparo] = useState(0);
  const y = useRef(new Animated.Value(0)).current;
  const hecho = useRef(new Animated.Value(e.apuntado ? 1 : 0)).current;

  const altoCartel = Math.round(Math.min(ancho * 1.18, 540));
  const pasado = yaPaso(e.fin ?? e.inicio);
  const completo = e.plazas !== null && e.inscritos >= e.plazas;
  const libres = e.plazas === null ? null : Math.max(0, e.plazas - e.inscritos);

  // «Vas a ir» entra con un pequeño rebote cuando cambia el estado.
  useEffect(() => {
    Animated.spring(hecho, { toValue: e.apuntado ? 1 : 0, useNativeDriver: true, damping: 12, stiffness: 220, mass: 0.8 }).start();
  }, [e.apuntado, hecho]);

  async function apuntarme() {
    setError(null);
    setTrabajando(true);
    const ok = await cuenta.apuntarse(e.id);
    setTrabajando(false);
    if (!ok) return setError(t.eventos.errorApuntar);
    if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setDisparo((d) => d + 1);
  }

  async function cancelar() {
    setError(null);
    setTrabajando(true);
    const ok = await cuenta.cancelar(e.id);
    setTrabajando(false);
    if (!ok) setError(t.eventos.errorCancelar);
  }

  return (
    <View style={styles.pantalla} onLayout={(ev) => setAncho(ev.nativeEvent.layout.width)}>
      <StatusBar style="light" />
      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], { useNativeDriver: true })}
        contentContainerStyle={{ paddingBottom: insets.bottom + (e.bloqueado ? 210 : 140) }}
      >
        {/* El cartel: al tirar hacia abajo crece; al subir, se queda un poco atrás */}
        <Animated.View
          style={[
            styles.cartel,
            { height: altoCartel },
            {
              transform: [
                { translateY: y.interpolate({ inputRange: [-200, 0, altoCartel], outputRange: [-100, 0, altoCartel * 0.35] }) },
                { scale: y.interpolate({ inputRange: [-200, 0], outputRange: [1.5, 1], extrapolateRight: 'clamp' }) },
              ],
            },
          ]}
        >
          {e.flyer ? (
            <Animated.Image source={{ uri: e.flyer }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel={t.eventos.cartel(e.titulo)} />
          ) : (
            <>
              <FondoMarca />
              <View style={styles.sinCartel}>
                <Text style={styles.sinCartelMes}>{mesCorto(e.inicio)}</Text>
                <Text style={styles.sinCartelDia}>{dia(e.inicio)}</Text>
              </View>
            </>
          )}
        </Animated.View>

        <View style={styles.hoja}>
          <View style={styles.chips}>
            <Origen evento={e} />
            {e.abierto ? <Text style={styles.chip}>{t.eventos.abierto}</Text> : <Candado />}
            {e.estado === 'cancelado' ? <Text style={[styles.chip, styles.chipAlerta]}>{t.eventos.cancelado}</Text> : null}
          </View>
          <Text style={styles.titulo} accessibilityRole="header">
            {e.titulo}
          </Text>

          <View style={styles.datos}>
            <Dato icono="calendar" etiqueta={t.eventos.cuando} valor={fechaLarga(e.inicio)} detalle={e.fin ? `${hora(e.inicio)} – ${hora(e.fin)}` : hora(e.inicio)} />
            {e.bloqueado ? <Dato icono="lock" etiqueta={t.eventos.donde} valor={t.eventos.lugarMiembros} /> : e.lugar ? <Dato icono="map-pin" etiqueta={t.eventos.donde} valor={e.lugar} /> : null}
            <Dato icono="tag" etiqueta={t.eventos.precio} valor={precio(e.precioCentimos)} />
            {e.plazas !== null && libres !== null ? (
              <View>
                <Dato icono="users" etiqueta={t.eventos.plazas} valor={t.eventos.plazasLibres(libres, e.plazas)} />
                <View style={styles.progreso}>
                  <BarraProgreso valor={Math.min(1, e.inscritos / Math.max(1, e.plazas))} />
                </View>
              </View>
            ) : null}
          </View>

          {e.bloqueado ? null : <Text style={styles.van}>{t.eventos.van(e.inscritos)}</Text>}
          {e.descripcion ? <Text style={styles.descripcion}>{e.descripcion}</Text> : null}
        </View>
      </Animated.ScrollView>

      {/* Pasado el cartel, una franja blanca arriba: el título no se cruza con la hora ni con «volver» */}
      <Animated.View
        pointerEvents="none"
        style={[styles.franja, { height: insets.top + 60, opacity: y.interpolate({ inputRange: [altoCartel - 130, altoCartel - 70], outputRange: [0, 1], extrapolate: 'clamp' }) }]}
      />
      <Volver />

      {/* Barra fija al pie: apuntarse, o el estado */}
      <View style={[styles.pie, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
        {error ? <Aviso texto={error} /> : null}
        {e.estado === 'cancelado' ? (
          <Text style={styles.estado}>{t.eventos.cancelado}</Text>
        ) : pasado ? (
          <Text style={styles.estado}>{t.eventos.pasado}</Text>
        ) : e.bloqueado ? (
          <View style={styles.bloqueado}>
            <View style={styles.bloqueadoCabecera}>
              <View style={styles.bloqueadoIcono}>
                <Feather name="lock" size={17} color={colors.white} />
              </View>
              <View style={styles.datoTextos}>
                <Text style={styles.bloqueadoTitulo}>{t.eventos.bloqueadoTitulo}</Text>
                <Text style={styles.bloqueadoTexto}>{t.eventos.bloqueadoTexto}</Text>
              </View>
            </View>
            <Boton titulo={t.eventos.hazteMiembro} onPress={() => router.push('/unete')} />
          </View>
        ) : e.apuntado ? (
          <View style={styles.apuntado}>
            <Animated.View style={[styles.vas, { opacity: hecho, transform: [{ scale: hecho.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }]} accessibilityLiveRegion="polite">
              <Feather name="check-circle" size={20} color={colors.success} />
              <Text style={styles.vasTexto}>{disparo > 0 ? t.eventos.hecho : t.eventos.apuntado}</Text>
            </Animated.View>
            <Boton variante="texto" titulo={t.eventos.cancelar} tituloCargando={t.eventos.cancelando} cargando={trabajando} onPress={cancelar} />
          </View>
        ) : completo ? (
          <Text style={styles.estado}>{t.eventos.completo}</Text>
        ) : (
          <Boton titulo={e.precioCentimos > 0 ? `${t.eventos.apuntarme} · ${precio(e.precioCentimos)}` : t.eventos.apuntarme} tituloCargando={t.eventos.apuntando} cargando={trabajando} onPress={apuntarme} />
        )}
      </View>

      <Confeti disparo={disparo} />
    </View>
  );
}

function Dato({ icono, etiqueta, valor, detalle }: { icono: keyof typeof Feather.glyphMap; etiqueta: string; valor: string; detalle?: string }) {
  return (
    <View style={styles.dato} accessible accessibilityLabel={`${etiqueta}: ${valor}${detalle ? `, ${detalle}` : ''}`}>
      <View style={styles.datoIcono}>
        <Feather name={icono} size={18} color={colors.marca} />
      </View>
      <View style={styles.datoTextos}>
        <Text style={styles.datoEtiqueta}>{etiqueta.toUpperCase()}</Text>
        <Text style={styles.datoValor}>{valor}</Text>
        {detalle ? <Text style={styles.datoDetalle}>{detalle}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.white },
  espera: { flex: 1, justifyContent: 'center', padding: spacing.lg },
  volver: { position: 'absolute', left: spacing.md, width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', paddingRight: 2, ...shadow.bar },
  volverOscuro: { backgroundColor: colors.canvasApp, shadowOpacity: 0 },
  pulsado: { transform: [{ scale: 0.92 }] },

  franja: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.glassBar, borderBottomWidth: 1, borderBottomColor: colors.hairline },
  cartel: { backgroundColor: colors.marca, overflow: 'hidden' },
  sinCartel: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sinCartelMes: { ...tipo.bodyBold, fontSize: fontSize.lead, letterSpacing: 4, color: colors.acento },
  sinCartelDia: { ...tipo.heading, fontWeight: '900', fontSize: 130, lineHeight: 136, letterSpacing: -6, color: colors.white },

  hoja: { marginTop: -(radius.xl + 4), backgroundColor: colors.white, borderTopLeftRadius: radius.xl + 4, borderTopRightRadius: radius.xl + 4, paddingHorizontal: spacing.lg, paddingTop: spacing.lg + 2, gap: spacing.md },
  chips: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm + 2 },
  chip: { ...tipo.bodySemiBold, fontSize: fontSize.micro + 1, color: colors.marca, backgroundColor: colors.suave, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden' },
  chipAlerta: { color: colors.lox, backgroundColor: colors.loxSuave },
  titulo: { ...tipo.heading, fontSize: fontSize.largeTitle - 2, lineHeight: 37, letterSpacing: -1.1, color: colors.inkTitle },

  datos: { backgroundColor: colors.canvasApp, borderRadius: radius.lg, padding: spacing.md + 2, gap: spacing.md + 2, marginTop: spacing.xs },
  dato: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  datoIcono: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  datoTextos: { flex: 1, gap: 1 },
  datoEtiqueta: { ...tipo.bodyBold, fontSize: fontSize.micro, letterSpacing: 0.9, color: colors.inkMuted },
  datoValor: { ...tipo.bodySemiBold, fontSize: fontSize.body, color: colors.ink },
  datoDetalle: { ...tipo.body, fontSize: fontSize.caption + 1, color: colors.inkMuted },
  progreso: { marginTop: spacing.sm + 2, marginLeft: 40 + spacing.md },

  van: { ...tipo.bodySemiBold, fontSize: fontSize.caption + 1, color: colors.marca },
  descripcion: { ...tipo.body, fontSize: fontSize.body + 1, lineHeight: 26, color: colors.ink },

  pie: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.glassBar, borderTopWidth: 1, borderTopColor: colors.hairline, paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.sm },
  estado: { ...tipo.bodySemiBold, fontSize: fontSize.body, color: colors.inkMuted, textAlign: 'center', paddingVertical: spacing.md },
  apuntado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  bloqueado: { gap: spacing.sm + 4 },
  bloqueadoCabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  bloqueadoIcono: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.lox, alignItems: 'center', justifyContent: 'center' },
  bloqueadoTitulo: { ...tipo.bodyBold, fontSize: fontSize.body, color: colors.inkTitle },
  bloqueadoTexto: { ...tipo.body, fontSize: fontSize.caption + 1, lineHeight: 19, color: colors.inkMuted },
  vas: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.successSoft, borderRadius: radius.pill, paddingHorizontal: spacing.md + 2, minHeight: 54, flexShrink: 1 },
  vasTexto: { ...tipo.bodyBold, fontSize: fontSize.body, color: colors.success, flexShrink: 1 },
});
