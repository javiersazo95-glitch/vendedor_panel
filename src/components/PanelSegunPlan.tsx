import React, { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { EVENTO_PLAN_SIN_PANEL } from '../utils/apiFetch';
import { comisionDe, getComisionesPlanes, getPermisosPlan, permiteElPlan, planesConPermiso, recordarPermisosPlan, type PermisosPlan } from '../utils/permisosPlan';
import { urlMarket } from '../utils/planTienda';
import logo from '../assets/logo.png';

const PANEL = 'panel.acceso';

interface Props { onLogout: () => void; children: React.ReactNode }

/**
 * El panel viene en los planes con `panel.acceso`. Si el de la tienda no lo trae, explica cuáles sí en vez de un panel que
 * no carga. Se revisa al entrar y cuando el servidor lo avisa con la sesión abierta. Si no se puede saber, el panel abre.
 */
export const PanelSegunPlan: React.FC<Props> = ({ onLogout, children }) => {
  const [permisos, setPermisos] = useState<PermisosPlan | null>(null);
  const [comisiones, setComisiones] = useState<Record<string, string>>({});
  const [listo, setListo] = useState(false);
  const [revisando, setRevisando] = useState(false);
  const vigente = useRef(false);

  useEffect(() => {
    vigente.current = true;
    const revisar = async () => {
      const leidos = await getPermisosPlan().catch(() => null);
      // Una respuesta tardía no deja los permisos de la tienda anterior a la que entró después.
      if (!vigente.current) return;
      recordarPermisosPlan(leidos);
      setPermisos(leidos);
      setListo(true);
      if (permiteElPlan(PANEL, leidos)) return;
      const leidas = await getComisionesPlanes();
      if (vigente.current) setComisiones(leidas);
    };
    void revisar();
    window.addEventListener(EVENTO_PLAN_SIN_PANEL, revisar);
    return () => {
      vigente.current = false;
      window.removeEventListener(EVENTO_PLAN_SIN_PANEL, revisar);
      recordarPermisosPlan(null);
    };
  }, []);

  const volverARevisar = async () => {
    setRevisando(true);
    const leidos = await getPermisosPlan().catch(() => null);
    if (!vigente.current) return;
    // Sin respuesta se queda donde está: abrir el panel ahora solo mostraría errores.
    if (leidos) {
      recordarPermisosPlan(leidos);
      setPermisos(leidos);
    }
    setRevisando(false);
  };

  if (!listo) return <div className="panel-plan" role="status">Abriendo tu panel…</div>;
  if (!permisos || permiteElPlan(PANEL, permisos)) return <>{children}</>;

  const web = urlMarket();
  return (
    <main className="panel-plan">
      <section className="panel-plan-tarjeta" aria-labelledby="panel-plan-titulo">
        <img className="panel-plan-logo" src={logo} alt="RepuesTop" />
        <div className="panel-plan-saludo">
          <img src="/repuestin-saluda.webp" alt="" width={96} height={96} />
          <div>
            <h1 id="panel-plan-titulo">Tu plan no incluye el panel</h1>
            <p>Con el panel cargas tu inventario por Excel y lo ordenas desde el computador.</p>
          </div>
        </div>
        <p className="panel-plan-actual"><Lock size={16} aria-hidden="true" /> Tienes el plan {permisos.planNombre ?? 'Gratis'}. Tu tienda sigue vendiendo desde la app y la web.</p>
        <h2>Lo tienes con estos planes</h2>
        <ul className="panel-plan-lista">
          {planesConPermiso(PANEL, permisos).map((plan) => {
            const comision = comisionDe(plan.codigo, comisiones, permisos);
            return (
              <li key={plan.codigo}>
                <strong>{plan.nombre}</strong>
                {comision && <span className="panel-plan-comision"><b>{comision}</b> de comisión + IVA por venta</span>}
                <span className="panel-plan-precio"><b>${plan.mensualidad.toLocaleString('es-CL')}</b> al mes, IVA incluido</span>
              </li>
            );
          })}
        </ul>
        {web
          ? <a className="btn btn-primary panel-plan-elegir" href={`${web}/activar-tienda`} target="_blank" rel="noopener noreferrer">Elegir un plan</a>
          : <p>Entra a tu perfil en RepuesTop y abre «Mi plan».</p>}
        <div className="panel-plan-acciones">
          <button type="button" className="btn btn-secondary" onClick={() => void volverARevisar()} disabled={revisando}>
            {revisando ? 'Revisando…' : 'Ya tengo un plan'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onLogout}>Cerrar sesión</button>
        </div>
      </section>
    </main>
  );
};
