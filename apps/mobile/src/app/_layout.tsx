import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import Feather from '@expo/vector-icons/Feather';
import { colors } from '@bbyo/theme';
import { CuentaProvider } from '@/lib/cuenta';
import { PortadaProvider } from '@/lib/portada';
import { MarcoWeb } from '@/components/MarcoWeb';

SplashScreen.preventAutoHideAsync();

const EMERGENTE = { presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } } as const;

export default function RootLayout() {
  const [cargadas, error] = useFonts({ ...Feather.font });

  useEffect(() => {
    if (cargadas || error) SplashScreen.hideAsync();
  }, [cargadas, error]);

  if (!cargadas && !error) return null;

  return (
    <CuentaProvider>
      <PortadaProvider>
        <MarcoWeb>
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.canvasApp }, animation: 'slide_from_right' }}>
            <Stack.Screen name="index" options={{ contentStyle: { backgroundColor: colors.marca }, animation: 'none' }} />
            <Stack.Screen name="(auth)/login" options={{ animation: 'fade' }} />
            <Stack.Screen name="(auth)/cambiar-password" options={{ animation: 'fade', gestureEnabled: false }} />
            <Stack.Screen name="(miembro)" options={{ animation: 'fade' }} />
            <Stack.Screen name="(publico)" options={{ animation: 'fade' }} />
            <Stack.Screen name="evento/[id]" />
            <Stack.Screen name="album/[id]" />
            {/* Ventanas emergentes sobre la pantalla en la que estaba la persona (ver components/Emergente) */}
            <Stack.Screen name="avisos" options={EMERGENTE} />
            <Stack.Screen name="perfil" options={EMERGENTE} />
          </Stack>
        </MarcoWeb>
      </PortadaProvider>
    </CuentaProvider>
  );
}
