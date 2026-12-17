import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { cambiarPasswordSchema, configuracionInicialSchema, erroresPorCampo, loginSchema, PASSWORD_MIN } from '@bbyo/shared';
import { api, configuracionDisponible, configurar, sesion } from './api';
import { Aviso, Boton, Campo, ErrorAccion } from './ui';
import { useAccion } from './util';

/** Marco de las pantallas de fuera del panel: la marca a la izquierda (arriba en móvil) y el formulario en una tarjeta. */
function Marco({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col bg-marca-oscura md:flex-row">
      <div className="flex flex-col justify-between gap-6 bg-marca px-7 pt-[max(2rem,env(safe-area-inset-top))] pb-8 text-white md:w-[42%] md:p-12">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-white text-[22px] font-extrabold text-marca">B</span>
          <span className="leading-tight">
            <span className="block text-[20px] font-extrabold tracking-[-0.02em]">BBYO España</span>
            <span className="block text-[13px] font-semibold text-suave">Panel de los chapters</span>
          </span>
        </div>
        <p className="max-w-sm text-[30px] leading-[1.1] font-extrabold tracking-[-0.03em] md:text-[40px]">
          Lo que subes aquí, <span className="text-acento">lo ve tu chapter en la app.</span>
        </p>
        <p className="hidden text-[13px] text-suave md:block">Propuesta no oficial · Acceso solo para staff y boards</p>
      </div>
      <main className="flex flex-1 items-start justify-center rounded-t-[32px] bg-canvas px-5 py-8 md:items-center md:rounded-none md:px-10">
        <div className="llega w-full max-w-md rounded-[32px] bg-white p-6 shadow-tarjeta md:p-8">
          <h1 className="text-[30px] leading-tight font-extrabold tracking-[-0.03em] text-ink-title">{titulo}</h1>
          <p className="mt-1.5 mb-6 text-[15px] leading-relaxed text-ink-muted">{texto}</p>
          {children}
        </div>
      </main>
    </div>
  );
}

const ERRORES_ENTRADA = {
  credenciales: 'El correo o la contraseña no son correctos.',
  demasiados: 'Demasiados intentos seguidos. Espera un minuto y vuelve a probar.',
  red: 'No hay conexión con el servidor. Inténtalo de nuevo en un momento.',
} as const;

export function Entrar({ alEntrar, aviso }: { alEntrar: () => void; aviso?: string | null }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [fallo, setFallo] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [inicial, setInicial] = useState(false);
  const [configurando, setConfigurando] = useState(false);

  useEffect(() => {
    void configuracionDisponible().then(setInicial);
  }, []);

  if (configurando) return <ConfiguracionInicial alTerminar={() => setConfigurando(false)} alCrear={alEntrar} />;

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const r = loginSchema.safeParse({ email, password });
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    setFallo(null);
    setOcupado(true);
    const resultado = await sesion.entrar(r.data.email, r.data.password);
    setOcupado(false);
    if (resultado === 'ok') alEntrar();
    else setFallo(ERRORES_ENTRADA[resultado]);
  };

  return (
    <Marco titulo="Entrar" texto="Con el correo y la contraseña que te dio tu board o el staff.">
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        {aviso ? <Aviso tono="aviso">{aviso}</Aviso> : null}
        {fallo ? <Aviso>{fallo}</Aviso> : null}
        <Campo etiqueta="Correo electrónico" type="email" autoComplete="username" inputMode="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} error={errores.email} />
        <Campo etiqueta="Contraseña" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errores.password} />
        <Boton type="submit" cargando={ocupado} className="mt-2 min-h-[52px] text-[16px]">
          Entrar
        </Boton>
        <p className="text-[13px] leading-relaxed text-ink-muted">¿Has olvidado la contraseña? Pídele a tu board o al staff que te ponga una provisional.</p>
        {inicial ? (
          <Boton variante="fantasma" onClick={() => setConfigurando(true)}>
            Primera vez: crear la cuenta del staff
          </Boton>
        ) : null}
      </form>
    </Marco>
  );
}

