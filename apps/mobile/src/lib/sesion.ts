import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Guarda la sesión en el almacén seguro del sistema (Keychain en iOS, Keystore en Android).
 * Nunca se guarda la contraseña: solo el token de sesión que da la API, que se puede revocar.
 * En el navegador se guarda solo mientras dure la pestaña (sessionStorage).
 */
const CLAVE = 'bbyo.sesion.token';
const opciones = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const web = Platform.OS === 'web';
const pestana = () => (typeof window !== 'undefined' ? window.sessionStorage : null);

export async function guardarSesion(token: string) {
  if (web) pestana()?.setItem(CLAVE, token);
  else await SecureStore.setItemAsync(CLAVE, token, opciones);
}

export async function leerSesion(): Promise<string | null> {
  try {
    return web ? (pestana()?.getItem(CLAVE) ?? null) : await SecureStore.getItemAsync(CLAVE);
  } catch {
    return null;
  }
}

export async function borrarSesion() {
  try {
    if (web) pestana()?.removeItem(CLAVE);
    else await SecureStore.deleteItemAsync(CLAVE);
  } catch {
    // Si el almacén falla, la sesión ya está cerrada en la app.
  }
}
