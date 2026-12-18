import { useMemo, useState } from 'react';
import { BadgeCheck, Check, Copy, KeyRound, Lock, LockOpen, Pencil, Plus, Search, UserPlus, Users, X } from 'lucide-react';
import { erroresPorCampo, generarPasswordProvisional, personaEditarSchema, personaNuevaSchema, type PersonaPanel, type TipoMiembro } from '@bbyo/shared';
import { api, type Jefe } from '../api';
import { ESPANA, FiltroChapter, InsigniaAmbito, SelectorAmbito, pasaFiltro } from '../comun';
import { TIPOS } from '../textos';
import { Avatar, Aviso, Boton, BotonIcono, CabeceraPagina, Campo, Confirmar, ErrorAccion, Estado, Insignia, Interruptor, Selector, TituloSeccion, Vacio, Ventana } from '../ui';
import { fechaCorta, useAccion, useConsulta } from '../util';

type Tipo = TipoMiembro | 'staff';

/** Los tipos de persona que cada jefe puede dar de alta. */
function tiposCreables(jefe: Jefe): Tipo[] {
  const base: Tipo[] = ['miembro', 'padre', 'alumni'];
  if (jefe.ambito.staff) return [...base, 'board', 'regional', 'staff'];
  if (jefe.ambito.nacional) return [...base, 'board'];
  return base;
}
/** A quién se le puede marcar si es miembro o no: los boards y el staff lo son siempre. */
const conMembresia = (tipo: Tipo) => tipo === 'miembro' || tipo === 'padre' || tipo === 'alumni';
const edadDe = (nacimiento: string | null) => {
  if (!nacimiento) return null;
  const [a, m, d] = nacimiento.split('-').map(Number) as [number, number, number];
  const hoy = new Date();
  return hoy.getFullYear() - a - (hoy.getMonth() + 1 < m || (hoy.getMonth() + 1 === m && hoy.getDate() < d) ? 1 : 0);
};
/** Staff y board de España no son de ningún chapter. */
const sinChapter = (tipo: Tipo) => tipo === 'staff' || tipo === 'regional';

type Credencial = { nombre: string; email: string; password: string; nueva: boolean };