function ConfiguracionInicial({ alTerminar, alCrear }: { alTerminar: () => void; alCrear: () => void }) {
  const [v, setV] = useState({ codigo: '', nombre: '', email: '', password: '' });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [fallo, setFallo] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const campo = (k: keyof typeof v) => ({ value: v[k], onChange: (e: { target: { value: string } }) => setV((a) => ({ ...a, [k]: e.target.value })), error: errores[k] });

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const r = configuracionInicialSchema.safeParse(v);
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    setFallo(null);
    setOcupado(true);
    const estado = await configurar(r.data);
    if (estado === 200) {
      const entrada = await sesion.entrar(r.data.email, r.data.password);
      setOcupado(false);
      return entrada === 'ok' ? alCrear() : alTerminar();
    }
    setOcupado(false);
    setFallo(
      estado === 403
        ? 'El código no es correcto.'
        : estado === 404
          ? 'La configuración inicial ya no está disponible: ya existe una cuenta de staff.'
          : estado === 429
            ? 'Demasiados intentos. Espera unos minutos.'
            : 'No se ha podido crear la cuenta. Inténtalo de nuevo.',
    );
  };

  return (
    <Marco titulo="Primera cuenta" texto="Crea la cuenta del staff con el código de un solo uso. En cuanto exista, esta pantalla desaparece.">
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        {fallo ? <Aviso>{fallo}</Aviso> : null}
        <Campo etiqueta="Código de configuración" autoComplete="off" {...campo('codigo')} />
        <Campo etiqueta="Tu nombre" autoComplete="name" {...campo('nombre')} />
        <Campo etiqueta="Correo electrónico" type="email" autoComplete="username" autoCapitalize="none" {...campo('email')} />
        <Campo etiqueta="Contraseña" type="password" autoComplete="new-password" ayuda={`Mínimo ${PASSWORD_MIN} caracteres.`} {...campo('password')} />
        <Boton type="submit" cargando={ocupado} className="mt-2 min-h-[52px] text-[16px]">
          Crear la cuenta y entrar
        </Boton>
        <Boton variante="fantasma" onClick={alTerminar}>
          Volver
        </Boton>
      </form>
    </Marco>
  );
}

/** Primer acceso con la contraseña provisional: hasta cambiarla, la API no deja hacer nada más. */
export function CambiarPassword({ alCambiar, alSalir }: { alCambiar: () => void; alSalir: () => void }) {
  const [v, setV] = useState({ actual: '', nueva: '', repetir: '' });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const { ocupado, error, hacer } = useAccion();
  const campo = (k: keyof typeof v) => ({ value: v[k], onChange: (e: { target: { value: string } }) => setV((a) => ({ ...a, [k]: e.target.value })), error: errores[k] });

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const r = cambiarPasswordSchema.safeParse(v);
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    const hecho = await hacer(() => api.mutacion('cuenta.cambiarPassword', r.data));
    if (hecho) alCambiar();
  };

  return (
    <Marco titulo="Elige tu contraseña" texto="Has entrado con una contraseña provisional. Para proteger tu cuenta, elige ahora una que solo sepas tú.">
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
        <ErrorAccion error={error} />
        <Campo etiqueta="Contraseña provisional" type="password" autoComplete="current-password" {...campo('actual')} />
        <Campo etiqueta="Nueva contraseña" type="password" autoComplete="new-password" ayuda={`Mínimo ${PASSWORD_MIN} caracteres. Mejor una frase que solo tú recuerdes.`} {...campo('nueva')} />
        <Campo etiqueta="Repite la nueva contraseña" type="password" autoComplete="new-password" {...campo('repetir')} />
        <Boton type="submit" cargando={ocupado} className="mt-2 min-h-[52px] text-[16px]">
          Guardar y entrar
        </Boton>
        <Boton variante="fantasma" onClick={alSalir}>
          Salir
        </Boton>
      </form>
    </Marco>
  );
}

export function SinPermiso({ alSalir }: { alSalir: () => void }) {
  return (
    <Marco titulo="Este panel es para los boards" texto="Tu cuenta no es de staff ni de board, así que aquí no hay nada para ti. Todo lo tuyo está en la app de BBYO España.">
      <div className="flex flex-col gap-3">
        <a href="/app/" className="inline-flex min-h-[52px] items-center justify-center rounded-full bg-marca px-5 text-[16px] font-bold text-white transition-colors duration-150 hover:bg-marca-oscura">
          Abrir la app
        </a>
        <Boton variante="fantasma" onClick={alSalir}>
          Entrar con otra cuenta
        </Boton>
      </div>
    </Marco>
  );
}
