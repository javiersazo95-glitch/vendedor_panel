import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Loader2 } from 'lucide-react';
import { urlMarket } from '../../utils/planTienda';
import { getMisComprasTiendita, type MiCompra } from '../../utils/tienditaApi';
import { diaMes } from './catalogo';
import { Repuestin } from './comun';

interface Props {
  /** La compra más nueva que ya existía antes de pagar: lo que venga después es de este pago. */
  desdeId: number;
  onPagado: () => void;
  onVolver: () => void;
  onCerrar: () => void;
}

/** Flow está abierto en otra pestaña: se pregunta hasta que confirme, seguido el primer minuto y después más espaciado. */
export function EsperaPago({ desdeId, onPagado, onVolver, onCerrar }: Props) {
  const [pagadas, setPagadas] = useState<MiCompra[]>([]);
  const [rechazado, setRechazado] = useState(false);
  const onPagadoRef = useRef(onPagado);
  useEffect(() => { onPagadoRef.current = onPagado; });

  useEffect(() => {
    let reloj: ReturnType<typeof setTimeout>;
    let vigente = true;
    let veces = 0;
    let vista = false;
    const mirar = async () => {
      const compras = await getMisComprasTiendita().catch(() => null);
      if (!vigente) return;
      const mias = compras?.filter((c) => c.id > desdeId) ?? [];
      if (mias.length && mias.every((c) => c.estado === 'PAGADO')) { setPagadas(mias); onPagadoRef.current(); return; }
      // El servidor deja de listar lo que Flow rechazó.
      if (compras && vista && !mias.length) { setRechazado(true); return; }
      vista = vista || mias.length > 0;
      veces += 1;
      reloj = setTimeout(() => void mirar(), veces <= 15 ? 4000 : 30_000);
    };
    void mirar();
    return () => { vigente = false; clearTimeout(reloj); };
  }, [desdeId]);

  const web = urlMarket();
  const listo = pagadas.length > 0;
  return (
    <div className="tt-pago" role="dialog" aria-modal="true" aria-labelledby="tt-pago-titulo">
      <div className="tt-pago-caja" aria-live="polite">
        <h3 id="tt-pago-titulo">{listo ? '¡Listo! Tu compra ya está activa' : rechazado ? 'El pago no se completó' : 'Termina el pago en la pestaña de Flow'}</h3>
        <div className="tt-pago-dice">
          <Repuestin size={44} />
          <p>{listo
            ? pagadas.some((c) => c.traeReel && !c.reelPedido) ? 'Te falta un paso: cuéntanos en tu perfil de RepuesTop qué quieres en tu reel.' : 'En tu perfil de RepuesTop ves dónde quedó cada cosa.'
            : rechazado ? 'No se activó nada. Puedes intentarlo de nuevo cuando quieras.' : 'Apenas Flow nos confirme, te aviso aquí. Si cierras esta ventana, tu compra se activa igual.'}</p>
        </div>
        {listo && (
          <ul className="tt-pago-lista">
            {pagadas.map((c) => <li key={c.id}><span><b>{c.titulo}</b>{c.vigenteHasta && <small>Hasta el {diaMes(c.vigenteHasta)}</small>}</span><Check size={20} aria-hidden="true" /></li>)}
          </ul>
        )}
        {!listo && !rechazado && <p className="tt-pago-seguro"><Loader2 className="eu-gira" size={16} aria-hidden="true" /> Esperando la confirmación…</p>}
        <footer>
          {rechazado || !listo
            ? <button type="button" className="tt-pago-volver" onClick={onVolver}>Volver a mi bolsa</button>
            : web ? <a className="tt-pago-volver" href={`${web}/perfil/resumen`} target="_blank" rel="noopener noreferrer">Ver en mi perfil <ArrowRight size={15} aria-hidden="true" /></a> : <span />}
          <button type="button" className="tt-pagar" onClick={onCerrar}>{listo ? 'Entendido' : 'Cerrar'}</button>
        </footer>
      </div>
    </div>
  );
}
