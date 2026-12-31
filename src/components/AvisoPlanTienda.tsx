import React, { useEffect, useState } from 'react';
import { Store } from 'lucide-react';
import { avisoDePlan, getEstadoPlanTienda, urlMarket, type AvisoPlan } from '../utils/planTienda';

/**
 * Aviso del plan de la tienda en el panel de inventario (I10): aprobada sin activar, mensualidad impaga,
 * baja en curso, o año sin mensualidad por terminar. Lo que se resuelve en «Mi plan» de la web, así que
 * el botón lleva allá; si no se conoce la dirección de la web, se dice dónde entrar. Un fallo al consultar
 * no muestra nada: el panel funciona igual.
 */
export const AvisoPlanTienda: React.FC = () => {
  const [aviso, setAviso] = useState<AvisoPlan | null>(null);

  useEffect(() => {
    let vigente = true;
    getEstadoPlanTienda()
      .then((plan) => { if (vigente) setAviso(avisoDePlan(plan)); })
      .catch(() => { if (vigente) setAviso(null); });
    return () => { vigente = false; };
  }, []);

  if (!aviso) return null;
  const web = urlMarket();
  return (
    <div className="aviso-plan-tienda" role="status">
      <Store size={22} aria-hidden="true" />
      <div>
        <strong>{aviso.titulo}</strong>
        <p>{aviso.texto}{web ? '' : ' Entra a tu perfil en RepuesTop y abre «Mi plan».'}</p>
      </div>
      {web && (
        <a className="aviso-plan-boton" href={`${web}/activar-tienda`} target="_blank" rel="noopener noreferrer">{aviso.boton}</a>
      )}
    </div>
  );
};
