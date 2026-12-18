import { Redirect, Tabs } from 'expo-router';
import { colors } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { useCuenta } from '@/lib/cuenta';
import { BarraPestanas } from '@/components/BarraPestanas';

const ICONOS = { inicio: 'home', eventos: 'calendar', fotos: 'image', mas: 'grid' } as const;

/**
 * Zona de miembros: Inicio, Eventos, Fotos y Más. Avisos y perfil se abren desde la cabecera de Inicio.
 * Sin sesión vuelve a iniciar sesión; con la contraseña provisional, a cambiarla; con la cuenta sin aceptar, a esperar.
 */
export default function MiembroLayout() {
  const { estado, restaurada } = useCuenta();
  // Al recargar la página, la sesión guardada tarda un instante en volver: se espera antes de mandar a nadie a entrar.
  if (estado.fase === 'fuera' && !restaurada) return null;
  if (estado.fase === 'fuera') return <Redirect href="/login" />;
  if (estado.fase === 'cambiar') return <Redirect href="/cambiar-password" />;
  if (estado.fase === 'pendiente') return <Redirect href="/pendiente" />;

  return (
    <Tabs tabBar={(props) => <BarraPestanas {...props} iconos={ICONOS} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.canvasApp } }}>
      <Tabs.Screen name="inicio" options={{ title: t.pestanas.inicio }} />
      <Tabs.Screen name="eventos" options={{ title: t.pestanas.eventos }} />
      <Tabs.Screen name="fotos" options={{ title: t.pestanas.fotos }} />
      <Tabs.Screen name="mas" options={{ title: t.pestanas.mas }} />
    </Tabs>
  );
}
