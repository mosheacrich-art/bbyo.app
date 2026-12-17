import { Tabs } from 'expo-router';
import { colors } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { BarraPestanas } from '@/components/BarraPestanas';

const ICONOS = { descubre: 'star', chapters: 'map-pin', unete: 'user-plus' } as const;

/**
 * Parte pública de la app, sin iniciar sesión: qué es BBYO, los eventos abiertos a quien quiera probar, los chapters
 * y cómo unirse. Los miembros entran a su zona desde «Entrar», arriba en cada pantalla.
 */
export default function PublicoLayout() {
  return (
    <Tabs tabBar={(props) => <BarraPestanas {...props} iconos={ICONOS} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.canvasApp } }}>
      <Tabs.Screen name="descubre" options={{ title: t.publico.pestanas.descubre }} />
      <Tabs.Screen name="chapters" options={{ title: t.publico.pestanas.chapters }} />
      <Tabs.Screen name="unete" options={{ title: t.publico.pestanas.unete }} />
    </Tabs>
  );
}
