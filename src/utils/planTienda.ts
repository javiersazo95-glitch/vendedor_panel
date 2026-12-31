import { apiFetch } from './apiFetch';
import { API_BASE_URL } from './imageHelper';
import { esModoInvitado, getStoredSession } from './session';
import { encId } from './url';

/** Lo que el panel usa de `GET /proveedores/{id}/suscripcion` (el mismo dato que ve «Mi plan» en la web). */
export interface EstadoPlanDTO {
  modelo: 'LEGADO' | 'SUSCRIPCION';
  pendienteActivacion: boolean;
  aprobada: boolean;
  estadoSuscripcion?: string | null;
  plazoHasta?: string | null;
  bajaEnCurso: boolean;
  /** Tiendas actuales: dia en que termina su año sin mensualidad. */
  finGratis?: string | null;
  inscripcionAbierta?: boolean;
  plazoSinTarjetaHasta?: string | null;
}

export interface AvisoPlan {
  titulo: string;
  texto: string;
  boton: string;
}

/** "30 de mayo de 2027" desde "2027-05-30", sin correrse de dia por la zona horaria. */
export function fechaLarga(iso: string): string {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return new Date(anio, mes - 1, dia).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' });
}

/**
 * Qué aviso corresponde a la tienda, o null si su plan está en orden. Misma lógica y mismos textos que
 * el aviso del perfil en la web: la tienda no debe leer cosas distintas según dónde mire.
 */
export function avisoDePlan(plan: EstadoPlanDTO | null | undefined): AvisoPlan | null {
  if (!plan) return null;
  if (plan.bajaEnCurso) {
    return { titulo: 'Tu baja está en curso', texto: 'Tu catálogo está oculto. Termina lo pendiente o cancela la baja.', boton: 'Ver mi plan' };
  }
  const impaga = plan.estadoSuscripcion === 'IMPAGA';
  if (impaga) {
    return plan.plazoHasta
      ? { titulo: 'Tienes una mensualidad pendiente', texto: `Paga hasta el ${fechaLarga(plan.plazoHasta)} para que tu tienda no se oculte.`, boton: 'Ponerme al día' }
      : { titulo: 'Tu tienda dejó de verse en RepuesTop', texto: 'Tienes una mensualidad pendiente. Ponte al día para volver a vender.', boton: 'Ponerme al día' };
  }
  // Tienda actual (año sin mensualidad): por terminar, con plazo para inscribir la tarjeta, u oculta.
  if (plan.modelo === 'LEGADO') {
    if (!plan.finGratis || plan.estadoSuscripcion) return null;
    if (plan.pendienteActivacion) {
      return { titulo: 'Tu tienda dejó de verse en RepuesTop', texto: 'Inscribe tu tarjeta para volver a vender. Los pedidos ya pagados siguen en curso.', boton: 'Inscribir mi tarjeta' };
    }
    if (plan.plazoSinTarjetaHasta) {
      return { titulo: 'Inscribe tu tarjeta para seguir', texto: `Tienes hasta el ${fechaLarga(plan.plazoSinTarjetaHasta)} para inscribirla; después tu tienda se oculta.`, boton: 'Inscribir mi tarjeta' };
    }
    if (plan.inscripcionAbierta) {
      return { titulo: 'Tu año sin mensualidad está por terminar', texto: `Termina el ${fechaLarga(plan.finGratis)}. No pagas implementación.`, boton: 'Inscribir mi tarjeta' };
    }
    return null;
  }
  if (plan.pendienteActivacion && plan.aprobada) {
    return { titulo: 'Tu tienda aún no se ve en RepuesTop', texto: 'Ya aprobamos tus documentos. Actívala para publicar tus productos y vender.', boton: 'Activar mi tienda' };
  }
  return null;
}

/**
 * Dirección de la web de RepuesTop para «Mi plan». `VITE_MARKET_URL` manda; si no está, se deduce del
 * dominio del panel (dev-inventario → dev-repuestop, inventario → repuestop.cl). Vacío si no se puede saber.
 */
export function urlMarket(host: string = typeof window === 'undefined' ? '' : window.location.hostname,
  env: string | undefined = import.meta.env.VITE_MARKET_URL): string {
  const fija = env?.trim().replace(/\/$/, '');
  if (fija) return fija;
  if (host === 'localhost' || host === '127.0.0.1') return 'http://localhost:5173';
  if (host === 'dev-inventario.repuestop.cl') return 'https://dev-repuestop.repuestop.cl';
  if (host === 'inventario.repuestop.cl') return 'https://repuestop.cl';
  return '';
}

/**
 * El plan de la tienda de la sesión. En acceso asistido no se pregunta: el plan es de la dueña y el
 * backend responde 403 al invitado, que no necesita verlo.
 */
export async function getEstadoPlanTienda(): Promise<EstadoPlanDTO | null> {
  const session = getStoredSession();
  if (!session || esModoInvitado()) return null;
  const response = await apiFetch(`${API_BASE_URL}/api/v1/proveedores/${encId(session.sellerId)}/suscripcion`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${session.token}`, Accept: 'application/json' },
  });
  if (!response.ok) return null;
  return response.json() as Promise<EstadoPlanDTO>;
}
