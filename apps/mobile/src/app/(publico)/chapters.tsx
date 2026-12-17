import { StyleSheet, Text, View } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { colors, fontSize, radius, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { PantallaPestana } from '@/components/PantallaPestana';
import { Tarjeta } from '@/components/Tarjeta';
import { Revelar } from '@/components/Revelar';
import { Cargando, Vacio } from '@/components/Estado';
import { BotonEntrar } from '@/components/publico/BotonEntrar';
import { abrirEvento } from '@/components/TarjetaEvento';
import { usePortada } from '@/lib/portada';
import { cuando } from '@/lib/fechas';

/** Los chapters de España, cada uno con su color y su próximo evento abierto. */
export default function Chapters() {
  const p = t.publico;
  const { portada, fase, recargar } = usePortada();

  return (
    <PantallaPestana titulo={p.chaptersTitulo} subtitulo={p.chaptersSubtitulo} arriba={<BotonEntrar tono="oscuro" />}>
      {fase === 'cargando' ? (
        <Cargando />
      ) : fase === 'error' ? (
        <Vacio icono="wifi-off" texto={t.comun.sinConexion} reintentar={recargar} />
      ) : (
        <View style={styles.pila}>
          {portada.chapters.map((c, i) => {
            const proximo = portada.eventos.find((e) => e.chapter?.id === c.id);
            return (
              <Revelar key={c.id} retraso={i * 70}>
                <Tarjeta onPress={proximo ? () => abrirEvento(proximo.id) : undefined} accessibilityLabel={`${c.nombre}, ${c.ciudad}`} style={styles.tarjeta}>
                  <View style={[styles.franja, { backgroundColor: c.color }]}>
                    <Text style={styles.inicial}>{c.nombre.charAt(0)}</Text>
                  </View>
                  <View style={styles.cuerpo}>
                    <Text style={styles.nombre}>{c.nombre}</Text>
                    <View style={styles.fila}>
                      <Feather name="map-pin" size={13} color={colors.inkMuted} />
                      <Text style={styles.ciudad}>{c.ciudad}</Text>
                    </View>
                    <View style={styles.proximo}>
                      <Text style={styles.proximoEtiqueta}>{(proximo ? p.proximoDe : p.sinProximo).toUpperCase()}</Text>
                      {proximo ? (
                        <Text style={styles.proximoTitulo} numberOfLines={1}>
                          {proximo.titulo} · {cuando(proximo.inicio)}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                  {proximo ? <Feather name="chevron-right" size={20} color={colors.inkMuted} /> : null}
                </Tarjeta>
              </Revelar>
            );
          })}
        </View>
      )}
    </PantallaPestana>
  );
}

const styles = StyleSheet.create({
  pila: { gap: spacing.sm + 4 },
  tarjeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm + 4, paddingRight: spacing.md },
  franja: { width: 64, height: 88, borderRadius: radius.md + 2, alignItems: 'center', justifyContent: 'center' },
  inicial: { ...tipo.heading, fontWeight: '900', fontSize: 36, letterSpacing: -1, color: colors.white },
  cuerpo: { flex: 1, gap: 3 },
  nombre: { ...tipo.heading, fontSize: fontSize.h2 - 2, letterSpacing: -0.5, color: colors.inkTitle },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  ciudad: { ...tipo.body, fontSize: fontSize.caption + 1, color: colors.inkMuted },
  proximo: { marginTop: spacing.xs + 2, gap: 2 },
  proximoEtiqueta: { ...tipo.bodyBold, fontSize: fontSize.micro, letterSpacing: 0.8, color: colors.inkMuted },
  proximoTitulo: { ...tipo.bodySemiBold, fontSize: fontSize.caption + 1, color: colors.marca },
});
