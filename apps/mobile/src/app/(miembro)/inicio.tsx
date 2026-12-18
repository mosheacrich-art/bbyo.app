import { useRef, type ComponentRef } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from '@expo/vector-icons/Feather';
import type { Evento } from '@bbyo/shared';
import { colors, fontSize, radius, shadow, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';
import { Tarjeta } from '@/components/Tarjeta';
import { SeccionTitulo } from '@/components/SeccionTitulo';
import { Avatar } from '@/components/Avatar';
import { BotonIcono } from '@/components/BotonIcono';
import { FondoMarca } from '@/components/FondoMarca';
import { Imagen } from '@/components/Imagen';
import { Logotipo } from '@/components/Logotipo';
import { Revelar, useZonaRevelar, ZonaRevelar } from '@/components/Revelar';
import { CarruselEventos } from '@/components/CarruselEventos';
import { abrirEvento, colorDe, FechaBloque, Origen } from '@/components/TarjetaEvento';
import { API_URL } from '@/lib/api';
import { useDatos } from '@/lib/cuenta';
import { cuando, diasHasta, fechaCorta } from '@/lib/fechas';
import { useSubirAlInicio } from '@/lib/pestanaActiva';

const MARGEN = spacing.lg - 4;

export default function Inicio() {
  const { yo, board, miembrosChapter, proximos, avisos, albumes } = useDatos();
  const noMiembro = yo.acceso === 'usuario';
  const insets = useSafeAreaInsets();
  const lista = useRef<ComponentRef<typeof ScrollView>>(null);
  useSubirAlInicio(lista);
  const { zona, onScroll } = useZonaRevelar(0);

  const vivos = proximos.filter((e) => e.estado === 'publicado');
  // Lo siguiente: el primero al que va; si no va a ninguno, el primero del calendario.
  const siguiente = vivos.find((e) => e.apuntado) ?? vivos[0];
  const resto = vivos.filter((e) => e.id !== siguiente?.id);
  const voy = resto.filter((e) => e.apuntado);
  const deMiChapter = resto.filter((e) => !e.apuntado && e.capa === 'local' && e.chapter?.id === yo.chapter?.id);
  const deEspana = resto.filter((e) => !e.apuntado && !(e.capa === 'local' && e.chapter?.id === yo.chapter?.id));
  const sinLeer = avisos.filter((a) => !a.leido).length;
  const nombre = yo.nombre.split(' ')[0] ?? yo.nombre;

  return (
    <View style={styles.pantalla}>
      <StatusBar style="light" />
      <ScrollView ref={lista} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} scrollEventThrottle={16} onScroll={onScroll}>
        {/* Cabecera índigo a sangre: saludo, chapter y lo siguiente */}
        <View style={[styles.cabecera, { paddingTop: insets.top + spacing.md }]}>
          <View style={styles.rebote} />
          <View style={[StyleSheet.absoluteFill, styles.fondo]}>
            <FondoMarca />
          </View>
          <View style={styles.barra}>
            <Logotipo tono="claro" alto={26} />
            <View style={styles.acciones}>
              {noMiembro ? null : <BotonIcono
                tono="claro"
                icono="bell"
                etiqueta={sinLeer > 0 ? t.inicio.avisosSinLeer(sinLeer) : t.inicio.abrirAvisos}
                insignia={sinLeer}
                onPress={() => router.push('/avisos')}
              />}
              <Pressable onPress={() => router.push('/perfil')} accessibilityRole="button" accessibilityLabel={t.inicio.abrirPerfil} hitSlop={4}>
                <Avatar nombre={yo.nombre} apellidos={yo.nombre.split(' ')[1] ?? ''} tamano={44} tono="suave" />
              </Pressable>
            </View>
          </View>
          <View style={styles.titulos}>
            {yo.esPrueba ? <Text style={styles.demo}>{t.comun.cuentaPrueba}</Text> : null}
            <Text style={styles.saludo} accessibilityRole="header">
              {t.inicio.saludo(nombre)}
            </Text>
            <View style={styles.chapterFila}>
              <View style={[styles.chapterPunto, { backgroundColor: yo.chapter?.color ?? colors.acento }]} />
              <Text style={styles.chapter}>
                {yo.chapter ? `${yo.chapter.nombre} · ${noMiembro ? t.perfil.usuario : (yo.cargo ?? t.perfil.tipo[yo.tipo ?? 'miembro'])}` : t.inicio.sinChapter}
              </Text>
            </View>
          </View>
        </View>

        <ZonaRevelar zona={zona}>
          <View style={styles.contenido}>
            {/* Lo siguiente, montado sobre la cabecera */}
            <Revelar retraso={120} style={styles.sobreCabecera}>
              {siguiente ? <Siguiente evento={siguiente} /> : <Tarjeta><Text style={styles.texto}>{t.inicio.sinNada}</Text></Tarjeta>}
            </Revelar>

            {noMiembro ? (
              <Revelar retraso={160}>
                <Tarjeta onPress={() => router.push('/unete')} accessibilityLabel={t.inicio.noMiembro} style={styles.panel}>
                  <View style={[styles.panelIcono, { backgroundColor: colors.lox }]}>
                    <Feather name="lock" size={19} color={colors.white} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.titular}>{t.inicio.noMiembro}</Text>
                    <Text style={styles.texto}>{t.inicio.noMiembroTexto}</Text>
                  </View>
                  <Feather name="chevron-right" size={20} color={colors.inkMuted} />
                </Tarjeta>
              </Revelar>
            ) : null}

            {voy.length > 0 ? (
              <Revelar retraso={200}>
                <SeccionTitulo titulo={t.inicio.tusEventos} />
                <CarruselEventos eventos={voy} margen={MARGEN} />
              </Revelar>
            ) : null}

            {deMiChapter.length > 0 && yo.chapter ? (
              <Revelar retraso={260}>
                <SeccionTitulo titulo={t.inicio.enTuChapter(yo.chapter.nombre)} accion={{ texto: t.comun.verTodo, onPress: () => router.navigate('/eventos') }} />
                <CarruselEventos eventos={deMiChapter} margen={MARGEN} />
              </Revelar>
            ) : null}

            {deEspana.length > 0 ? (
              <Revelar>
                <SeccionTitulo titulo={t.inicio.enEspana} accion={{ texto: t.comun.verTodo, onPress: () => router.navigate('/eventos') }} />
                <CarruselEventos eventos={deEspana} margen={MARGEN} />
              </Revelar>
            ) : null}

            {avisos.length > 0 ? (
              <Revelar>
                <SeccionTitulo titulo={t.inicio.avisos} accion={{ texto: t.comun.verTodo, onPress: () => router.push('/avisos') }} />
                <Tarjeta onPress={() => router.push('/avisos')} accessibilityLabel={t.inicio.avisos} style={styles.avisos}>
                  {avisos.slice(0, 2).map((a, i) => (
                    <View key={a.id} style={[styles.aviso, i > 0 && styles.separado]}>
                      <View style={[styles.avisoPunto, a.leido && styles.avisoLeido]} />
                      <View style={styles.flex}>
                        <Text style={styles.titular} numberOfLines={1}>
                          {a.titulo}
                        </Text>
                        <Text style={styles.texto} numberOfLines={2}>
                          {a.texto}
                        </Text>
                      </View>
                      <Text style={styles.pequeno}>{fechaCorta(a.fecha).split(' ').slice(1).join(' ')}</Text>
                    </View>
                  ))}
                </Tarjeta>
              </Revelar>
            ) : null}

            {albumes.length > 0 ? (
              <Revelar>
                <SeccionTitulo titulo={t.inicio.fotos} accion={{ texto: t.comun.verTodo, onPress: () => router.navigate('/fotos') }} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.carruselFuera} contentContainerStyle={styles.carrusel}>
                  {albumes.map((a) => (
                    <Pressable
                      key={a.id}
                      onPress={() => router.push({ pathname: '/album/[id]', params: { id: a.id } })}
                      accessibilityRole="button"
                      accessibilityLabel={`${a.titulo}. ${t.fotos.total(a.total)}`}
                      style={({ pressed }) => [styles.album, pressed && styles.pulsada]}
                    >
                      {a.portada ? <Imagen url={a.portada} style={styles.albumFoto} /> : <View style={[styles.albumFoto, styles.albumVacio]} />}
                      <View style={styles.albumTextos}>
                        <Text style={styles.titular} numberOfLines={1}>
                          {a.titulo}
                        </Text>
                        <Text style={styles.pequeno}>{t.fotos.total(a.total)}</Text>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              </Revelar>
            ) : null}

            {yo.chapter ? (
              <Revelar>
                <SeccionTitulo titulo={t.inicio.tuChapter} />
                <Tarjeta style={styles.chapterTarjeta}>
                  <View style={styles.chapterCabecera}>
                    <View style={[styles.chapterInicial, { backgroundColor: yo.chapter.color }]}>
                      <Text style={styles.chapterLetra}>{yo.chapter.nombre.charAt(0)}</Text>
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.chapterNombre}>{yo.chapter.nombre}</Text>
                      {miembrosChapter !== null ? <Text style={styles.texto}>{t.inicio.miembros(miembrosChapter)}</Text> : null}
                    </View>
                  </View>
                  {board.length > 0 ? (
                    <View style={styles.board}>
                      <Text style={styles.boardEtiqueta}>{t.inicio.board.toUpperCase()}</Text>
                      {board.map((b) => (
                        <View key={b.nombre} style={styles.boardFila}>
                          <Avatar nombre={b.nombre} apellidos={b.nombre.split(' ')[1] ?? ''} tamano={36} />
                          <View style={styles.flex}>
                            <Text style={styles.titular}>{b.nombre}</Text>
                            {b.cargo ? <Text style={styles.pequeno}>{b.cargo}</Text> : null}
                          </View>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </Tarjeta>
              </Revelar>
            ) : null}

            {yo.esJefe ? (
              <Revelar>
                <Tarjeta onPress={() => Linking.openURL(`${API_URL}/panel/`).catch(() => {})} accessibilityLabel={t.inicio.panel} style={styles.panel}>
                  <View style={styles.panelIcono}>
                    <Feather name="sliders" size={20} color={colors.white} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.titular}>{t.inicio.panel}</Text>
                    <Text style={styles.texto}>{t.inicio.panelTexto}</Text>
                  </View>
                  <Feather name="arrow-up-right" size={20} color={colors.inkMuted} />
                </Tarjeta>
              </Revelar>
            ) : null}
          </View>
        </ZonaRevelar>
      </ScrollView>
    </View>
  );
}

/** El evento que toca: el cartel en grande, cuánto falta y si ya está apuntado. */
function Siguiente({ evento: e }: { evento: Evento }) {
  const dias = diasHasta(e.inicio);
  return (
    <Pressable
      onPress={() => abrirEvento(e.id)}
      accessibilityRole="button"
      accessibilityLabel={`${t.inicio.loSiguiente}: ${e.titulo}. ${cuando(e.inicio)}`}
      style={({ pressed }) => [styles.siguiente, pressed && styles.pulsada]}
    >
      {e.flyer ? <Imagen url={e.flyer} style={styles.siguienteCartel} /> : <FechaBloque iso={e.inicio} color={colorDe(e)} />}
      <View style={styles.siguienteCuerpo}>
        <Text style={styles.siguienteEtiqueta}>{(e.apuntado ? t.inicio.vas : t.inicio.loSiguiente).toUpperCase()}</Text>
        <Text style={styles.siguienteTitulo} numberOfLines={2}>
          {e.titulo}
        </Text>
        <Origen evento={e} />
        <Text style={styles.texto} numberOfLines={1}>
          {cuando(e.inicio)}
        </Text>
        <View style={[styles.faltan, e.apuntado && styles.faltanVoy]}>
          <Feather name={e.apuntado ? 'check' : 'clock'} size={12} color={e.apuntado ? colors.success : colors.marca} />
          <Text style={[styles.faltanTexto, e.apuntado && { color: colors.success }]}>{t.inicio.faltan(dias)}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.canvasApp },
  scroll: { paddingBottom: spacing.xxl },
  flex: { flex: 1, gap: 2 },
  pulsada: { transform: [{ scale: 0.975 }], opacity: 0.95 },

  cabecera: { backgroundColor: colors.marca, borderBottomLeftRadius: radius.xl + 4, borderBottomRightRadius: radius.xl + 4, paddingBottom: spacing.xxl + spacing.lg },
  /** Mismo color por encima, para que al estirar la lista en iOS no aparezca un hueco claro. */
  rebote: { position: 'absolute', left: 0, right: 0, top: -600, height: 600, backgroundColor: colors.marca },
  fondo: { borderBottomLeftRadius: radius.xl + 4, borderBottomRightRadius: radius.xl + 4, overflow: 'hidden' },
  barra: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: MARGEN + spacing.xs },
  acciones: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  titulos: { paddingHorizontal: MARGEN + spacing.xs, marginTop: spacing.lg, gap: spacing.xs + 2 },
  demo: { ...tipo.bodySemiBold, fontSize: fontSize.caption - 1, color: colors.acento },
  saludo: { ...tipo.heading, fontSize: fontSize.display + 4, lineHeight: 43, letterSpacing: -1.4, color: colors.white },
  chapterFila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chapterPunto: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: colors.white },
  chapter: { ...tipo.bodySemiBold, fontSize: fontSize.body - 1, color: colors.suave },

  contenido: { paddingHorizontal: MARGEN, gap: spacing.xl + 4 },
  sobreCabecera: { marginTop: -(spacing.xxl + 4), marginBottom: -spacing.sm },
  titular: { flexShrink: 1, ...tipo.bodyBold, fontSize: fontSize.body, color: colors.ink },
  texto: { ...tipo.body, fontSize: fontSize.caption + 1, lineHeight: 20, color: colors.inkMuted },
  pequeno: { ...tipo.body, fontSize: fontSize.caption - 1, color: colors.inkMuted },

  siguiente: { flexDirection: 'row', gap: spacing.md, backgroundColor: colors.white, borderRadius: radius.xl, padding: spacing.sm + 4, ...shadow.hero },
  siguienteCartel: { width: 118, height: 148, borderRadius: radius.lg - 4 },
  siguienteCuerpo: { flex: 1, gap: 5, justifyContent: 'center', paddingRight: spacing.xs },
  siguienteEtiqueta: { ...tipo.bodyBold, fontSize: fontSize.micro, letterSpacing: 1.2, color: colors.lox },
  siguienteTitulo: { ...tipo.heading, fontSize: fontSize.h2 - 1, lineHeight: 24, letterSpacing: -0.6, color: colors.inkTitle },
  faltan: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', backgroundColor: colors.suave, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, marginTop: 2 },
  faltanVoy: { backgroundColor: colors.successSoft },
  faltanTexto: { ...tipo.bodyBold, fontSize: fontSize.micro + 1, color: colors.marca },

  avisos: { paddingVertical: spacing.xs, paddingHorizontal: spacing.lg - 2 },
  aviso: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm + 4, paddingVertical: spacing.md - 2 },
  separado: { borderTopWidth: 1, borderTopColor: colors.hairline },
  avisoPunto: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.lox, marginTop: 6 },
  avisoLeido: { backgroundColor: colors.border },

  carruselFuera: { marginHorizontal: -MARGEN },
  carrusel: { gap: spacing.sm + 4, paddingHorizontal: MARGEN, paddingBottom: spacing.md },
  album: { width: 200, backgroundColor: colors.white, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  albumFoto: { height: 132 },
  albumVacio: { backgroundColor: colors.suave },
  albumTextos: { padding: spacing.md - 2, gap: 2 },

  chapterTarjeta: { gap: spacing.md },
  chapterCabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  chapterInicial: { width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  chapterLetra: { ...tipo.heading, fontWeight: '900', fontSize: 28, color: colors.white },
  chapterNombre: { ...tipo.heading, fontSize: fontSize.h2 - 2, letterSpacing: -0.5, color: colors.inkTitle },
  board: { gap: spacing.sm + 2, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: spacing.md },
  boardEtiqueta: { ...tipo.bodyBold, fontSize: fontSize.micro, letterSpacing: 1, color: colors.inkMuted },
  boardFila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 4 },

  panel: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  panelIcono: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.marca, alignItems: 'center', justifyContent: 'center' },
});
