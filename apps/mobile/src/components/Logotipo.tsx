import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, logo, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';

type Props = {
  /** "claro" sobre fondo índigo o sobre una foto, "oscuro" sobre fondo blanco. */
  tono: 'claro' | 'oscuro';
  /** Alto del logotipo en puntos. */
  alto?: number;
  conPais?: boolean;
};

/** El logotipo de BBYO (símbolo y letras) en un solo color y, al lado, «España». */
export function Logotipo({ tono, alto = 28, conPais = true }: Props) {
  const color = tono === 'claro' ? colors.white : colors.marca;
  const h = alto * 1.2;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t.marca.completo} style={styles.fila}>
      <Svg width={(h * logo.ancho) / logo.alto} height={h} viewBox={`0 0 ${logo.ancho} ${logo.alto}`}>
        <Path d={logo.simbolo + logo.letras} fill={color} fillRule="evenodd" />
      </Svg>
      {conPais ? <Text style={[styles.pais, { color: tono === 'claro' ? colors.acento : colors.lox, fontSize: Math.max(10, alto * 0.36), marginBottom: h * 0.1 }]}>{t.marca.pais.toUpperCase()}</Text> : null}
    </View>
  );
}

/** Solo el símbolo, para sitios pequeños. */
export function Simbolo({ alto = 28, color = colors.white }: { alto?: number; color?: string }) {
  return (
    <Svg width={(alto * logo.anchoSimbolo) / logo.alto} height={alto} viewBox={`0 0 ${logo.anchoSimbolo} ${logo.alto}`}>
      <Path d={logo.simbolo} fill={color} fillRule="evenodd" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'flex-end', gap: 7 },
  pais: { ...tipo.bodyBold, letterSpacing: 2 },
});
