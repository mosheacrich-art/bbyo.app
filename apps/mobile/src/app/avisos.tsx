import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { colors, fontSize, radius, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { Emergente, useCerrarEmergente } from '@/components/Emergente';
import { abrirEvento } from '@/components/TarjetaEvento';
import { useCuenta } from '@/lib/cuenta';
import { fechaCorta } from '@/lib/fechas';

/** Los avisos que mandan los jefes, en una ventana emergente sobre la pantalla en la que se estaba. */
export default function Avisos() {
  const { estado, restaurada } = useCuenta();
  if (estado.fase === 'fuera' && !restaurada) return null;
  if (estado.fase !== 'dentro') return <Redirect href="/login" />;
  const sinLeer = estado.datos.avisos.filter((a) => !a.leido).length;

  return (
    <Emergente titulo={t.avisos.titulo} subtitulo={sinLeer > 0 ? t.inicio.avisosSinLeer(sinLeer) : undefined}>
      <Lista />
    </Emergente>
  );
}

function Lista() {
  const { estado, marcarLeido } = useCuenta();
  const cerrar = useCerrarEmergente();
  if (estado.fase !== 'dentro') return null;
  const { avisos } = estado.datos;
  const sinLeer = avisos.filter((a) => !a.leido).length;

  return (
    <>
      {sinLeer > 0 ? (
        <Pressable onPress={() => marcarLeido()} accessibilityRole="button" hitSlop={8} style={styles.marcar}>
          <Feather name="check-circle" size={16} color={colors.marca} />
          <Text style={styles.marcarTexto}>{t.avisos.marcarLeidos}</Text>
        </Pressable>
      ) : null}
      {avisos.length === 0 ? (
        <Text style={styles.vacio}>{t.avisos.vacio}</Text>
      ) : (
        <View>
          {avisos.map((a, i) => (
            <Pressable
              key={a.id}
              onPress={() => {
                marcarLeido(a.id);
                const evento = a.eventoId;
                if (evento) cerrar(() => abrirEvento(evento));
              }}
              accessibilityRole="button"
              accessibilityLabel={a.titulo}
              style={({ pressed }) => [styles.fila, i < avisos.length - 1 && styles.separada, pressed && styles.pulsada]}
            >
              <View style={[styles.icono, !a.leido && styles.iconoNuevo]}>
                <Feather name={a.eventoId ? 'calendar' : 'message-square'} size={18} color={colors.marca} />
              </View>
              <View style={styles.cuerpo}>
                <View style={styles.cabecera}>
                  <Text style={[styles.titulo, a.leido && styles.tituloLeido]} numberOfLines={2}>
                    {a.titulo}
                  </Text>
                  <Text style={styles.fecha}>{fechaCorta(a.fecha).split(' ').slice(1).join(' ')}</Text>
                </View>
                <Text style={styles.texto}>{a.texto}</Text>
                <Text style={styles.de}>{a.chapter ?? t.avisos.deEspana}{a.eventoId ? ` · ${t.avisos.verEvento}` : ''}</Text>
              </View>
              {!a.leido ? <View style={styles.punto} /> : null}
            </Pressable>
          ))}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  marcar: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, alignSelf: 'flex-start', marginBottom: -spacing.sm },
  vacio: { ...tipo.body, fontSize: fontSize.body, lineHeight: 23, color: colors.inkMuted, paddingBottom: spacing.sm },
  marcarTexto: { ...tipo.bodySemiBold, fontSize: fontSize.caption, color: colors.marca },
  fila: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.md, alignItems: 'flex-start' },
  separada: { borderBottomWidth: 1, borderBottomColor: colors.hairline },
  pulsada: { opacity: 0.6 },
  icono: { width: 38, height: 38, borderRadius: radius.sm + 2, backgroundColor: colors.canvasApp, alignItems: 'center', justifyContent: 'center' },
  iconoNuevo: { backgroundColor: colors.suave },
  cuerpo: { flex: 1, gap: 3 },
  cabecera: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  titulo: { flex: 1, ...tipo.bodyBold, fontSize: fontSize.body - 1, color: colors.ink },
  tituloLeido: { ...tipo.bodySemiBold, color: colors.inkMuted },
  fecha: { ...tipo.body, fontSize: fontSize.caption - 1, color: colors.inkMuted },
  texto: { ...tipo.body, fontSize: fontSize.caption + 1, lineHeight: 20, color: colors.inkMuted },
  de: { ...tipo.bodySemiBold, fontSize: fontSize.caption - 1, color: colors.marca, marginTop: 2 },
  punto: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lox, marginTop: 6 },
});
