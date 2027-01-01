import { apiFetch } from './apiFetch';
import { API_BASE_URL } from './imageHelper';
import { esModoInvitado, getStoredSession } from './session';

/** Lo que trae el plan de la tienda (`GET /tienda/permisos`). Quien lo hace cumplir es el servidor; aquí solo se explica. */
export interface PlanQueAbre { codigo: string; nombre: string; mensualidad: number; valor: string | null }
export interface PermisoPlan { clave: string; nombre: string; descripcion: string; valor: string | null; permitido: boolean; abreEn: PlanQueAbre[] }
export interface PermisosPlan { planCodigo: string | null; planNombre: string | null; sinRestricciones: boolean; permisos: PermisoPlan[] }

/** La puerta del panel no puede hacer esperar a la tienda si esta consulta se cuelga. */
const ESPERA_MS = 8000;
let actuales: PermisosPlan | null = null;

/** Los de la tienda que está en pantalla; null al cerrar sesión. */
export const recordarPermisosPlan = (permisos: PermisosPlan | null) => { actuales = permisos; };

/** El permiso de entrar a este panel. El plan Gratis no lo trae. */
export const PERMISO_PANEL = 'panel.acceso';

/** `tokenDelLogin`: al iniciar sesión se pregunta con el token recién emitido, antes de guardar nada en el navegador. */
export async function getPermisosPlan(tokenDelLogin?: string): Promise<PermisosPlan | null> {
  // En acceso asistido manda el permiso que dio la tienda.
  if (!tokenDelLogin && esModoInvitado()) return null;
  const token = tokenDelLogin ?? getStoredSession()?.token;
  if (!token) return null;
  const response = await apiFetch(`${API_BASE_URL}/api/v1/tienda/permisos`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    publico: Boolean(tokenDelLogin),
  }, ESPERA_MS);
  if (!response.ok) return null;
  const datos = (await response.json()) as PermisosPlan;
  return Array.isArray(datos?.permisos) ? datos : null;
}

/** Comisión de cada plan a la venta (`GET /config/planes`, público). Vacío si no se pudo leer. */
export async function getComisionesPlanes(): Promise<Record<string, string>> {
  try {
    const response = await apiFetch(`${API_BASE_URL}/api/v1/config/planes`, { method: 'GET', headers: { Accept: 'application/json' }, publico: true }, ESPERA_MS);
    if (!response.ok) return {};
    const planes = (await response.json()) as { codigo: string; beneficios?: Record<string, string> }[];
    return Object.fromEntries(planes.map((p) => [p.codigo, p.beneficios?.['comision.porcentaje'] ?? '']));
  } catch {
    return {};
  }
}

const permiso = (clave: string, permisos: PermisosPlan | null) => permisos?.permisos.find((p) => p.clave === clave);

/** Lo que no se sabe no se bloquea: el servidor igual lo revisa. */
export const permiteElPlan = (clave: string, permisos = actuales): boolean =>
  !permisos || permisos.sinRestricciones || permiso(clave, permisos)?.permitido !== false;

/** Los planes que traen el permiso, del más barato al más caro. */
export const planesConPermiso = (clave: string, permisos = actuales): PlanQueAbre[] => permiso(clave, permisos)?.abreEn ?? [];

/** Comisión de un plan, en porcentaje. Vacía si no se sabe: mejor no decirla que decir otra. */
export function comisionDe(codigo: string, comisiones: Record<string, string>, permisos: PermisosPlan): string {
  const valor = comisiones[codigo] || permiso('comision.porcentaje', permisos)?.abreEn.find((p) => p.codigo === codigo)?.valor;
  return valor && Number.isFinite(Number(valor)) ? `${Number(valor).toLocaleString('es-CL')} %` : '';
}
