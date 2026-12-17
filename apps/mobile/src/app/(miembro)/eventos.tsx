import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { PantallaPestana } from '@/components/PantallaPestana';
import { Segmentos } from '@/components/Segmentos';
import { TarjetaEvento } from '@/components/TarjetaEvento';
import { Vacio } from '@/components/Estado';
import { useDatos } from '@/lib/cuenta';
import { mesLargo } from '@/lib/fechas';

type Filtro = 'todos' | 'chapter' | 'espana';

/** El calendario: todo lo que viene, por meses, y filtrado por mi chapter o por lo de toda España. */
export default function Eventos() {
  const { proximos, yo } = useDatos();
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const opciones = useMemo(
    () => [
      { valor: 'todos' as const, texto: t.eventos.filtros.todos },
      ...(yo.chapter ? [{ valor: 'chapter' as const, texto: yo.chapter.nombre }] : []),
      { valor: 'espana' as const, texto: t.eventos.filtros.espana },
    ],
    [yo.chapter],
  );

  const visibles = proximos.filter((e) => (filtro === 'todos' ? true : filtro === 'chapter' ? e.capa === 'local' && e.chapter?.id === yo.chapter?.id : e.capa !== 'local'));
  const meses: { mes: string; eventos: typeof visibles }[] = [];
  for (const e of visibles) {
    const mes = mesLargo(e.inicio);
    const ultimo = meses[meses.length - 1];
    if (ultimo?.mes === mes) ultimo.eventos.push(e);
    else meses.push({ mes, eventos: [e] });
  }

  // Al cambiar de filtro, la lista entra de nuevo (sube un poco y se aclara).
  const entra = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    entra.setValue(0);
    Animated.timing(entra, { toValue: 1, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [filtro, entra]);

  return (
    <PantallaPestana titulo={t.eventos.titulo}>
      <Segmentos opciones={opciones} valor={filtro} onCambio={setFiltro} />
      <Animated.View style={[styles.lista, { opacity: entra, transform: [{ translateY: entra.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}>
        {meses.length === 0 ? (
          <Vacio icono="calendar" texto={t.eventos.vacio} />
        ) : (
          meses.map((m) => (
            <View key={m.mes} style={styles.mes}>
              <Text style={styles.mesTitulo} accessibilityRole="header">
                {m.mes}
              </Text>
              {m.eventos.map((e) => (
                <TarjetaEvento key={e.id} evento={e} />
              ))}
            </View>
          ))
        )}
      </Animated.View>
    </PantallaPestana>
  );
}

const styles = StyleSheet.create({
  lista: { gap: spacing.lg },
  mes: { gap: spacing.sm + 4 },
  mesTitulo: { ...tipo.heading, fontSize: fontSize.h2 - 2, letterSpacing: -0.5, color: colors.inkTitle, paddingHorizontal: spacing.xs },
});
