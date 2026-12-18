import { StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import { colors, festivos, fontSize, radius, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { PantallaPestana } from '@/components/PantallaPestana';
import { SeccionTitulo } from '@/components/SeccionTitulo';
import { Tarjeta } from '@/components/Tarjeta';
import { Boton } from '@/components/Boton';
import { Revelar } from '@/components/Revelar';
import { useCuenta } from '@/lib/cuenta';

type Icono = keyof typeof Feather.glyphMap;

/**
 * Qué es ser miembro, cómo se consigue hoy y el alta desde la app, que todavía no existe:
 * no se sabe aún qué datos se piden ni cómo se paga, y la pantalla lo dice tal cual.
 * Se abre desde dentro (Inicio, Más o un evento con candado): la ve quien ya tiene cuenta y todavía no es miembro.
 */
export default function Unete() {
  const { estado, restaurada } = useCuenta();
  const p = t.publico;
  const m = p.miembro;
  if (estado.fase === 'fuera' && !restaurada) return null;
  if (estado.fase !== 'dentro') return <Redirect href="/login" />;
  const volver = () => (router.canGoBack() ? router.back() : router.replace('/inicio'));
  return (
    <PantallaPestana titulo={p.uneteTitulo} subtitulo={p.uneteSubtitulo} volver={volver}>
      {estado.datos.yo.acceso === 'miembro' ? (
        <Tarjeta style={styles.yaLoEres}>
          <Feather name="check-circle" size={20} color={colors.success} />
          <Text style={styles.yaLoEresTexto}>{m.yaLoEres}</Text>
        </Tarjeta>
      ) : null}
      <Revelar>
        <Tarjeta style={styles.cabecera}>
          <View style={styles.burbuja} />
          <View style={styles.burbuja2} />
          <Text style={styles.antetitulo}>{m.antetitulo.toUpperCase()}</Text>
          <Text style={styles.cabeceraTitulo}>{m.titulo}</Text>
          <Text style={styles.cabeceraTexto}>{m.texto}</Text>
        </Tarjeta>
      </Revelar>

      <Revelar retraso={90}>
        <SeccionTitulo titulo={m.incluyeTitulo} />
        <Tarjeta style={styles.lista}>
          {m.incluye.map((v, i) => (
            <View key={v.titulo} style={[styles.fila, i > 0 && styles.separada]}>
              <View style={[styles.icono, { backgroundColor: festivos[i % festivos.length] }]}>
                <Feather name={v.icono as Icono} size={19} color={colors.white} />
              </View>
              <View style={styles.textos}>
                <Text style={styles.titulo}>{v.titulo}</Text>
                <Text style={styles.texto}>{v.texto}</Text>
              </View>
            </View>
          ))}
        </Tarjeta>
      </Revelar>

      <Revelar>
        <SeccionTitulo titulo={m.comoTitulo} />
        <View style={styles.pila}>
          {p.pasos.map((paso, i) => (
            <Tarjeta key={paso.titulo} style={styles.paso}>
              <Text style={[styles.numero, { color: festivos[i + 1] }]}>{i + 1}</Text>
              <View style={styles.textos}>
                <Text style={styles.titulo}>{paso.titulo}</Text>
                <Text style={styles.texto}>{paso.texto}</Text>
              </View>
            </Tarjeta>
          ))}
        </View>
      </Revelar>

      <Revelar>
        <Tarjeta style={styles.alta}>
          <View style={styles.etiqueta}>
            <Feather name="clock" size={13} color={colors.marcaOscura} />
            <Text style={styles.etiquetaTexto}>{m.altaAntetitulo.toUpperCase()}</Text>
          </View>
          <Text style={styles.altaTitulo}>{m.altaTitulo}</Text>
          <Text style={styles.texto}>{m.altaTexto}</Text>
          <View style={styles.puntos}>
            {m.altaPuntos.map((x, i) => (
              <View key={x.titulo} style={[styles.punto, i > 0 && styles.separada]}>
                <Text style={styles.puntoTitulo}>{x.titulo}</Text>
                <Text style={styles.puntoEstado}>{x.estado}</Text>
              </View>
            ))}
          </View>
          <Boton titulo={m.altaBoton} onPress={() => {}} deshabilitado />
          <Text style={styles.mientras}>{m.altaMientras}</Text>
        </Tarjeta>
      </Revelar>

      <Revelar style={styles.acciones}>
        <Boton titulo={p.verEventos} onPress={() => router.replace('/eventos')} />
      </Revelar>
    </PantallaPestana>
  );
}

const styles = StyleSheet.create({
  pila: { gap: spacing.sm + 4 },
  textos: { flex: 1, gap: 3 },
  titulo: { ...tipo.heading, fontSize: fontSize.lead, letterSpacing: -0.4, color: colors.inkTitle },
  texto: { ...tipo.body, fontSize: fontSize.body - 1, lineHeight: 22, color: colors.inkMuted },
  separada: { borderTopWidth: 1, borderTopColor: colors.hairline },

  cabecera: { backgroundColor: colors.marca, padding: spacing.lg + 2, gap: spacing.sm, overflow: 'hidden' },
  burbuja: { position: 'absolute', right: -70, top: -80, width: 220, height: 220, borderRadius: 110, backgroundColor: colors.lox, opacity: 0.55 },
  burbuja2: { position: 'absolute', right: 40, bottom: -90, width: 150, height: 150, borderRadius: 75, backgroundColor: colors.acento, opacity: 0.35 },
  antetitulo: { ...tipo.bodyBold, fontSize: fontSize.micro, letterSpacing: 1.4, color: colors.acento },
  cabeceraTitulo: { ...tipo.heading, fontWeight: '900', fontSize: 34, lineHeight: 36, letterSpacing: -1.4, color: colors.white },
  cabeceraTexto: { ...tipo.body, fontSize: fontSize.body, lineHeight: 23, color: colors.suave },

  lista: { paddingVertical: spacing.xs, paddingHorizontal: spacing.lg - 2 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  icono: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },

  paso: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + 2 },
  numero: { ...tipo.heading, fontWeight: '900', fontSize: 56, lineHeight: 58, letterSpacing: -3, width: 44, textAlign: 'center', fontVariant: ['tabular-nums'] },

  alta: { gap: spacing.sm + 2, padding: spacing.lg + 2, borderWidth: 2, borderColor: colors.suave },
  etiqueta: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.acento, borderRadius: radius.pill, paddingVertical: 5, paddingHorizontal: 11 },
  etiquetaTexto: { ...tipo.bodyBold, fontSize: fontSize.micro, letterSpacing: 1, color: colors.marcaOscura },
  altaTitulo: { ...tipo.heading, fontWeight: '900', fontSize: 26, lineHeight: 29, letterSpacing: -0.9, color: colors.inkTitle },
  puntos: { marginVertical: spacing.xs },
  punto: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.sm + 4 },
  puntoTitulo: { ...tipo.bodySemiBold, fontSize: fontSize.body, color: colors.ink, flex: 1 },
  puntoEstado: { ...tipo.bodyBold, fontSize: fontSize.caption, color: colors.inkMuted },
  mientras: { ...tipo.body, fontSize: fontSize.caption + 1, lineHeight: 20, color: colors.inkMuted, textAlign: 'center' },

  acciones: { gap: spacing.sm },
  yaLoEres: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 4, backgroundColor: colors.successSoft },
  yaLoEresTexto: { ...tipo.bodySemiBold, fontSize: fontSize.body, color: colors.success, flex: 1 },
});
