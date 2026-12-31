import { flowRateLabel, standardRateLabel } from './pricing';

export interface FounderDaysLeft {
  /** Dias enteros que quedan de marcha blanca (ceil); 0 si vencio o no hay fecha. */
  daysLeft: number;
  /** true solo cuando hay fecha y ya paso. Sin fecha no se da por vencida. */
  isExpired: boolean;
  /** Fin de la marcha blanca, o null si no vino o no se pudo leer. */
  endsAt: Date | null;
}

/**
 * Cuanto queda de la marcha blanca Fundador (mismo criterio que `getProductTopStatus`: dias por
 * arriba, asi "quedan 1 dias" nunca aparece como 0 mientras todavia corre).
 */
export function founderDaysLeft(founderUntil: string | null | undefined, now: Date = new Date()): FounderDaysLeft {
  const endsAt = founderUntil ? new Date(founderUntil) : null;
  if (!endsAt || Number.isNaN(endsAt.getTime())) return { daysLeft: 0, isExpired: false, endsAt: null };
  const remaining = endsAt.getTime() - now.getTime();
  if (remaining <= 0) return { daysLeft: 0, isExpired: true, endsAt };
  return { daysLeft: Math.ceil(remaining / 86_400_000), isExpired: false, endsAt };
}

/**
 * Texto del badge: "Fundador · Servicio gratis · quedan N días" / "último día". Terminada la marcha blanca queda
 * solo "Fundador": el distintivo no vence (17-dic), el servicio gratis si.
 */
export function founderBadgeLabel(founderUntil: string | null | undefined, now: Date = new Date()): string {
  const { daysLeft, endsAt, isExpired } = founderDaysLeft(founderUntil, now);
  if (isExpired) return 'Fundador';
  if (!endsAt) return 'Fundador · Servicio gratis';
  if (daysLeft === 1) return 'Fundador · Servicio gratis · último día';
  return `Fundador · Servicio gratis · quedan ${daysLeft} días`;
}

/** Lo que viene despues de la marcha blanca, para decirlo siempre junto al beneficio. */
export function founderAfterLabel(): string {
  return `Después: ${standardRateLabel()} + IVA por venta. El costo de Flow se mantiene.`;
}

/** Fecha de termino en formato chileno (DD/MM/AAAA), o null si no hay. */
export function founderEndsAtLabel(founderUntil: string | null | undefined): string | null {
  const { endsAt } = founderDaysLeft(founderUntil);
  if (!endsAt) return null;
  return new Intl.DateTimeFormat('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(endsAt);
}

/** Tooltip del badge Fundador: que recibe, hasta cuando, que paga igual y que viene despues. */
export function founderTooltip(founderUntil: string | null | undefined): string {
  const hasta = founderEndsAtLabel(founderUntil);
  if (founderDaysLeft(founderUntil).isExpired) {
    return `Tu distintivo de Tienda Fundadora se queda contigo. Tu marcha blanca terminó el ${hasta}: ahora pagas ${standardRateLabel()} + IVA por venta, más Flow ${flowRateLabel()} + IVA.`;
  }
  // El panel solo conoce el termino: no se dicen meses (1 o 2 segun cuando postulo la tienda).
  const plazo = `marcha blanca${hasta ? ` (hasta ${hasta})` : ''}`;
  return `0% de tarifa de servicio RepuesTop durante tu ${plazo}. Solo pagas Flow ${flowRateLabel()} + IVA. ${founderAfterLabel()}`;
}
