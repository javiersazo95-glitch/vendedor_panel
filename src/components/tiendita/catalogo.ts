import type { Bloqueo, OfertaServidor } from '../../utils/tienditaApi';

/**
 * Lo que la Tiendita le vende a una tienda: los mismos ids, textos y precios de respaldo del Market
 * (`Repuestop_Market/src/components/tiendita/catalogo.js`). Lo que se muestra y se cobra lo manda el servidor; ver `ofertasDe`.
 */
export type Categoria = 'resumen' | 'perfil' | 'repuesto' | 'reels' | 'extras';
export type NombreEscena = 'home-perfil' | 'comunidad' | 'personas' | 'directorio' | 'repuesto-home' | 'repuesto-top' | 'reel-perfil' | 'reel-home' | 'extra' | 'pack';

interface OfertaBase {
  id: string; categoria: Categoria; titulo: string; gancho: string; precio: number; periodo: string; tono: string;
  /** Qué vista previa se arma (ver Escenas.tsx). */
  escena: NombreEscena;
  /** Dónde aparece, en palabras del cliente. */
  zona?: string;
  /** La cinta de la tarjeta. */
  sello?: string;
  /** Orden en «Recomendados» (1 = el primero). */
  popular?: number;
  /** En los packs, los ids que trae. */
  incluye?: string[];
  /** La misma pieza varias veces, cada una en un repuesto distinto. */
  cuantos?: number; de?: string;
  /** Un cupo del plan: nombre, antes y después. */
  medida?: [string, number, number];
}
export interface Oferta extends OfertaBase {
  /** Promociones sin usar que ya tiene gratis. */
  gratis: number;
  bloqueo: Bloqueo | null;
  /** Lo que cuesta un pack comprando cada cosa por separado. */
  suelto: number | null;
}

const OFERTAS: OfertaBase[] = [
  // Promocionar la tienda
  { id: 'perfil-home', categoria: 'perfil', titulo: 'Portada del inicio', gancho: 'Tu negocio entre los destacados del inicio de la web. Sirve si recién partes y quieres que te conozcan.', precio: 19990, periodo: '30 días', escena: 'home-perfil', zona: 'Inicio de la web · vitrina destacada', sello: 'Recomendado', popular: 1, tono: '#ff8a1f' },
  { id: 'perfil-comunidad', categoria: 'perfil', titulo: 'Promociona en la Comunidad', gancho: 'Tu negocio aparece por turnos entre las publicaciones, mientras la gente conversa de autos.', precio: 9990, periodo: '30 días', escena: 'comunidad', zona: 'Comunidad · publicaciones', popular: 4, tono: '#7c3aed' },
  { id: 'perfil-personas', categoria: 'perfil', titulo: 'Promociona en «Personas»', gancho: 'Sales entre los primeros, por turnos, cuando alguien busca gente en la Comunidad.', precio: 7990, periodo: '30 días', escena: 'personas', zona: 'Comunidad · búsqueda de personas', tono: '#0ea5e9' },
  { id: 'perfil-directorio', categoria: 'perfil', titulo: 'Primero en el directorio', gancho: 'Vas arriba en la lista de tu rubro, con sello de promocionado. Sirve si hay varios como tú en tu zona.', precio: 4990, periodo: '30 días', escena: 'directorio', zona: 'Listado de tu rubro', sello: 'Precio de entrada', popular: 3, tono: '#0e8a52' },

  // Promocionar repuestos
  { id: 'repuesto-home', categoria: 'repuesto', titulo: 'Promociona en el inicio', gancho: 'Eliges un repuesto y sale por turnos en «Las mejores ofertas» del inicio. Sirve para mover tu stock.', precio: 14990, periodo: '30 días por repuesto', escena: 'repuesto-home', zona: 'Inicio de la web · mejores ofertas', sello: 'Recomendado', popular: 2, tono: '#ff8a1f' },
  { id: 'repuesto-top', categoria: 'repuesto', titulo: 'Promociona en búsquedas', gancho: 'Eliges un repuesto y sale primero cuando lo buscan, con sello. Sirve si varias tiendas venden lo mismo.', precio: 7990, periodo: '30 días por repuesto', escena: 'repuesto-top', zona: 'Catálogo y ficha del repuesto', sello: 'Recomendado', popular: 1, tono: '#f2a000' },
  { id: 'repuesto-top-3', categoria: 'repuesto', titulo: 'Promociona 3 repuestos', gancho: 'Eliges 3 repuestos y salen primero cuando los buscan. Pagas menos por cada uno.', precio: 19990, periodo: '30 días por repuesto', escena: 'repuesto-top', zona: 'Catálogo y ficha del repuesto', cuantos: 3, de: 'repuesto-top', sello: 'Conviene', popular: 3, tono: '#f2a000' },

  // Reels
  { id: 'reel', categoria: 'reels', titulo: 'Reel publicitario', gancho: 'Nos mandas fotos o un video y te armamos un reel vertical de 15 s. Queda en tu perfil.', precio: 14990, periodo: 'por reel', escena: 'reel-perfil', zona: 'Tu perfil público', popular: 5, tono: '#e11d74' },
  { id: 'reel-home', categoria: 'reels', titulo: 'Reel en el inicio', gancho: 'Te armamos un reel y lo mostramos en el inicio. Los 30 días cuentan desde que se publica.', precio: 24990, periodo: '30 días', escena: 'reel-home', zona: 'Inicio de la web · reels', sello: 'Nuevo', tono: '#e11d74' },

  // Extras del plan
  { id: 'productos', categoria: 'extras', titulo: '+500 repuestos', gancho: 'Publica 500 repuestos más sin cambiarte de plan. Se suman a los que ya trae el tuyo.', precio: 5000, periodo: 'al mes', escena: 'extra', zona: 'Tu cupo de productos', medida: ['Repuestos publicados', 1000, 1500], tono: '#0F4EC2' },

  // Packs
  { id: 'pack-vitrina', categoria: 'resumen', titulo: 'Pack Vitrina Top', gancho: 'Tu tienda en el inicio. Un repuesto sale primero en las búsquedas y, por turnos, en las mejores ofertas.', precio: 34990, periodo: '30 días', escena: 'pack', incluye: ['perfil-home', 'repuesto-home', 'repuesto-top'], sello: 'Recomendado', tono: '#ff8a1f' },
  { id: 'pack-despega', categoria: 'resumen', titulo: 'Pack Despega', gancho: 'Tres lugares para que te conozcan: el inicio, la Comunidad y el listado de tu rubro.', precio: 24990, periodo: '30 días', escena: 'pack', incluye: ['perfil-home', 'perfil-comunidad', 'perfil-directorio'], tono: '#0F4EC2' },
  { id: 'pack-estrella', categoria: 'resumen', titulo: 'Pack Estrella', gancho: 'El inicio, la Comunidad y un reel que armamos por ti. Lo más completo para darte a conocer.', precio: 44990, periodo: '30 días', escena: 'pack', incluye: ['perfil-home', 'perfil-comunidad', 'reel-home'], sello: 'Todo incluido', tono: '#e11d74' },
];

