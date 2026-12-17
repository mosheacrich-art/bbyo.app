import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors, fontSize, spacing, tipo } from '@bbyo/theme';
import { archivoDe } from '@/lib/api';
import { FondoMarca } from '@/components/FondoMarca';
import { Logotipo } from '@/components/Logotipo';
import { useSinMovimiento } from '@/components/Revelar';
import { BotonEntrar } from './BotonEntrar';

export type FotoPortada = { url: string; pie?: string };

const CADA = 5200;

type Props = {
  alto: number;
  /** Ninguna, una o varias fotos; con varias, pasan solas fundiéndose. */
  fotos: FotoPortada[];
  /** Línea pequeña en mayúsculas sobre el título. */
  antetitulo?: string;
  titulo: string;
  subtitulo?: string;
};

/**
 * Portada de la parte pública: las fotos que suben los jefes desde el panel, a todo el ancho y con un zoom lento,
 * y encima la marca, «Entrar» y el lema. Mientras no haya fotos, el fondo de marca con sus formas de colores.
 */
export function Portada({ alto, fotos, antetitulo, titulo, subtitulo }: Props) {
  const insets = useSafeAreaInsets();
  const sinMovimiento = useSinMovimiento();
  // La URL firmada cambia en cada respuesta; el archivo no. Se trabaja con la lista estable.
  const clave = fotos.map((f) => archivoDe(f.url)).join('|');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const FOTOS = useMemo(() => fotos, [clave]);
  const [actual, setActual] = useState(0);
  const opacidades = useMemo(() => FOTOS.map((_, i) => new Animated.Value(i === 0 ? 1 : 0)), [FOTOS]);
  const zoom = useRef(new Animated.Value(0)).current;
  const entrada = useRef(new Animated.Value(0)).current;

  // El texto entra al abrir la app.
  useEffect(() => {
    Animated.timing(entrada, { toValue: 1, duration: 800, delay: 150, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [entrada]);

  useEffect(() => setActual(0), [FOTOS]);

  // Las fotos pasan solas, fundiéndose, con un zoom lento que va y vuelve.
  useEffect(() => {
    if (sinMovimiento || FOTOS.length === 0) return;
    const vaiven = Animated.loop(
      Animated.sequence([
        Animated.timing(zoom, { toValue: 1, duration: CADA * 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(zoom, { toValue: 0, duration: CADA * 2, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    vaiven.start();
    const reloj = FOTOS.length > 1 ? setInterval(() => setActual((a) => (a + 1) % FOTOS.length), CADA) : undefined;
    return () => {
      vaiven.stop();
      clearInterval(reloj);
    };
  }, [sinMovimiento, zoom, FOTOS]);

  useEffect(() => {
    opacidades.forEach((o, i) =>
      Animated.timing(o, { toValue: i === actual ? 1 : 0, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start(),
    );
  }, [actual, opacidades]);

  const sube = { opacity: entrada, transform: [{ translateY: entrada.interpolate({ inputRange: [0, 1], outputRange: [26, 0] }) }] };
  const conFotos = FOTOS.length > 0;

  return (
    <View style={[styles.portada, { height: alto }]}>
      {/* Mismo color por encima, para que al estirar la lista no aparezca un hueco claro. */}
      <View style={styles.rebote} />
      {conFotos ? (
        <>
          <View style={[StyleSheet.absoluteFill, styles.recorte]}>
            <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) }] }]}>
              {FOTOS.map((f, i) => (
                <Animated.Image
                  key={archivoDe(f.url)}
                  source={{ uri: f.url }}
                  style={[StyleSheet.absoluteFill, styles.foto, { opacity: opacidades[i] }]}
                  resizeMode="cover"
                  accessibilityIgnoresInvertColors
                />
              ))}
            </Animated.View>
          </View>
          {/* Velo índigo: arriba para la marca, abajo para el lema */}
          <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="velo" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.marcaOscura} stopOpacity={0.72} />
                <Stop offset="0.26" stopColor={colors.marcaOscura} stopOpacity={0.08} />
                <Stop offset="0.42" stopColor={colors.marcaOscura} stopOpacity={0.12} />
                <Stop offset="0.7" stopColor={colors.marcaOscura} stopOpacity={0.66} />
                <Stop offset="1" stopColor={colors.marcaOscura} stopOpacity={0.94} />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#velo)" />
          </Svg>
        </>
      ) : (
        <FondoMarca />
      )}

      <View style={[styles.barra, { paddingTop: insets.top + spacing.sm }]}>
        <Logotipo tono="claro" alto={30} />
        <BotonEntrar />
      </View>

      <Animated.View style={[styles.textos, sube]}>
        {antetitulo ? <Text style={styles.desde}>{antetitulo.toUpperCase()}</Text> : null}
        <Text style={styles.lema} accessibilityRole="header">
          {titulo}
        </Text>
        {subtitulo ? <Text style={styles.subtitulo}>{subtitulo}</Text> : null}
        {FOTOS.length > 1 || FOTOS[actual]?.pie ? (
          <View style={styles.pie}>
            {FOTOS.length > 1 ? (
              <View style={styles.puntos}>
                {FOTOS.map((f, i) => (
                  <View key={archivoDe(f.url)} style={[styles.punto, i === actual && styles.puntoActivo]} />
                ))}
              </View>
            ) : null}
            <Text style={styles.pieTexto} numberOfLines={1}>
              {FOTOS[actual]?.pie}
            </Text>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

/** Lo que la primera tarjeta se monta sobre la portada. */
export const SOLAPE_PORTADA = 34;

const styles = StyleSheet.create({
  portada: { backgroundColor: colors.marca, overflow: 'visible' },
  rebote: { position: 'absolute', left: 0, right: 0, top: -600, height: 600, backgroundColor: colors.marca },
  recorte: { overflow: 'hidden', backgroundColor: colors.marcaOscura },
  foto: { width: '100%', height: '100%' },
  barra: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg - 4 },
  textos: { position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: SOLAPE_PORTADA + spacing.lg, gap: spacing.sm },
  desde: { ...tipo.bodyBold, fontSize: fontSize.micro + 1, letterSpacing: 1.6, color: colors.acento },
  lema: { ...tipo.heading, fontSize: fontSize.display + 4, lineHeight: 43, letterSpacing: -1.4, color: colors.white },
  subtitulo: { ...tipo.body, fontSize: fontSize.body + 1, lineHeight: 24, color: colors.suave },
  pie: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 4, marginTop: spacing.sm },
  puntos: { flexDirection: 'row', gap: 5 },
  punto: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lineaSobreMarca },
  puntoActivo: { width: 20, backgroundColor: colors.white },
  pieTexto: { flex: 1, ...tipo.bodySemiBold, fontSize: fontSize.caption - 1, color: colors.suaveApagado },
});
