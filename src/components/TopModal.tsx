import { AlertCircle, ShoppingBag, X } from 'lucide-react';
import type { Product, ProductTopSummary } from '../db';
import { getProductTopStatus } from '../utils/productTop';
import topVentasBadge from '../assets/top-ventas-badge-transparent.png';

interface TopModalProps {
  product: Product | null;
  summary: ProductTopSummary | null;
  loading: boolean;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (renew: boolean) => void;
  /** Sin promociones incluidas ni de regalo, se compra en la Tiendita. Sin ella, no se ofrece. */
  onTiendita?: () => void;
}

export function TopModal({ product, summary, loading, saving, error, onClose, onConfirm, onTiendita }: TopModalProps) {
  if (!product) return null;
  const status = getProductTopStatus(product);
  const active = status.state === 'active';
  // Primero se usan las del plan y después las de regalo; las dos sirven también para sumar días (regla del servidor).
  const fromPlan = summary?.incluidosDisponibles ?? 0;
  const gifts = summary?.gratuitosDisponibles ?? 0;
  const free = fromPlan > 0 || gifts > 0;
  const days = summary?.duracionDias ?? 30;
  const maximum = summary?.maximo ?? 10;
  const reachedMaximum = !active && summary !== null && summary.activos >= maximum;
  const title = active ? 'Renovar producto Top' : status.state === 'expired' ? 'Tu producto Top venció' : 'Marcar como producto Top';
  const action = active ? `Sumar ${days} días` : status.state === 'expired' ? `Renovar por ${days} días` : `Activar por ${days} días`;
  const ready = !loading && summary !== null;

  return <div className="modal-overlay" onMouseDown={onClose}>
    <section className="modal-content top-modal" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(event) => event.stopPropagation()}>
      <div className="modal-header"><div><img className="top-modal-badge" src={topVentasBadge} alt="Insignia Top Ventas" /><h2>{title}</h2></div><button className="icon-close" onClick={onClose} aria-label="Cerrar"><X size={20} /></button></div>
      <div className="modal-body top-modal-body">
        <div className="top-product-hero"><div><span>REPUESTO SELECCIONADO</span><strong>{product.name}</strong><p>Sale primero en las búsquedas, con su insignia.</p></div><img src={topVentasBadge} alt="" /></div>
        {status.state !== 'none' && <div className={`top-status ${status.state === 'expired' ? 'expired' : ''}`}>
          <img className="top-status-badge" src={topVentasBadge} alt="" /> {active ? (status.expiresAt ? `Vigente: quedan ${status.daysLeft} ${status.daysLeft === 1 ? 'día' : 'días'}.` : 'Insignia Top activa.') : 'La insignia ya venció; puedes renovarla.'}
        </div>}
        <div className="top-summary-grid">
          <div><span>Productos Top activos</span><strong>{loading ? '…' : `${summary?.activos ?? 0} de ${maximum}`}</strong><small>Espacios disponibles: {Math.max(0, maximum - (summary?.activos ?? 0))}</small></div>
          <div className="top-cost-card"><span>Costo de esta acción</span><strong>{!ready ? '…' : free ? 'Gratis' : 'En la Tiendita'}</strong><small>{!ready ? '' : fromPlan > 0 ? 'Incluido en tu plan' : free ? 'Usas una de regalo' : `«Promociona en búsquedas», por ${days} días`}</small></div>
        </div>
        <div className="top-rules"><strong>Cómo funciona Producto Top</strong><ul>
          {(summary?.incluidosMes ?? 0) > 0 && <li>Tu plan: {fromPlan} de {summary?.incluidosMes} Top por usar este mes. No se acumulan.</li>}
          {gifts > 0 && <li>{gifts === 1 ? 'Te queda 1 activación de regalo.' : `Te quedan ${gifts} activaciones de regalo.`} No vencen.</li>}
          <li>{free ? 'Después, cada producto y cada renovación se llevan en la Tiendita.' : 'Cada producto y cada renovación se llevan en la Tiendita.'}</li>
          <li>Si renuevas antes de vencer, los {days} días se suman a los restantes.</li>
        </ul></div>
        {error && <p className="top-error"><AlertCircle size={17} /> {error}</p>}
      </div>
      <div className="modal-footer top-modal-footer">
        <button className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancelar</button>
        {reachedMaximum ? <button className="btn top-confirm" disabled>{`Máximo de ${maximum} Top alcanzado`}</button>
          : ready && !free ? onTiendita && <button className="btn top-confirm" onClick={onTiendita}><ShoppingBag size={17} /> Promocionar en la Tiendita</button>
            : <button className="btn top-confirm" onClick={() => onConfirm(active)} disabled={!ready || saving}>{saving ? 'Procesando…' : `${action} · gratis`}</button>}
      </div>
    </section>
  </div>;
}
