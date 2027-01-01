import { apiFetch } from './apiFetch';
import { API_BASE_URL } from './imageHelper';
import { getStoredSession } from './session';

/** La Tiendita RepuesTop (`/api/v1/tiendita`), la misma del Market. El precio y lo que se vende los manda el servidor. */

/** Por qué hoy no le serviría pagarlo: su tienda no se ve en RepuesTop. */
export interface Bloqueo { motivo: string; detalle: string; accion: string | null }
export interface OfertaServidor { id: string; precio: number; gratis?: number; bloqueo?: Bloqueo | null }
/** Un repuesto donde se puede usar lo comprado. `motivo`: por qué no sirve elegirlo. `suma`: ya está promocionado y se le suman días. */
export interface Elegible {
  id: number; titulo: string; detalle: string | null; foto: string | null; precio: number | null;
  nota: string | null; motivo: string | null; suma: string | null;
}
export interface MiCompra {
  id: number; oferta: string; titulo: string; piezas: string[]; estado: string; vigenteHasta: string | null; activa: boolean;
  traeReel: boolean; reelPedido: string | null;
}
export interface Repetida { pieza: string; titulo: string; oferta: string; conOferta: string | null; vigenteHasta: string | null }
export type TipoDocumento = 'BOLETA' | 'FACTURA';
export interface DatosDocumento { tipo: TipoDocumento; rut: string; razonSocial: string; giro: string }

/** La bolsa repite algo que ya viene en otra oferta o que la tienda ya tiene activo. No se cobró nada. */
export class BolsaRepetidaError extends Error {
  readonly repetidas: Repetida[];

  constructor(mensaje: string, repetidas: Repetida[]) {
    super(mensaje);
    this.name = 'BolsaRepetidaError';
    this.repetidas = repetidas;
  }
}

async function pedir(ruta: string, init: RequestInit = {}): Promise<Response> {
  const session = getStoredSession();
  if (!session) throw new Error('No hay sesión activa.');
  return apiFetch(`${API_BASE_URL}/api/v1${ruta}`, {
    ...init,
    headers: { Authorization: `Bearer ${session.token}`, Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
  });
}

async function leer<T>(response: Response, siFalla: string): Promise<T> {
  const cuerpo = await response.json().catch(() => null) as (T & { message?: string }) | null;
  if (!response.ok || cuerpo === null) throw new Error((!response.ok && cuerpo?.message) || siFalla);
  return cuerpo;
}

const lista = <T,>(datos: T[]): T[] => (Array.isArray(datos) ? datos : []);

export const getCatalogoTiendita = async () =>
  lista(await leer<OfertaServidor[]>(await pedir('/tiendita/catalogo'), 'No pudimos leer los precios de la Tiendita.'));

export const getMisComprasTiendita = async () =>
  lista(await leer<MiCompra[]>(await pedir('/tiendita/mis-compras'), 'No pudimos revisar tus compras.'));

export async function getElegiblesTiendita(oferta: string, tipo: string, texto: string, orden: string): Promise<Elegible[]> {
  const params = new URLSearchParams({ oferta, tipo });
  if (texto) params.set('texto', texto);
  if (orden) params.set('orden', orden);
  return lista(await leer<Elegible[]>(await pedir(`/tiendita/elegibles?${params}`), 'No pudimos cargar tus repuestos.'));
}

/** Con qué boleta o factura parte la caja. Lo arma el servidor, igual para la web, la app y el panel. */
export async function getDatosDocumento(): Promise<DatosDocumento> {
  const d = await leer<Partial<Omit<DatosDocumento, 'tipo'>> & { tipoSugerido?: string }>(
    await pedir('/fichas/recargas/datos-documento'), 'No pudimos cargar tus datos de facturación.');
  return { tipo: d.tipoSugerido === 'FACTURA' ? 'FACTURA' : 'BOLETA', rut: d.rut || '', razonSocial: d.razonSocial || '', giro: d.giro || '' };
}

/** `destinos`: por oferta, los repuestos elegidos: `{ 'repuesto-top': { REPUESTO: [45] } }`. Devuelve la dirección de Flow. */
export async function iniciarCompraTiendita(pedido: {
  ofertas: string[]; destinos: Record<string, Record<string, number[]>>; total: number; documento: DatosDocumento;
}): Promise<string> {
  const { documento } = pedido;
  const factura = documento.tipo === 'FACTURA';
  const response = await pedir('/tiendita/compras', {
    method: 'POST',
    body: JSON.stringify({
      ofertas: pedido.ofertas,
      destinos: pedido.destinos,
      // Si el precio cambió desde que se mostró, el servidor no cobra y avisa.
      total: pedido.total,
      perfil: 'TIENDA',
      // Con esto Flow vuelve al panel y no al Market.
      origen: 'PANEL_VENDEDOR',
      tipoDocumento: documento.tipo,
      facturaRut: factura ? documento.rut : null,
      facturaRazonSocial: factura ? documento.razonSocial.trim() : null,
      facturaGiro: factura ? documento.giro.trim() : null,
    }),
  });
  if (response.status === 409) {
    const cuerpo = await response.clone().json().catch(() => null) as { message?: string; repetidas?: Repetida[] } | null;
    if (Array.isArray(cuerpo?.repetidas)) throw new BolsaRepetidaError(cuerpo.message || 'Tu bolsa repite algo.', cuerpo.repetidas);
  }
  const { url } = await leer<{ url?: string }>(response, 'No pudimos iniciar el pago. Intenta nuevamente.');
  if (!url) throw new Error('La pasarela no devolvió una URL de pago.');
  return url;
}
