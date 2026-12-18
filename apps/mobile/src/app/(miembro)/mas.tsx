import { useCallback, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Feather from '@expo/vector-icons/Feather';
import type { Recurso } from '@bbyo/shared';
import { colors, fontSize, radius, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { PantallaPestana } from '@/components/PantallaPestana';
import { SeccionTitulo } from '@/components/SeccionTitulo';
import { Tarjeta } from '@/components/Tarjeta';
import { Avatar } from '@/components/Avatar';
import { Aviso } from '@/components/Aviso';
import { Revelar } from '@/components/Revelar';
import { Cargando, Vacio } from '@/components/Estado';
import { SoloMiembros } from '@/components/SoloMiembros';
import { api, API_URL } from '@/lib/api';
import { useDatos } from '@/lib/cuenta';
import { usePedir } from '@/lib/usePedir';

type Icono = keyof typeof Feather.glyphMap;

const iconoDe = (r: Recurso): Icono =>
  r.tipo === 'enlace' ? 'link' : r.tipoMime?.startsWith('image/') ? 'image' : r.tipoMime?.startsWith('video/') ? 'film' : r.tipoMime?.startsWith('audio/') ? 'music' : 'file-text';

/** Todo lo demás: el toolbox (materiales que suben los jefes), los enlaces de BBYO y la cuenta. */
export default function Mas() {
  const { token, yo, enlaces } = useDatos();
  const noMiembro = yo.acceso === 'usuario';
  const { estado, reintentar, refrescar } = usePedir(() => api.toolbox(token), [token]);
  const [error, setError] = useState(false);
  const [abriendo, setAbriendo] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      void refrescar();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  /** Un enlace se abre tal cual; un archivo, con una dirección firmada que la API da en el momento y caduca. */
  async function abrir(r: Recurso) {
    setError(false);
    let url = r.url;
    if (r.tipo === 'archivo') {
      setAbriendo(r.id);
      const res = await api.verRecurso(token, r.id);
      setAbriendo(null);
      url = res.ok ? res.valor.url : null;
    }
    if (!url) return setError(true);
    Linking.openURL(url).catch(() => setError(true));
  }

  const categorias: { nombre: string; recursos: Recurso[] }[] = [];
  if (estado.fase === 'listo') {
    for (const r of estado.valor) {
      const c = categorias.find((x) => x.nombre === r.categoria);
      if (c) c.recursos.push(r);
      else categorias.push({ nombre: r.categoria, recursos: [r] });
    }
  }

  return (
    <PantallaPestana titulo={t.mas.titulo}>
      <Revelar>
        <Tarjeta onPress={() => router.push('/perfil')} accessibilityLabel={t.inicio.abrirPerfil} style={styles.cuenta}>
          <Avatar nombre={yo.nombre} apellidos={yo.nombre.split(' ')[1] ?? ''} tamano={52} />
          <View style={styles.flex}>
            <Text style={styles.nombre}>{yo.nombre}</Text>
            <Text style={styles.texto}>{[yo.chapter?.nombre, noMiembro ? t.perfil.usuario : (yo.cargo ?? t.perfil.tipo[yo.tipo ?? 'miembro'])].filter(Boolean).join(' · ')}</Text>
          </View>
          <Feather name="chevron-right" size={20} color={colors.inkMuted} />
        </Tarjeta>
      </Revelar>

      {yo.esJefe ? (
        <Revelar retraso={70}>
          <Tarjeta onPress={() => Linking.openURL(`${API_URL}/panel/`).catch(() => setError(true))} accessibilityLabel={t.inicio.panel} style={styles.panel}>
            <View style={styles.panelIcono}>
              <Feather name="sliders" size={20} color={colors.marcaOscura} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.panelTitulo}>{t.inicio.panel}</Text>
              <Text style={styles.panelTexto}>{t.inicio.panelTexto}</Text>
            </View>
            <Feather name="arrow-up-right" size={20} color={colors.suave} />
          </Tarjeta>
        </Revelar>
      ) : null}

      {noMiembro ? (
        <Revelar retraso={70}>
          <Tarjeta onPress={() => router.push('/unete')} accessibilityLabel={t.mas.serMiembro} style={styles.panel}>
            <View style={styles.panelIcono}>
              <Feather name="star" size={20} color={colors.marcaOscura} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.panelTitulo}>{t.mas.serMiembro}</Text>
              <Text style={styles.panelTexto}>{t.mas.serMiembroTexto}</Text>
            </View>
            <Feather name="chevron-right" size={20} color={colors.suave} />
          </Tarjeta>
        </Revelar>
      ) : null}

      {error ? <Aviso texto={t.mas.errorAbrir} /> : null}

      <Revelar retraso={140}>
        <SeccionTitulo titulo={t.mas.toolbox} />
        {noMiembro ? (
          <SoloMiembros icono="folder" texto={t.mas.toolboxMiembros} />
        ) : estado.fase === 'cargando' ? (
          <Cargando />
        ) : estado.fase === 'error' ? (
          <Vacio icono="wifi-off" texto={t.comun.sinConexion} reintentar={reintentar} />
        ) : categorias.length === 0 ? (
          <Vacio icono="folder" texto={t.mas.toolboxVacio} />
        ) : (
          <View style={styles.pila}>
            {categorias.map((c) => (
              <Tarjeta key={c.nombre} style={styles.lista}>
                <Text style={styles.categoria}>{c.nombre.toUpperCase()}</Text>
                {c.recursos.map((r, i) => (
                  <Pressable
                    key={r.id}
                    onPress={() => abrir(r)}
                    disabled={abriendo === r.id}
                    accessibilityRole={r.tipo === 'enlace' ? 'link' : 'button'}
                    accessibilityLabel={r.titulo}
                    style={({ pressed }) => [styles.fila, i > 0 && styles.separada, (pressed || abriendo === r.id) && styles.pulsada]}
                  >
                    <View style={styles.icono}>
                      <Feather name={iconoDe(r)} size={18} color={colors.marca} />
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.titular}>{r.titulo}</Text>
                      {r.descripcion ? (
                        <Text style={styles.texto} numberOfLines={2}>
                          {r.descripcion}
                        </Text>
                      ) : null}
                      {r.soloBoards ? <Text style={styles.soloBoards}>{t.mas.soloBoards}</Text> : null}
                    </View>
                    <Feather name={r.tipo === 'enlace' ? 'arrow-up-right' : 'download'} size={18} color={colors.inkMuted} />
                  </Pressable>
                ))}
              </Tarjeta>
            ))}
          </View>
        )}
      </Revelar>

      {enlaces.length > 0 ? (
        <Revelar>
          <SeccionTitulo titulo={t.mas.enlaces} />
          <Tarjeta style={styles.lista}>
            {enlaces.map((e, i) => (
              <Pressable
                key={e.id}
                onPress={() => Linking.openURL(e.url).catch(() => setError(true))}
                accessibilityRole="link"
                accessibilityLabel={e.titulo}
                style={({ pressed }) => [styles.fila, i > 0 && styles.separada, pressed && styles.pulsada]}
              >
                <View style={styles.flex}>
                  <Text style={styles.titular}>{e.titulo}</Text>
                  {e.nota ? <Text style={styles.texto}>{e.nota}</Text> : null}
                </View>
                <Feather name="arrow-up-right" size={18} color={colors.inkMuted} />
              </Pressable>
            ))}
          </Tarjeta>
        </Revelar>
      ) : null}
    </PantallaPestana>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  pila: { gap: spacing.sm + 4 },
  pulsada: { opacity: 0.55 },
  cuenta: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md + 2 },
  nombre: { ...tipo.heading, fontSize: fontSize.lead, letterSpacing: -0.4, color: colors.inkTitle },
  texto: { ...tipo.body, fontSize: fontSize.caption + 1, lineHeight: 20, color: colors.inkMuted },
  titular: { ...tipo.bodySemiBold, fontSize: fontSize.body, color: colors.ink },

  panel: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md + 2, backgroundColor: colors.marca },
  panelIcono: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.acento, alignItems: 'center', justifyContent: 'center' },
  panelTitulo: { ...tipo.heading, fontSize: fontSize.body + 1, letterSpacing: -0.3, color: colors.white },
  panelTexto: { ...tipo.body, fontSize: fontSize.caption + 1, lineHeight: 19, color: colors.suave },

  lista: { paddingVertical: spacing.sm, paddingHorizontal: spacing.lg - 2 },
  categoria: { ...tipo.bodyBold, fontSize: fontSize.micro, letterSpacing: 1, color: colors.inkMuted, paddingTop: spacing.sm + 2, paddingBottom: spacing.xs },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 60, paddingVertical: spacing.sm + 4 },
  separada: { borderTopWidth: 1, borderTopColor: colors.hairline },
  icono: { width: 40, height: 40, borderRadius: radius.sm + 2, backgroundColor: colors.suave, alignItems: 'center', justifyContent: 'center' },
  soloBoards: { ...tipo.bodyBold, fontSize: fontSize.micro, color: colors.lox, marginTop: 2 },
});