export function Personas({ jefe }: { jefe: Jefe }) {
  const consulta = useConsulta<PersonaPanel[]>('panel.personas.lista');
  const [filtro, setFiltro] = useState('todos');
  const [busqueda, setBusqueda] = useState('');
  const [alta, setAlta] = useState(false);
  const [editando, setEditando] = useState<PersonaPanel | null>(null);
  const [credencial, setCredencial] = useState<Credencial | null>(null);
  const [provisional, setProvisional] = useState<PersonaPanel | null>(null);
  const [bloqueando, setBloqueando] = useState<PersonaPanel | null>(null);
  const [rechazando, setRechazando] = useState<PersonaPanel | null>(null);
  const [resolviendo, setResolviendo] = useState<string | null>(null);
  const accion = useAccion();
  const creables = tiposCreables(jefe);

  const personas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return (consulta.datos ?? []).filter((p) => p.estado === 'aprobado' && pasaFiltro(filtro, p.chapterId) && (!q || p.nombre.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)));
  }, [consulta.datos, filtro, busqueda]);

  /** ¿Puede este jefe tocar a esta persona? Mismo criterio que la API: su ámbito y solo tipos que podría crear. */
  const puede = (p: PersonaPanel) => p.usuarioId !== jefe.id && creables.includes(p.tipo) && (jefe.ambito.nacional || p.chapterId === jefe.ambito.chapterId);

  /** Cuentas pedidas desde la app que esperan respuesta, de la más antigua a la más reciente. */
  const solicitudes = useMemo(() => (consulta.datos ?? []).filter((p) => p.estado === 'pendiente').sort((a, b) => (a.alta ?? '').localeCompare(b.alta ?? '')), [consulta.datos]);

  const resolver = async (p: PersonaPanel, decision: 'miembro' | 'usuario' | 'rechazar') => {
    setResolviendo(`${p.usuarioId}:${decision}`);
    const ok = await accion.hacer(() => api.mutacion('panel.personas.resolver', { usuarioId: p.usuarioId, decision }));
    setResolviendo(null);
    if (ok) {
      setRechazando(null);
      void consulta.recargar();
    }
  };

  const verificar = async (p: PersonaPanel, verificado: boolean) => {
    setResolviendo(`${p.usuarioId}:verificar`);
    const ok = await accion.hacer(() => api.mutacion('panel.personas.verificar', { usuarioId: p.usuarioId, verificado }));
    setResolviendo(null);
    if (ok) void consulta.recargar();
  };

  const ponerProvisional = async (p: PersonaPanel) => {
    const password = generarPasswordProvisional();
    if (await accion.hacer(() => api.mutacion('panel.personas.passwordProvisional', { usuarioId: p.usuarioId, password }))) {
      setProvisional(null);
      setCredencial({ nombre: p.nombre, email: p.email, password, nueva: false });
      void consulta.recargar();
    }
  };

  return (
    <>
      <CabeceraPagina
        titulo="Personas"
        texto="Quien pide una cuenta en la app no ve nada hasta que la aceptas aquí. Al aceptarla decides si es miembro. También puedes dar de alta tú a alguien."
        derecha={
          <Boton onClick={() => setAlta(true)}>
            <Plus size={18} aria-hidden /> Dar de alta
          </Boton>
        }
      />
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search size={17} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <label htmlFor="buscar-persona" className="sr-only">
            Buscar por nombre o correo
          </label>
          <input id="buscar-persona" type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por nombre o correo" className="h-11 w-full rounded-full bg-white pr-4 pl-11 text-[14px] text-ink shadow-tarjeta outline-none placeholder:text-ink-muted/70 focus-visible:ring-2 focus-visible:ring-marca" />
        </div>
        <FiltroChapter jefe={jefe} valor={filtro} onCambio={setFiltro} />
      </div>
      {solicitudes.length > 0 ? (
        <section className="mb-8">
          <TituloSeccion>
            <span className="flex items-center gap-2">
              Cuentas por aceptar <Insignia tono="lox">{solicitudes.length}</Insignia>
            </span>
          </TituloSeccion>
          {rechazando ? null : <ErrorAccion error={accion.error} />}
          <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {solicitudes.map((p) => {
              const edad = edadDe(p.nacimiento);
              const ocupado = (d: string) => resolviendo === `${p.usuarioId}:${d}`;
              return (
                <li key={p.usuarioId} className="flex flex-col gap-4 rounded-[28px] bg-white p-5 shadow-tarjeta">
                  <div className="flex items-center gap-3">
                    <Avatar nombre={p.nombre} tamano={48} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[17px] font-extrabold tracking-[-0.02em] text-ink-title">{p.nombre}</p>
                      <p className="truncate text-[13px] text-ink-muted">{p.email}</p>
                    </div>
                    <UserPlus size={20} className="shrink-0 text-lox" aria-hidden />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {p.chapterId ? <InsigniaAmbito jefe={jefe} chapterId={p.chapterId} /> : null}
                    {edad !== null ? <Insignia>{edad} años</Insignia> : null}
                    {p.alta ? <Insignia>Pedida el {fechaCorta(p.alta)}</Insignia> : null}
                    {p.esPrueba ? <Insignia tono="acento">Prueba</Insignia> : null}
                  </div>
                  <div className="rounded-2xl bg-canvas p-4">
                    <p className="text-[12px] font-bold tracking-wide text-ink-muted uppercase">¿Quién le conoce en BBYO?</p>
                    <p className="mt-1 text-[15px] leading-relaxed text-ink">{p.referencia || 'No lo ha dicho.'}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Boton tamano="pequeno" cargando={ocupado('miembro')} disabled={!!resolviendo} onClick={() => void resolver(p, 'miembro')}>
                      <BadgeCheck size={16} aria-hidden /> Aceptar como miembro
                    </Boton>
                    <Boton tamano="pequeno" variante="secundario" cargando={ocupado('usuario')} disabled={!!resolviendo} onClick={() => void resolver(p, 'usuario')}>
                      <Check size={16} aria-hidden /> Aceptar, no es miembro
                    </Boton>
                    <Boton tamano="pequeno" variante="fantasma" className="!text-danger" disabled={!!resolviendo} onClick={() => setRechazando(p)}>
                      <X size={16} aria-hidden /> Rechazar
                    </Boton>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-[13px] leading-relaxed text-ink-muted">
            <strong className="text-ink">Miembro</strong>: se apunta a todo y ve fotos, avisos y toolbox. <strong className="text-ink">No miembro</strong>: ve los eventos, pero solo se apunta a los abiertos; los de miembros le salen con candado. Podrás cambiarlo después.
          </p>
        </section>
      ) : null}
      {solicitudes.length > 0 ? <TituloSeccion>Con acceso</TituloSeccion> : null}
      <Estado consulta={consulta}>
        {(todas) =>
          personas.length === 0 ? (
            <Vacio icono={<Users size={26} aria-hidden />} titulo={todas.length === 0 ? 'Todavía no hay nadie' : 'Nadie coincide con la búsqueda'} texto={todas.length === 0 ? 'Da de alta a la primera persona de tu chapter.' : undefined} />
          ) : (
            <ul className="rounded-[28px] bg-white p-2 shadow-tarjeta">
              {personas.map((p, i) => (
                <li key={p.usuarioId} className={`flex flex-wrap items-center gap-3 p-3 ${i > 0 ? 'border-t border-hairline' : ''} ${p.bloqueado ? 'opacity-60' : ''}`}>
                  <Avatar nombre={p.nombre} tamano={44} />
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="truncate text-[16px] font-bold text-ink">
                      {p.nombre}
                      {p.usuarioId === jefe.id ? <span className="font-semibold text-ink-muted"> (tú)</span> : null}
                    </p>
                    <p className="truncate text-[13px] text-ink-muted">{p.email}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {conMembresia(p.tipo) && !p.verificado ? <Insignia tono="aviso">No es miembro</Insignia> : <Insignia tono={conMembresia(p.tipo) ? 'neutro' : 'marca'}>{p.cargo || TIPOS[p.tipo]}</Insignia>}
                    {p.chapterId ? <InsigniaAmbito jefe={jefe} chapterId={p.chapterId} /> : null}
                    {p.bloqueado ? <Insignia tono="peligro">Bloqueada</Insignia> : p.acceso === 'provisional' ? <Insignia tono="aviso">Aún no ha entrado</Insignia> : null}
                    {p.esPrueba ? <Insignia tono="acento">Prueba</Insignia> : null}
                  </div>
                  {puede(p) ? (
                    <div className="ml-auto flex shrink-0 items-center">
                      {conMembresia(p.tipo) && !p.verificado ? (
                        <Boton tamano="pequeno" variante="secundario" className="mr-1" cargando={resolviendo === `${p.usuarioId}:verificar`} disabled={!!resolviendo} onClick={() => void verificar(p, true)}>
                          <BadgeCheck size={16} aria-hidden /> Hacer miembro
                        </Boton>
                      ) : null}
                      {p.tipo !== 'staff' ? (
                        <BotonIcono etiqueta={`Editar a ${p.nombre}`} onClick={() => setEditando(p)}>
                          <Pencil size={17} aria-hidden />
                        </BotonIcono>
                      ) : null}
                      <BotonIcono etiqueta={`Nueva contraseña provisional para ${p.nombre}`} onClick={() => setProvisional(p)}>
                        <KeyRound size={17} aria-hidden />
                      </BotonIcono>
                      <BotonIcono etiqueta={p.bloqueado ? `Desbloquear a ${p.nombre}` : `Bloquear a ${p.nombre}`} onClick={() => setBloqueando(p)} className={p.bloqueado ? '' : 'hover:text-danger'}>
                        {p.bloqueado ? <LockOpen size={17} aria-hidden /> : <Lock size={17} aria-hidden />}
                      </BotonIcono>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )
        }
      </Estado>

      {alta ? (
        <FormularioAlta
          jefe={jefe}
          tipos={creables}
          onCerrar={() => setAlta(false)}
          onCreada={(c) => {
            setAlta(false);
            setCredencial(c);
            void consulta.recargar();
          }}
        />
      ) : null}
      {editando ? (
        <FormularioEditar
          jefe={jefe}
          persona={editando}
          tipos={creables.filter((t): t is TipoMiembro => t !== 'staff')}
          onCerrar={() => setEditando(null)}
          onGuardada={() => {
            setEditando(null);
            void consulta.recargar();
          }}
        />
      ) : null}
      {rechazando ? (
        <Confirmar
          titulo="¿Rechazar la cuenta?"
          texto={`Se borra la cuenta de ${rechazando.nombre} y lo que escribió al pedirla. No se le avisa: simplemente deja de poder entrar.`}
          accion="Rechazar y borrar"
          ocupado={accion.ocupado}
          error={accion.error}
          onCancelar={() => {
            accion.limpiar();
            setRechazando(null);
          }}
          onConfirmar={() => void resolver(rechazando, 'rechazar')}
        />
      ) : null}
      {credencial ? <VentanaCredencial credencial={credencial} onCerrar={() => setCredencial(null)} /> : null}
      {provisional ? (
        <Ventana
          titulo="Nueva contraseña provisional"
          onCerrar={() => {
            accion.limpiar();
            setProvisional(null);
          }}
          pie={
            <>
              <Boton variante="fantasma" onClick={() => setProvisional(null)}>
                Cancelar
              </Boton>
              <Boton cargando={accion.ocupado} onClick={() => void ponerProvisional(provisional)}>
                Generar contraseña
              </Boton>
            </>
          }
        >
          <p className="text-[16px] leading-relaxed text-ink-muted">
            La contraseña actual de <strong className="text-ink">{provisional.nombre}</strong> dejará de valer y se cerrarán sus sesiones. Te enseñaremos la nueva una sola vez para que se la des; tendrá que cambiarla al entrar.
          </p>
          <ErrorAccion error={accion.error} />
        </Ventana>
      ) : null}
      {bloqueando ? (
        bloqueando.bloqueado ? (
          <Ventana
            titulo="¿Desbloquear la cuenta?"
            onCerrar={() => setBloqueando(null)}
            pie={
              <>
                <Boton variante="fantasma" onClick={() => setBloqueando(null)}>
                  Cancelar
                </Boton>
                <Boton
                  cargando={accion.ocupado}
                  onClick={async () => {
                    if (await accion.hacer(() => api.mutacion('panel.personas.bloquear', { usuarioId: bloqueando.usuarioId, bloqueado: false }))) {
                      setBloqueando(null);
                      void consulta.recargar();
                    }
                  }}
                >
                  Desbloquear
                </Boton>
              </>
            }
          >
            <p className="text-[16px] leading-relaxed text-ink-muted">
              <strong className="text-ink">{bloqueando.nombre}</strong> podrá volver a entrar con su contraseña.
            </p>
            <ErrorAccion error={accion.error} />
          </Ventana>
        ) : (
          <Confirmar
            titulo="¿Bloquear la cuenta?"
            texto={`${bloqueando.nombre} no podrá entrar en la app y se cerrarán sus sesiones. No se borra nada y puedes desbloquearla cuando quieras.`}
            accion="Bloquear"
            ocupado={accion.ocupado}
            error={accion.error}
            onCancelar={() => {
              accion.limpiar();
              setBloqueando(null);
            }}
            onConfirmar={async () => {
              if (await accion.hacer(() => api.mutacion('panel.personas.bloquear', { usuarioId: bloqueando.usuarioId, bloqueado: true }))) {
                setBloqueando(null);
                void consulta.recargar();
              }
            }}
          />
        )
      ) : null}
    </>
  );
}

const AYUDA_MIEMBRO = 'Se apunta a todos los eventos y ve fotos, avisos y toolbox. Sin marcar, ve los eventos pero solo se apunta a los abiertos.';

function CamposTipo({ jefe, tipos, tipo, setTipo, chapter, setChapter, cargo, setCargo, errores }: { jefe: Jefe; tipos: Tipo[]; tipo: Tipo; setTipo: (t: Tipo) => void; chapter: string; setChapter: (c: string) => void; cargo: string; setCargo: (c: string) => void; errores: Record<string, string> }) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Selector etiqueta="Qué es" value={tipo} onChange={(e) => setTipo(e.target.value as Tipo)} error={errores.tipo}>
          {tipos.map((t) => (
            <option key={t} value={t}>
              {TIPOS[t]}
            </option>
          ))}
        </Selector>
        {sinChapter(tipo) ? null : <SelectorAmbito jefe={jefe} etiqueta="Chapter" conEspana={false} valor={chapter} onCambio={setChapter} error={errores.chapterId} />}
      </div>
      {tipo === 'board' || tipo === 'regional' ? <Campo etiqueta="Cargo (opcional)" value={cargo} onChange={(e) => setCargo(e.target.value)} error={errores.cargo} maxLength={60} placeholder="N'siah, Mazkir, S'gan…" /> : null}
    </>
  );
}

function FormularioAlta({ jefe, tipos, onCerrar, onCreada }: { jefe: Jefe; tipos: Tipo[]; onCerrar: () => void; onCreada: (c: Credencial) => void }) {
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [tipo, setTipo] = useState<Tipo>('miembro');
  const [chapter, setChapter] = useState(jefe.ambito.chapterId ?? jefe.chapters[0]?.id ?? '');
  const [cargo, setCargo] = useState('');
  const [verificado, setVerificado] = useState(true);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const accion = useAccion();

  const crear = async () => {
    const password = generarPasswordProvisional();
    const r = personaNuevaSchema.safeParse({ nombre, email, password, tipo, chapterId: sinChapter(tipo) ? null : chapter || null, cargo: tipo === 'board' || tipo === 'regional' ? cargo : '', verificado: conMembresia(tipo) ? verificado : true });
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    if (await accion.hacer(() => api.mutacion<{ id: string }>('panel.personas.crear', r.data))) onCreada({ nombre: r.data.nombre, email: r.data.email, password, nueva: true });
  };

  return (
    <Ventana
      titulo="Dar de alta"
      subtitulo="Al crearla te enseñaremos su contraseña provisional."
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="fantasma" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton cargando={accion.ocupado} onClick={() => void crear()}>
            Crear cuenta
          </Boton>
        </>
      }
    >
      <ErrorAccion error={accion.error} />
      <Campo etiqueta="Nombre y apellidos" autoComplete="off" value={nombre} onChange={(e) => setNombre(e.target.value)} error={errores.nombre} maxLength={120} />
      <Campo etiqueta="Correo electrónico" type="email" inputMode="email" autoCapitalize="none" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} error={errores.email} />
      <CamposTipo jefe={jefe} tipos={tipos} tipo={tipo} setTipo={setTipo} chapter={chapter} setChapter={setChapter} cargo={cargo} setCargo={setCargo} errores={errores} />
      {conMembresia(tipo) ? <Interruptor activo={verificado} onCambio={setVerificado} etiqueta="Es miembro" ayuda={AYUDA_MIEMBRO} /> : null}
    </Ventana>
  );
}

function FormularioEditar({ jefe, persona, tipos, onCerrar, onGuardada }: { jefe: Jefe; persona: PersonaPanel; tipos: TipoMiembro[]; onCerrar: () => void; onGuardada: () => void }) {
  const [tipo, setTipo] = useState<Tipo>(persona.tipo);
  const [chapter, setChapter] = useState(persona.chapterId ?? jefe.ambito.chapterId ?? jefe.chapters[0]?.id ?? '');
  const [cargo, setCargo] = useState(persona.cargo ?? '');
  const [verificado, setVerificado] = useState(persona.verificado);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const accion = useAccion();

  const guardar = async () => {
    const r = personaEditarSchema.safeParse({ usuarioId: persona.usuarioId, tipo, chapterId: sinChapter(tipo) ? null : chapter || null, cargo: tipo === 'board' || tipo === 'regional' ? cargo : '', verificado: conMembresia(tipo) ? verificado : true });
    if (!r.success) return setErrores(erroresPorCampo(r.error));
    setErrores({});
    if (await accion.hacer(() => api.mutacion('panel.personas.editar', r.data))) onGuardada();
  };

  return (
    <Ventana
      titulo={persona.nombre}
      subtitulo={persona.email}
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="fantasma" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton cargando={accion.ocupado} onClick={() => void guardar()}>
            Guardar
          </Boton>
        </>
      }
    >
      <ErrorAccion error={accion.error} />
      <CamposTipo jefe={jefe} tipos={tipos} tipo={tipo} setTipo={setTipo} chapter={chapter === ESPANA ? '' : chapter} setChapter={setChapter} cargo={cargo} setCargo={setCargo} errores={errores} />
      {conMembresia(tipo) ? <Interruptor activo={verificado} onCambio={setVerificado} etiqueta="Es miembro" ayuda={AYUDA_MIEMBRO} /> : null}
      <p className="text-[13px] leading-relaxed text-ink-muted">El nombre y el correo no se cambian desde aquí.</p>
    </Ventana>
  );
}

/** La contraseña provisional se enseña UNA vez: la API solo guarda su huella. */
function VentanaCredencial({ credencial, onCerrar }: { credencial: Credencial; onCerrar: () => void }) {
  const [copiado, setCopiado] = useState(false);
  const texto = `BBYO España\nCorreo: ${credencial.email}\nContraseña provisional: ${credencial.password}\nAl entrar te pedirá que elijas la tuya.`;
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };
  return (
    <Ventana titulo={credencial.nueva ? 'Cuenta creada' : 'Contraseña cambiada'} subtitulo={credencial.nombre} onCerrar={onCerrar} pie={<Boton onClick={onCerrar}>Ya la he apuntado</Boton>}>
      <Aviso tono="aviso">Apúntala o cópiala ahora: no se puede volver a ver. Si se pierde, genera otra.</Aviso>
      <dl className="flex flex-col gap-3 rounded-3xl bg-canvas p-5">
        <div>
          <dt className="text-[13px] font-semibold text-ink-muted">Correo</dt>
          <dd className="text-[16px] font-bold break-all text-ink">{credencial.email}</dd>
        </div>
        <div>
          <dt className="text-[13px] font-semibold text-ink-muted">Contraseña provisional</dt>
          <dd className="font-mono text-[22px] font-bold tracking-wide break-all text-marca select-all">{credencial.password}</dd>
        </div>
      </dl>
      <Boton variante="secundario" onClick={() => void copiar()}>
        <Copy size={16} aria-hidden /> {copiado ? 'Copiado' : 'Copiar para enviársela'}
      </Boton>
      <p className="text-[13px] leading-relaxed text-ink-muted">Dásela en persona o por un canal privado. La primera vez que entre, la app le pedirá que elija la suya.</p>
    </Ventana>
  );
}
