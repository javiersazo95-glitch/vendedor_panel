import React, { useEffect, useRef, useState } from 'react';
import { EVENTO_PLAN_SIN_PANEL } from '../utils/apiFetch';
import { getPermisosPlan, PERMISO_PANEL, permiteElPlan, recordarPermisosPlan, type PermisosPlan } from '../utils/permisosPlan';
import { PlanSinPanel } from './PlanSinPanel';

interface Props { onLogout: () => void; children: React.ReactNode }

/**
 * El panel viene en los planes con `panel.acceso`. Con el plan Gratis ni siquiera se inicia sesión (ver `Auth`); esto cubre
 * lo que pasa después: una sesión que ya estaba abierta, o una tienda que cambia de plan mientras lo usa. Se revisa al abrir y
 * cuando el servidor lo avisa. Si no se puede saber, el panel abre.
 */
export const PanelSegunPlan: React.FC<Props> = ({ onLogout, children }) => {
  const [permisos, setPermisos] = useState<PermisosPlan | null>(null);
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
  if (!permisos || permiteElPlan(PERMISO_PANEL, permisos)) return <>{children}</>;

  return (
    <PlanSinPanel permisos={permisos}>
      <button type="button" className="btn btn-secondary" onClick={() => void volverARevisar()} disabled={revisando}>
        {revisando ? 'Revisando…' : 'Ya tengo un plan'}
      </button>
      <button type="button" className="btn btn-secondary" onClick={onLogout}>Cerrar sesión</button>
    </PlanSinPanel>
  );
};
