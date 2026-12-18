import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';
import { Redirect, router } from 'expo-router';
import { t } from '@bbyo/i18n';
import { cambiarPasswordSchema, erroresPorCampo, PASSWORD_MIN } from '@bbyo/shared';
import { PantallaFormulario } from '@/components/PantallaFormulario';
import { Campo } from '@/components/Campo';
import { Boton } from '@/components/Boton';
import { Aviso } from '@/components/Aviso';
import { api } from '@/lib/api';
import { destinoDe, useCuenta } from '@/lib/cuenta';

/**
 * Primer acceso: se entra con la contraseña provisional que ha dado el chapter y elige la suya.
 * Hasta que no la cambia, la API no da ningún dato (CAMBIAR_PASSWORD). Es la misma regla que en el panel.
 */
export default function CambiarPassword() {
  const cuenta = useCuenta();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetir, setRepetir] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const nuevaRef = useRef<TextInputInstance>(null);
  const repetirRef = useRef<TextInputInstance>(null);

  if (cuenta.estado.fase !== 'cambiar') return <Redirect href={cuenta.estado.fase === 'dentro' ? '/inicio' : cuenta.estado.fase === 'pendiente' ? '/pendiente' : '/login'} />;
  const { token } = cuenta.estado;

  const limpiar = (campo: string) => {
    if (errores[campo]) setErrores((e) => ({ ...e, [campo]: '' }));
  };

  async function guardar() {
    setErrorGeneral(null);
    const datos = cambiarPasswordSchema.safeParse({ actual, nueva, repetir });
    if (!datos.success) {
      setErrores(erroresPorCampo(datos.error));
      return;
    }
    setErrores({});
    setCargando(true);
    const res = await api.cambiarPassword(token, datos.data);
    if (!res.ok) {
      setCargando(false);
      if (res.error === 'password_actual') setErrores({ actual: t.cambiarPassword.errorActual });
      else if (res.error === 'sesion') {
        await cuenta.salir();
        router.replace('/login');
      } else setErrorGeneral(t.cambiarPassword.errorGenerico);
      return;
    }
    const r = await cuenta.entrar(token);
    setCargando(false);
    if (r === 'dentro' || r === 'pendiente') router.replace(destinoDe(r));
    else setErrorGeneral(t.cambiarPassword.errorGenerico);
  }

  const volverAlInicio = async () => {
    await cuenta.salir();
    router.replace('/login');
  };

  return (
    <PantallaFormulario titulo={t.cambiarPassword.titulo} texto={t.cambiarPassword.texto} sinVolver>
      {errorGeneral ? <Aviso texto={errorGeneral} /> : null}

      <Campo
        etiqueta={t.cambiarPassword.actual}
        value={actual}
        onChangeText={(v) => {
          setActual(v);
          limpiar('actual');
        }}
        error={errores.actual || undefined}
        secreto
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="next"
        onSubmitEditing={() => nuevaRef.current?.focus()}
      />

      <Campo
        ref={nuevaRef}
        etiqueta={t.cambiarPassword.nueva}
        value={nueva}
        onChangeText={(v) => {
          setNueva(v);
          limpiar('nueva');
        }}
        error={errores.nueva || undefined}
        ayuda={t.cambiarPassword.requisitos(PASSWORD_MIN)}
        secreto
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        passwordRules={`minlength: ${PASSWORD_MIN};`}
        returnKeyType="next"
        onSubmitEditing={() => repetirRef.current?.focus()}
      />

      <Campo
        ref={repetirRef}
        etiqueta={t.cambiarPassword.repetir}
        value={repetir}
        onChangeText={(v) => {
          setRepetir(v);
          limpiar('repetir');
        }}
        error={errores.repetir || undefined}
        secreto
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={guardar}
      />

      <Boton titulo={t.cambiarPassword.guardar} tituloCargando={t.cambiarPassword.guardando} cargando={cargando} onPress={guardar} />
      <Boton variante="texto" titulo={t.cambiarPassword.salir} onPress={volverAlInicio} />
    </PantallaFormulario>
  );
}
