import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { comisionDe, getComisionesPlanes, PERMISO_PANEL, planesConPermiso, type PermisosPlan } from '../utils/permisosPlan';
import { urlMarket } from '../utils/planTienda';
import logo from '../assets/logo.png';

interface Props {
  permisos: PermisosPlan;
  /** Al iniciar sesión: la cuenta es correcta, pero con este plan no se entra. */
  alIniciarSesion?: boolean;
  /** Los botones de abajo. */
  children: React.ReactNode;
}

/** Por qué la tienda no entra al panel y qué planes sí lo traen. */
export const PlanSinPanel: React.FC<Props> = ({ permisos, alIniciarSesion = false, children }) => {
  const [comisiones, setComisiones] = useState<Record<string, string>>({});
  useEffect(() => {
    let vigente = true;
    void getComisionesPlanes().then((leidas) => { if (vigente) setComisiones(leidas); });
    return () => { vigente = false; };
  }, []);

  const web = urlMarket();
  const plan = permisos.planNombre ?? 'Gratis';
  return (
    <main className="panel-plan">
      <section className="panel-plan-tarjeta" aria-labelledby="panel-plan-titulo" role={alIniciarSesion ? 'alert' : undefined}>
        <img className="panel-plan-logo" src={logo} alt="RepuesTop" />
        <div className="panel-plan-saludo">
          <img src="/repuestin-saluda.webp" alt="" width={96} height={96} />
          <div>
            <h1 id="panel-plan-titulo">Tu plan no incluye el panel</h1>
            <p>Con el panel cargas tu inventario por Excel y lo ordenas desde el computador.</p>
          </div>
        </div>
        <p className="panel-plan-actual">
          <Lock size={16} aria-hidden="true" /> {alIniciarSesion
            ? `Con el plan ${plan} no puedes iniciar sesión aquí. Tu tienda sigue vendiendo desde la app y la web.`
            : `Tienes el plan ${plan}. Tu tienda sigue vendiendo desde la app y la web.`}
        </p>
        <h2>Lo tienes con estos planes</h2>
        <ul className="panel-plan-lista">
          {planesConPermiso(PERMISO_PANEL, permisos).map((p) => {
            const comision = comisionDe(p.codigo, comisiones, permisos);
            return (
              <li key={p.codigo}>
                <strong>{p.nombre}</strong>
                {comision && <span className="panel-plan-comision"><b>{comision}</b> de comisión + IVA por venta</span>}
                <span className="panel-plan-precio"><b>${p.mensualidad.toLocaleString('es-CL')}</b> al mes, IVA incluido</span>
              </li>
            );
          })}
        </ul>
        {web
          ? <a className="btn btn-primary panel-plan-elegir" href={`${web}/activar-tienda`} target="_blank" rel="noopener noreferrer">Elegir un plan</a>
          : <p>Entra a tu perfil en RepuesTop y abre «Mi plan».</p>}
        <div className="panel-plan-acciones">{children}</div>
      </section>
    </main>
  );
};
