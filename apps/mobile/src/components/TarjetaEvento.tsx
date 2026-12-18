import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import type { Evento } from '@bbyo/shared';
import { colors, fontSize, radius, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { Tarjeta } from '@/components/Tarjeta';
import { Imagen } from '@/components/Imagen';
import { cuando, dia, mesCorto, precio } from '@/lib/fechas';

export const abrirEvento = (id: string) => router.push({ pathname: '/evento/[id]', params: { id } });

/** De quién es el evento: su chapter, España o internacional. */
export const origenDe = (e: Evento) => (e.capa === 'local' ? (e.chapter?.nombre ?? t.eventos.capa.local) : t.eventos.capa[e.capa]);
export const colorDe = (e: Evento) => (e.capa === 'local' ? (e.chapter?.color ?? colors.marca) : e.capa === 'regional' ? colors.lox : colors.marcaOscura);

/** El día en grande y el mes debajo, como una hoja de calendario. */
export function FechaBloque({ iso, color = colors.marca }: { iso: string; color?: string }) {
  return (
    <View style={styles.fecha}>
      <Text style={[styles.fechaMes, { color }]}>{mesCorto(iso)}</Text>
      <Text style={styles.fechaDia}>{dia(iso)}</Text>
    </View>
  );
}

/** Etiqueta pequeña con un punto de color: el chapter o la capa del evento. */
export function Origen({ evento, claro = false }: { evento: Evento; claro?: boolean }) {
  return (
    <View style={styles.origen}>
      <View style={[styles.punto, { backgroundColor: claro ? colors.acento : colorDe(evento) }]} />
      <Text style={[styles.origenTexto, claro && { color: colors.suave }]} numberOfLines={1}>
        {origenDe(evento)}
      </Text>
    </View>
  );
}

/** «Solo miembros», con su candado: el evento se ve, pero quien mira no puede apuntarse. */
export function Candado({ claro = false }: { claro?: boolean }) {
  return (
    <View style={[styles.chipFila, claro ? styles.candadoClaro : styles.candado]}>
      <Feather name="lock" size={11} color={claro ? colors.white : colors.lox} />
      <Text style={[styles.chipTexto, { color: claro ? colors.white : colors.lox }]}>{t.eventos.soloMiembros}</Text>
    </View>
  );
}

/** Un evento en una lista: su cartel (o la fecha si no tiene), el título, cuándo y dónde. */
export function TarjetaEvento({ evento: e }: { evento: Evento }) {
  return (
    <Tarjeta onPress={() => abrirEvento(e.id)} accessibilityLabel={`${e.titulo}. ${cuando(e.inicio)}${e.apuntado ? `. ${t.eventos.apuntado}` : ''}`} style={styles.tarjeta}>
      {e.flyer ? <Imagen url={e.flyer} style={styles.cartel} /> : <FechaBloque iso={e.inicio} color={colorDe(e)} />}
      <View style={styles.cuerpo}>
        <Origen evento={e} />
        <Text style={styles.titulo} numberOfLines={2}>
          {e.titulo}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {cuando(e.inicio)}
          {e.lugar ? ` · ${e.lugar}` : ''}
        </Text>
        <View style={styles.pie}>
          {e.estado === 'cancelado' ? (
            <Text style={[styles.chip, styles.chipCancelado]}>{t.eventos.cancelado}</Text>
          ) : e.apuntado ? (
            <View style={[styles.chipFila, styles.chipVas]}>
              <Feather name="check" size={12} color={colors.success} />
              <Text style={[styles.chipTexto, { color: colors.success }]}>{t.eventos.apuntado}</Text>
            </View>
          ) : (
            <Text style={styles.chip}>{precio(e.precioCentimos)}</Text>
          )}
          {e.bloqueado ? <Candado /> : null}
          {e.plazas !== null && e.inscritos >= e.plazas && !e.apuntado ? <Text style={[styles.chip, styles.chipCancelado]}>{t.eventos.completo}</Text> : null}
        </View>
      </View>
      <Feather name="chevron-right" size={20} color={colors.inkMuted} />
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  tarjeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.md - 2, padding: spacing.sm + 4 },
  cartel: { width: 76, height: 96, borderRadius: radius.md },
  fecha: { width: 76, height: 96, borderRadius: radius.md, backgroundColor: colors.canvasApp, alignItems: 'center', justifyContent: 'center', gap: 2 },
  fechaMes: { ...tipo.bodyBold, fontSize: fontSize.micro + 1, letterSpacing: 1 },
  fechaDia: { ...tipo.heading, fontSize: fontSize.title + 2, letterSpacing: -1, color: colors.inkTitle },
  cuerpo: { flex: 1, gap: 4 },
  origen: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  punto: { width: 7, height: 7, borderRadius: 4 },
  origenTexto: { ...tipo.bodyBold, fontSize: fontSize.micro + 1, letterSpacing: 0.3, color: colors.inkMuted, textTransform: 'uppercase' },
  titulo: { ...tipo.heading, fontSize: fontSize.body + 1, lineHeight: 21, letterSpacing: -0.3, color: colors.inkTitle },
  meta: { ...tipo.body, fontSize: fontSize.caption, color: colors.inkMuted },
  pie: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  chip: { ...tipo.bodySemiBold, fontSize: fontSize.micro + 1, color: colors.marca, backgroundColor: colors.suave, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3, overflow: 'hidden' },
  chipCancelado: { color: colors.lox, backgroundColor: colors.loxSuave },
  chipFila: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, paddingHorizontal: 9, paddingVertical: 3 },
  chipVas: { backgroundColor: colors.successSoft },
  candado: { backgroundColor: colors.loxSuave },
  candadoClaro: { backgroundColor: 'rgba(16,6,84,0.78)' },
  chipTexto: { ...tipo.bodySemiBold, fontSize: fontSize.micro + 1 },
});
