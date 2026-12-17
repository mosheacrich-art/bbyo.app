import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { colors, festivos, fontSize, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { PantallaPestana } from '@/components/PantallaPestana';
import { Tarjeta } from '@/components/Tarjeta';
import { Boton } from '@/components/Boton';
import { Revelar } from '@/components/Revelar';
import { BotonEntrar } from '@/components/publico/BotonEntrar';

/** Cómo se entra en BBYO, en tres pasos. */
export default function Unete() {
  const p = t.publico;
  return (
    <PantallaPestana titulo={p.uneteTitulo} subtitulo={p.uneteSubtitulo} arriba={<BotonEntrar tono="oscuro" />}>
      <View style={styles.pila}>
        {p.pasos.map((paso, i) => (
          <Revelar key={paso.titulo} retraso={i * 90}>
            <Tarjeta style={styles.paso}>
              <Text style={[styles.numero, { color: festivos[i + 1] }]}>{i + 1}</Text>
              <View style={styles.textos}>
                <Text style={styles.titulo}>{paso.titulo}</Text>
                <Text style={styles.texto}>{paso.texto}</Text>
              </View>
            </Tarjeta>
          </Revelar>
        ))}
      </View>
      <Revelar retraso={320} style={styles.acciones}>
        <Boton titulo={p.verEventos} onPress={() => router.navigate('/descubre')} />
        <Boton variante="texto" titulo={p.verChapters} onPress={() => router.navigate('/chapters')} style={{ alignSelf: 'center' }} />
      </Revelar>
    </PantallaPestana>
  );
}

const styles = StyleSheet.create({
  pila: { gap: spacing.sm + 4 },
  paso: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + 2 },
  numero: { ...tipo.heading, fontWeight: '900', fontSize: 56, lineHeight: 58, letterSpacing: -3, width: 44, textAlign: 'center', fontVariant: ['tabular-nums'] },
  textos: { flex: 1, gap: 3 },
  titulo: { ...tipo.heading, fontSize: fontSize.lead, letterSpacing: -0.4, color: colors.inkTitle },
  texto: { ...tipo.body, fontSize: fontSize.body - 1, lineHeight: 22, color: colors.inkMuted },
  acciones: { gap: spacing.sm },
});
