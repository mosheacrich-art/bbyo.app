import { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import type { Foto } from '@bbyo/shared';
import { colors, fontSize, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { Imagen } from '@/components/Imagen';
import { Cargando, Vacio } from '@/components/Estado';
import { api } from '@/lib/api';
import { useToken } from '@/lib/cuenta';
import { usePedir } from '@/lib/usePedir';

const HUECO = 3;

/** Un álbum: sus fotos en cuadrícula; al tocar una se abre a pantalla completa y se pasa de lado. */
export default function AlbumFotos() {
  const { id, titulo } = useLocalSearchParams<{ id: string; titulo?: string }>();
  const token = useToken();
  const { width } = useWindowDimensions();
  const [ancho, setAncho] = useState(Math.min(width, 430));
  const [abierta, setAbierta] = useState<number | null>(null);
  const { estado, reintentar } = usePedir(() => (token ? api.album(token, id) : Promise.resolve({ ok: false as const, error: 'sesion' as const })), [token, id]);

  const lado = (ancho - HUECO * 2) / 3;
  const fotos = estado.fase === 'listo' ? estado.valor.fotos : [];

  return (
    <SafeAreaView style={styles.pantalla} edges={['top']} onLayout={(e) => setAncho(e.nativeEvent.layout.width)}>
      <StatusBar style={abierta === null ? 'dark' : 'light'} />
      <View style={styles.cabecera}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/fotos'))} accessibilityRole="button" accessibilityLabel={t.comun.volver} hitSlop={12} style={styles.volver}>
          <Feather name="chevron-left" size={22} color={colors.marca} />
          <Text style={styles.volverTexto}>{t.fotos.titulo}</Text>
        </Pressable>
        <Text style={styles.titulo} accessibilityRole="header" numberOfLines={2}>
          {estado.fase === 'listo' ? estado.valor.titulo : (titulo ?? '')}
        </Text>
        {estado.fase === 'listo' ? <Text style={styles.total}>{t.fotos.total(fotos.length)}</Text> : null}
      </View>

      {estado.fase === 'cargando' ? (
        <View style={styles.margen}>
          <Cargando />
        </View>
      ) : estado.fase === 'error' ? (
        <Vacio icono="wifi-off" texto={t.comun.sinConexion} reintentar={reintentar} />
      ) : fotos.length === 0 ? (
        <Vacio icono="image" texto={t.fotos.vacio} />
      ) : (
        <FlatList
          data={fotos}
          keyExtractor={(f) => f.id}
          numColumns={3}
          columnWrapperStyle={styles.fila}
          contentContainerStyle={styles.cuadricula}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }) => (
            <Pressable onPress={() => setAbierta(index)} accessibilityRole="imagebutton" accessibilityLabel={t.fotos.foto(index + 1, fotos.length)} style={({ pressed }) => pressed && styles.pulsada}>
              <Imagen url={item.url} style={{ width: lado, height: lado }} />
            </Pressable>
          )}
        />
      )}

      {abierta !== null ? <Visor fotos={fotos} inicial={abierta} ancho={ancho} onCerrar={() => setAbierta(null)} /> : null}
    </SafeAreaView>
  );
}

/** Las fotos a pantalla completa sobre negro: se pasan deslizando de lado. */
function Visor({ fotos, inicial, ancho, onCerrar }: { fotos: Foto[]; inicial: number; ancho: number; onCerrar: () => void }) {
  const insets = useSafeAreaInsets();
  const [actual, setActual] = useState(inicial);
  // El alto se mide: dentro de una lista horizontal, «100 %» no vale nada en el navegador.
  const [alto, setAlto] = useState(0);
  const lista = useRef<FlatList<Foto>>(null);
  return (
    <View style={styles.visor} accessibilityViewIsModal onLayout={(e) => setAlto(e.nativeEvent.layout.height)}>
      {alto > 0 ? <FlatList
        ref={lista}
        data={fotos}
        keyExtractor={(f) => f.id}
        horizontal
        pagingEnabled
        initialScrollIndex={inicial}
        getItemLayout={(_, i) => ({ length: ancho, offset: ancho * i, index: i })}
        showsHorizontalScrollIndicator={false}
        onScroll={(e) => setActual(Math.round(e.nativeEvent.contentOffset.x / ancho))}
        scrollEventThrottle={32}
        renderItem={({ item }) => <Image source={{ uri: item.url }} style={{ width: ancho, height: alto }} resizeMode="contain" />}
      /> : null}
      <View style={[styles.visorBarra, { top: insets.top + spacing.sm }]}>
        <Text style={styles.visorCuenta}>{t.fotos.foto(Math.min(actual, fotos.length - 1) + 1, fotos.length)}</Text>
        <Pressable onPress={onCerrar} accessibilityRole="button" accessibilityLabel={t.comun.cerrar} hitSlop={8} style={({ pressed }) => [styles.visorCerrar, pressed && styles.pulsada]}>
          <Feather name="x" size={22} color={colors.white} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.canvasApp },
  margen: { padding: spacing.lg - 4 },
  cabecera: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: 2 },
  volver: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, alignSelf: 'flex-start', marginLeft: -6 },
  volverTexto: { ...tipo.bodySemiBold, fontSize: fontSize.body, color: colors.marca },
  titulo: { ...tipo.heading, fontSize: fontSize.title + 2, lineHeight: 35, letterSpacing: -0.9, color: colors.inkTitle },
  total: { ...tipo.body, fontSize: fontSize.body - 1, color: colors.inkMuted },
  cuadricula: { gap: HUECO, paddingBottom: spacing.xxl },
  fila: { gap: HUECO },
  pulsada: { opacity: 0.7 },
  visor: { ...StyleSheet.absoluteFill, backgroundColor: colors.inkTitle },
  visorBarra: { position: 'absolute', left: spacing.lg, right: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  visorCuenta: { ...tipo.bodySemiBold, fontSize: fontSize.caption + 1, color: colors.white },
  visorCerrar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.cristalSobreMarca, alignItems: 'center', justifyContent: 'center' },
});
