import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { colors } from '@bbyo/theme';
import { LogoAnimado } from '@/components/LogoAnimado';
import { FondoMarca } from '@/components/FondoMarca';
import { useCuenta, type ResultadoEntrada } from '@/lib/cuenta';
import { leerSesion } from '@/lib/sesion';

/**
 * Arranque: la marca entra animada sobre índigo. Mientras, si hay una sesión guardada, se valida con la API:
 * quien ya había entrado abre directo en su inicio; el resto, en la parte pública.
 */
export default function Arranque() {
  const cuenta = useCuenta();
  const entrada = useRef<Promise<ResultadoEntrada | null>>(null);

  useEffect(() => {
    entrada.current = (async () => {
      const token = await leerSesion();
      return token ? cuenta.entrar(token) : null;
    })().catch(() => null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const seguir = async () => {
    // Como mucho se espera un poco más a la API: si tarda, se abre la parte pública y la sesión entra detrás.
    const r = await Promise.race([entrada.current, new Promise<null>((ok) => setTimeout(() => ok(null), 1500))]);
    router.replace(r === 'dentro' ? '/inicio' : r === 'cambiar' ? '/cambiar-password' : '/descubre');
  };

  return (
    <View style={styles.fondo}>
      <StatusBar style="light" />
      <FondoMarca />
      <LogoAnimado onTerminar={seguir} />
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.marca, alignItems: 'center', justifyContent: 'center' },
});
