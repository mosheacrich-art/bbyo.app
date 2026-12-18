import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import type { Evento } from '@bbyo/shared';
import { colors, fontSize, radius, shadow, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { Imagen } from '@/components/Imagen';
import { abrirEvento, Candado, colorDe, Origen } from '@/components/TarjetaEvento';
import { cuando } from '@/lib/fechas';

/** Carteles en fila, de borde a borde: se deslizan de lado. `margen` es el margen lateral de la pantalla. */
export function CarruselEventos({ eventos, margen }: { eventos: Evento[]; margen: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -margen }} contentContainerStyle={[styles.fila, { paddingHorizontal: margen }]}>
      {eventos.map((e) => (
        <Pressable
          key={e.id}
          onPress={() => abrirEvento(e.id)}
          accessibilityRole="button"
          accessibilityLabel={`${e.titulo}. ${cuando(e.inicio)}`}
          style={({ pressed }) => [styles.tarjeta, pressed && styles.pulsada]}
        >
          {e.flyer ? (
            <Imagen url={e.flyer} style={styles.cartel} />
          ) : (
            <View style={[styles.cartel, styles.sinCartel, { backgroundColor: colorDe(e) }]}>
              <Text style={styles.sinCartelTexto} numberOfLines={3}>
                {e.titulo}
              </Text>
            </View>
          )}
          <View style={styles.textos}>
            <Origen evento={e} />
            <Text style={styles.titulo} numberOfLines={1}>
              {e.titulo}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {cuando(e.inicio)}
            </Text>
          </View>
          {e.apuntado ? (
            <View style={styles.vas}>
              <Feather name="check" size={12} color={colors.white} />
              <Text style={styles.vasTexto}>{t.eventos.apuntado}</Text>
            </View>
          ) : e.bloqueado ? (
            <View style={styles.candado}>
              <Candado claro />
            </View>
          ) : null}
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fila: { gap: spacing.sm + 4, paddingBottom: spacing.md },
  tarjeta: { width: 188, backgroundColor: colors.white, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  pulsada: { transform: [{ scale: 0.975 }], opacity: 0.95 },
  cartel: { height: 235 },
  sinCartel: { padding: spacing.md, justifyContent: 'flex-end' },
  sinCartelTexto: { ...tipo.heading, fontSize: fontSize.h2, lineHeight: 25, letterSpacing: -0.6, color: colors.white },
  textos: { padding: spacing.md - 2, gap: 3 },
  titulo: { ...tipo.heading, fontSize: fontSize.body, letterSpacing: -0.3, color: colors.inkTitle },
  meta: { ...tipo.body, fontSize: fontSize.caption, color: colors.inkMuted },
  vas: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.success, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 4 },
  candado: { position: 'absolute', top: 10, left: 10 },
  vasTexto: { ...tipo.bodyBold, fontSize: fontSize.micro, color: colors.white },
});
