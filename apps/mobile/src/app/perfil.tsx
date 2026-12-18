import { StyleSheet, Text, View } from 'react-native';
import { Redirect, router } from 'expo-router';
import { colors, fontSize, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { Emergente, useCerrarEmergente } from '@/components/Emergente';
import { Avatar } from '@/components/Avatar';
import { Boton } from '@/components/Boton';
import { useCuenta } from '@/lib/cuenta';

/** Mi perfil, en una ventana emergente: quién soy en BBYO y cerrar sesión. */
export default function Perfil() {
  const { estado, restaurada } = useCuenta();
  if (estado.fase === 'fuera' && !restaurada) return null;
  if (estado.fase !== 'dentro') return <Redirect href="/login" />;
  const { yo } = estado.datos;
  return (
    <Emergente
      cabecera={
        <View style={styles.cabecera}>
          <Avatar nombre={yo.nombre} apellidos={yo.nombre.split(' ')[1] ?? ''} tamano={60} />
          <View style={styles.titulos}>
            <Text style={styles.nombre} accessibilityRole="header">
              {yo.nombre}
            </Text>
            <Text style={styles.cargo}>{yo.acceso === 'usuario' ? t.perfil.usuario : (yo.cargo ?? t.perfil.tipo[yo.tipo ?? 'miembro'])}</Text>
          </View>
        </View>
      }
    >
      <View>
        {yo.chapter ? <Fila etiqueta={t.perfil.chapter} valor={yo.chapter.ciudad && yo.chapter.ciudad !== yo.chapter.nombre ? `${yo.chapter.nombre} · ${yo.chapter.ciudad}` : yo.chapter.nombre} /> : null}
        <Fila etiqueta={t.perfil.correo} valor={yo.email} />
      </View>
      <Salir />
    </Emergente>
  );
}

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={styles.fila}>
      <Text style={styles.etiqueta}>{etiqueta.toUpperCase()}</Text>
      <Text style={styles.valor}>{valor}</Text>
    </View>
  );
}

function Salir() {
  const { salir } = useCuenta();
  const cerrar = useCerrarEmergente();
  // Primero se va a la pantalla de entrar y después se cierra la sesión: así la zona de miembros no llega a quedarse sin datos en pantalla.
  return (
    <Boton
      variante="texto"
      titulo={t.perfil.salir}
      onPress={() =>
        cerrar(() => {
          router.replace('/login');
          setTimeout(() => void salir(), 60);
        })
      }
      style={{ alignSelf: 'center' }}
    />
  );
}

const styles = StyleSheet.create({
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  titulos: { flex: 1, gap: 2 },
  nombre: { ...tipo.heading, fontSize: fontSize.h2, letterSpacing: -0.6, color: colors.inkTitle },
  cargo: { ...tipo.bodySemiBold, fontSize: fontSize.caption + 1, color: colors.marca },
  fila: { paddingVertical: spacing.sm + 4, gap: 2, borderTopWidth: 1, borderTopColor: colors.hairline },
  etiqueta: { ...tipo.bodyBold, fontSize: fontSize.micro, letterSpacing: 0.9, color: colors.inkMuted },
  valor: { ...tipo.bodySemiBold, fontSize: fontSize.body, color: colors.ink },
});
