import { useRef } from 'react';
import { Animated, StyleSheet, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '@bbyo/theme';

type Props = {
  url: string;
  descripcion?: string;
  style?: StyleProp<ViewStyle>;
  /** Color del hueco mientras carga. */
  fondo?: string;
  resizeMode?: 'cover' | 'contain';
};

/** Una foto de la API que aparece fundiéndose cuando termina de cargar, sobre un hueco de color. */
export function Imagen({ url, descripcion, style, fondo = colors.suave, resizeMode = 'cover' }: Props) {
  const aparece = useRef(new Animated.Value(0)).current;
  return (
    <View style={[styles.caja, { backgroundColor: fondo }, style]} accessible={!!descripcion} accessibilityRole={descripcion ? 'image' : undefined} accessibilityLabel={descripcion}>
      <Animated.Image
        source={{ uri: url }}
        onLoad={() => Animated.timing(aparece, { toValue: 1, duration: 320, useNativeDriver: true }).start()}
        style={[StyleSheet.absoluteFill as ImageStyle, styles.foto, { opacity: aparece }]}
        resizeMode={resizeMode}
        accessibilityIgnoresInvertColors
      />
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { overflow: 'hidden' },
  foto: { width: '100%', height: '100%' },
});
