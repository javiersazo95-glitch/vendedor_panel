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
  /** Tiendas actuales: ultimo dia con sus condiciones anteriores; despues pasan al plan Gratis. */
  finGratis?: string | null;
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
      ? { titulo: 'Tienes una mensualidad pendiente', texto: `Paga hasta el ${fechaLarga(plan.plazoHasta)} para no pasar al plan Gratis.`, boton: 'Ponerme al día' }
      : { titulo: 'Tienes una mensualidad pendiente', texto: 'Ponte al día para conservar tu plan.', boton: 'Ponerme al día' };
  }
  // Tienda actual: sigue igual hasta esa fecha y después pasa al Gratis, que no trae el panel.
  if (plan.modelo === 'LEGADO') {
    if (!plan.finGratis || plan.estadoSuscripcion) return null;
    return {
      titulo: 'Tu tienda pasa al plan Gratis',
      texto: `Sigues igual hasta el ${fechaLarga(plan.finGratis)}. Después, este panel viene en los planes pagados.`,
      boton: 'Ver los planes',
    };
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
