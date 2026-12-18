import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { colors } from '@bbyo/theme';
import { LogoAnimado } from '@/components/LogoAnimado';
import { FondoMarca } from '@/components/FondoMarca';
import { destinoDe, useCuenta } from '@/lib/cuenta';

/**
 * Arranque: la marca entra animada sobre índigo. Mientras, si hay una sesión guardada, se valida con la API:
 * quien ya había entrado abre directo en su inicio; el resto, en la pantalla de entrar. No hay nada que ver sin cuenta.
 */
export default function Arranque() {
  const cuenta = useCuenta();
  const seguir = async () => {
    // Se espera a saber si la sesión guardada vale (como mucho unos segundos), para no enseñar «Entrar» a quien ya está dentro.
    const r = await Promise.race([cuenta.restauracion, new Promise<null>((ok) => setTimeout(() => ok(null), 6000))]);
    router.replace(destinoDe(r));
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
