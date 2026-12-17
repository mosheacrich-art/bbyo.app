import { useState, type Ref } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import { colors, fontSize, radius, spacing, tipo } from '@bbyo/theme';
import { t } from '@bbyo/i18n';

type Props = Omit<TextInputProps, 'style'> & {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  /** Campo de contraseña con botón Mostrar/Ocultar. */
  secreto?: boolean;
  ref?: Ref<TextInputInstance>;
};

export function Campo({ etiqueta, error, ayuda, secreto = false, onFocus, onBlur, ref, ...input }: Props) {
  const [foco, setFoco] = useState(false);
  const [visible, setVisible] = useState(false);

  const borde = error ? colors.danger : foco ? colors.marca : colors.border;

  return (
    <View style={styles.contenedor}>
      <Text style={styles.etiqueta}>{etiqueta}</Text>
      <View style={[styles.caja, { borderColor: borde, borderWidth: foco || error ? 2 : 1.5 }]}>
        <TextInput
          ref={ref}
          {...input}
          accessibilityLabel={etiqueta}
          accessibilityHint={error ?? ayuda}
          secureTextEntry={secreto && !visible}
          placeholderTextColor={colors.inkMuted}
          onFocus={(e) => {
            setFoco(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFoco(false);
            onBlur?.(e);
          }}
          style={styles.input}
        />
        {secreto ? (
          <Pressable
            onPress={() => setVisible((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={visible ? t.login.ocultar : t.login.mostrar}
            hitSlop={8}
            style={styles.mostrar}
          >
            <Text style={styles.mostrarTexto}>{visible ? t.login.ocultar : t.login.mostrar}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : ayuda ? (
        <Text style={styles.ayuda}>{ayuda}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    gap: spacing.xs + 2,
  },
  etiqueta: {
    ...tipo.bodySemiBold,
    fontSize: fontSize.body,
    color: colors.ink,
  },
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.white,
    minHeight: 54,
  },
  input: {
    flex: 1,
    minWidth: 0,
    ...tipo.body,
    fontSize: fontSize.lead,
    color: colors.ink,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
  },
  mostrar: {
    paddingHorizontal: spacing.md,
    minHeight: 44,
    justifyContent: 'center',
  },
  mostrarTexto: {
    ...tipo.bodySemiBold,
    fontSize: fontSize.caption + 1,
    color: colors.marca,
  },
  error: {
    ...tipo.bodySemiBold,
    fontSize: fontSize.caption + 1,
    color: colors.danger,
  },
  ayuda: {
    ...tipo.body,
    fontSize: fontSize.caption + 1,
    color: colors.inkMuted,
  },
});
