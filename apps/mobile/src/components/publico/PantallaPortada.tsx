import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '@bbyo/theme';
import { useZonaRevelar, ZonaRevelar } from '@/components/Revelar';
import { useSubirAlInicio } from '@/lib/pestanaActiva';
import { Portada, SOLAPE_PORTADA, type FotoPortada } from './Portada';

type Props = {
  /** `grande`: la portada llena más de media pantalla (la entrada de la app); `media`: una cabecera con foto. */
  tamano: 'grande' | 'media';
  /** Las que han subido los jefes desde el panel. Sin ninguna, la portada lleva el fondo de marca. */
  fotos: FotoPortada[];
  antetitulo?: string;
  titulo: string;
  subtitulo?: string;
  /** Bloques de la pantalla. El primero se monta sobre el pie de la foto. Dentro, `<Revelar>` los hace aparecer al deslizar. */
  children: ReactNode;
};

/**
 * Estructura de las pantallas propias de la parte pública (la portada): portada con foto, el contenido
 * montado sobre ella y, al deslizar, la hora siempre legible. Al tocar su pestaña estando en ella, sube al inicio.
 */
export function PantallaPortada({ tamano, fotos, antetitulo, titulo, subtitulo, children }: Props) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const alto = Math.round(tamano === 'grande' ? Math.min(Math.max(height * 0.6, 420), 600) : Math.min(Math.max(height * 0.42, 320), 400));
  const { zona, onScroll } = useZonaRevelar(alto - SOLAPE_PORTADA);
  const [sobreFoto, setSobreFoto] = useState(true);
  const lista = useRef<ComponentRef<typeof ScrollView>>(null);
  useSubirAlInicio(lista);

  return (
    <View style={styles.pantalla}>
      <StatusBar style={sobreFoto ? 'light' : 'dark'} />
      <ScrollView
        ref={lista}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        scrollEventThrottle={16}
        onScroll={(ev) => {
          onScroll(ev);
          const encima = ev.nativeEvent.contentOffset.y < alto - SOLAPE_PORTADA - insets.top;
          if (encima !== sobreFoto) setSobreFoto(encima);
        }}
      >
        <Portada alto={alto} fotos={fotos} antetitulo={antetitulo} titulo={titulo} subtitulo={subtitulo} />
        <ZonaRevelar zona={zona}>
          <View style={styles.contenido}>{children}</View>
        </ZonaRevelar>
      </ScrollView>
      {/* Pasada la foto, una franja bajo la hora para que el contenido no se cruce con ella */}
      {sobreFoto ? null : <View style={[styles.franja, { height: insets.top }]} />}
    </View>
  );
}

/** Margen lateral del contenido, para los carruseles que llegan hasta el borde. */
export const MARGEN_PORTADA = spacing.lg - 4;

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.canvasApp },
  scroll: { paddingBottom: spacing.xxl },
  franja: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.canvasApp },
  contenido: { marginTop: -SOLAPE_PORTADA, paddingHorizontal: MARGEN_PORTADA, gap: spacing.xl },
});