export const CATEGORIAS: { id: Categoria; nombre: string; bajada: string }[] = [
  { id: 'resumen', nombre: 'Recomendados', bajada: 'Packs y favoritos' },
  { id: 'perfil', nombre: 'Promocionar mi tienda', bajada: 'Zonas estratégicas' },
  { id: 'repuesto', nombre: 'Promocionar repuestos', bajada: 'Búsquedas e inicio' },
  { id: 'reels', nombre: 'Reels', bajada: 'Videos publicitarios' },
  { id: 'extras', nombre: 'Agranda tu plan', bajada: 'Extras sin cambiar de plan' },
];

export const porId = (id: string) => OFERTAS.find((o) => o.id === id);
export const tituloDe = (id: string) => porId(id)?.titulo ?? id;
export const dinero = (n: number) => `$${Number(n).toLocaleString('es-CL')}`;
/** «12-01» para decir hasta cuándo. */
export const diaMes = (fecha: string) => { const [, m, d] = fecha.slice(0, 10).split('-'); return `${d}-${m}`; };

/** Las ofertas que el servidor vende hoy a esta tienda, con su precio. */
export function ofertasDe(servidor: OfertaServidor[]): Oferta[] {
  const reales = new Map(servidor.map((o) => [o.id, o]));
  const precio = (id: string) => Number(reales.get(id)?.precio) || porId(id)?.precio || 0;
  return OFERTAS.filter((o) => Number(reales.get(o.id)?.precio) > 0).map((o) => ({
    ...o,
    precio: precio(o.id),
    gratis: Number(reales.get(o.id)?.gratis) || 0,
    bloqueo: reales.get(o.id)?.bloqueo ?? null,
    suelto: o.incluye ? o.incluye.reduce((total, id) => total + precio(id), 0) : o.cuantos && o.de ? o.cuantos * precio(o.de) : null,
  }));
}

/** Lo que trae una oferta: un pack, sus piezas; lo suelto, sí mismo. */
const piezas = (o: OfertaBase) => o.incluye ?? [o.id];
/** Un lugar donde te muestran no se puede tener dos veces a la vez; un repuesto promocionado o un cupo extra, sí. Igual que en el servidor. */
const exclusiva = (id: string) => porId(id)?.categoria === 'perfil' || id === 'reel-home';

export interface Cruce { pieza: string; titulo: string; con?: { id: string; titulo: string }; hasta?: string }

/** Por qué no se agrega: lo que ya viene en otra oferta de la bolsa (`con`) o ya está activo (`hasta`). Vacío si se puede. */
export function choques(oferta: OfertaBase, bolsa: string[], vigentes: Record<string, string> = {}): Cruce[] {
  return piezas(oferta).filter(exclusiva).flatMap((pieza): Cruce[] => {
    const con = bolsa.map(porId).find((otra) => otra && otra.id !== oferta.id && piezas(otra).includes(pieza));
    if (con) return [{ pieza, titulo: tituloDe(pieza), con }];
    return vigentes[pieza] ? [{ pieza, titulo: tituloDe(pieza), hasta: vigentes[pieza] }] : [];
  });
}

/** Las ofertas que se usan en un repuesto: se elige antes de pagar. */
const EN_REPUESTO = ['repuesto-home', 'repuesto-top', 'repuesto-top-3'];
export const pideRepuesto = (o: OfertaBase) => piezas(o).some((id) => EN_REPUESTO.includes(id));

/** Cómo terminó el pago, según `?tiendita=`: la página de vuelta del backend lo agrega a la dirección del panel. */
export type Regreso = 'exitosa' | 'pendiente' | 'rechazada';

export function leerRegreso(busqueda: string): Regreso | null {
  const valor = new URLSearchParams(busqueda).get('tiendita');
  return valor === 'exitosa' || valor === 'pendiente' || valor === 'rechazada' ? valor : null;
}
