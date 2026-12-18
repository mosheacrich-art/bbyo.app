import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { colors, fontSize, radius, shadow, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { PantallaPestana } from '@/components/PantallaPestana';
import { Imagen } from '@/components/Imagen';
import { Revelar } from '@/components/Revelar';
import { Cargando, Vacio } from '@/components/Estado';
import { SoloMiembros } from '@/components/SoloMiembros';
import { api } from '@/lib/api';
import { useDatos } from '@/lib/cuenta';
import { fechaCorta } from '@/lib/fechas';
import { usePedir } from '@/lib/usePedir';

/** Los álbumes que suben los boards desde el panel. */
export default function Fotos() {
  const { token, yo } = useDatos();
  const noMiembro = yo.acceso === 'usuario';
  const { estado, reintentar, refrescar } = usePedir(() => api.albumes(token), [token]);
  // Al volver a la pestaña se mira si hay álbumes nuevos, sin borrar lo que ya se ve.
  useFocusEffect(
    useCallback(() => {
      void refrescar();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  return (
    <PantallaPestana titulo={t.fotos.titulo}>
      {noMiembro ? (
        <SoloMiembros icono="image" texto={t.fotos.soloMiembros} />
      ) : estado.fase === 'cargando' ? (
        <Cargando />
      ) : estado.fase === 'error' ? (
        <Vacio icono="wifi-off" texto={t.comun.sinConexion} reintentar={reintentar} />
      ) : estado.valor.length === 0 ? (
        <Vacio icono="image" texto={t.fotos.vacio} />
      ) : (
        <View style={styles.pila}>
          {estado.valor.map((a, i) => (
            <Revelar key={a.id} retraso={Math.min(i, 5) * 70}>
              <Pressable
                onPress={() => router.push({ pathname: '/album/[id]', params: { id: a.id, titulo: a.titulo } })}
                accessibilityRole="button"
                accessibilityLabel={`${a.titulo}. ${t.fotos.total(a.total)}`}
                style={({ pressed }) => [styles.album, pressed && styles.pulsada]}
              >
                {a.portada ? <Imagen url={a.portada} style={styles.foto} /> : <View style={[styles.foto, styles.sinFoto]} />}
                <View style={styles.textos}>
                  <Text style={styles.titulo} numberOfLines={1}>
                    {a.titulo}
                  </Text>
                  <Text style={styles.meta}>
                    {[a.chapter, fechaCorta(a.fecha).split(' ').slice(1).join(' '), t.fotos.total(a.total)].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              </Pressable>
            </Revelar>
          ))}
        </View>
      )}
    </PantallaPestana>
  );
}

const styles = StyleSheet.create({
  pila: { gap: spacing.md },
  album: { backgroundColor: colors.white, borderRadius: radius.xl, overflow: 'hidden', ...shadow.card },
  pulsada: { transform: [{ scale: 0.975 }], opacity: 0.95 },
  foto: { height: 196 },
  sinFoto: { backgroundColor: colors.suave },
  textos: { padding: spacing.md + 2, gap: 3 },
  titulo: { ...tipo.heading, fontSize: fontSize.lead, letterSpacing: -0.4, color: colors.inkTitle },
  meta: { ...tipo.body, fontSize: fontSize.caption, color: colors.inkMuted },
});
