import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award, Check, Clapperboard, Expand, Eye, Flame, Gift, Home, Info, LayoutGrid, ListOrdered, Loader2, Lock, MapPin, MessagesSquare,
  PackagePlus, Play, Rocket, ShoppingBag, Sparkles, Star, Tag, Users, X, Zap, type LucideIcon,
} from 'lucide-react';
import { urlMarket } from '../../utils/planTienda';
import { getCatalogoTiendita, getMisComprasTiendita, type Bloqueo, type Repetida } from '../../utils/tienditaApi';
import { useFocusTrap } from '../../utils/useFocusTrap';
import { CajaTiendita } from './CajaTiendita';
import { CATEGORIAS, choques, diaMes, dinero, ofertasDe, porId, tituloDe, type Categoria, type Cruce, type Oferta, type Regreso } from './catalogo';
import { IMG, Repuestin, type Yo } from './comun';
import { Escena } from './Escenas';
import { EsperaPago } from './EsperaPago';
import { RegresoFlow } from './RegresoFlow';
import { useConsulta } from './useConsulta';
import './tiendita.css';

const ICONOS: Record<Categoria, LucideIcon> = { resumen: Gift, perfil: Rocket, repuesto: Star, reels: Clapperboard, extras: PackagePlus };
const TONOS: Record<Categoria, string> = { resumen: '#e11d74', perfil: '#ff8a1f', repuesto: '#f2a000', reels: '#7c3aed', extras: '#0e8a52' };
/** El ícono de cada oferta; sin el suyo, el de su menú. */
const ICONO_OFERTA: Record<string, LucideIcon> = {
  'perfil-home': Home, 'perfil-comunidad': MessagesSquare, 'perfil-personas': Users, 'perfil-directorio': ListOrdered,
  'repuesto-home': LayoutGrid, 'repuesto-top': Award, 'repuesto-top-3': Award, 'reel-home': Play,
};
/** Lo que Repuestín dice arriba de cada menú. */
const DICE: Record<Categoria, string> = {
  resumen: '¡Bienvenido a mi tiendita! Los packs salen más baratos que comprar cada cosa por separado.',
  perfil: 'Elige dónde quieres que te vean. Toca una opción y te muestro cómo quedaría tu perfil ahí.',
  repuesto: 'Elige qué repuesto sale primero. Te muestro cómo lo verán los compradores antes de pagar.',
  reels: 'Me mandas fotos o un video corto y te armamos un reel vertical de 15 segundos. ¡Mira cómo se ve!',
  extras: '¿Tu plan te queda corto? Agrándalo como un combo: sumas solo lo que te falta, sin cambiar de plan.',
};

/** El botón del encabezado que abre la Tiendita. */
export function BotonTiendita({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="tt-boton" onClick={onClick} aria-label="Abrir la Tiendita RepuesTop">
      <span className="tt-boton-toldo" aria-hidden="true" />
      <ShoppingBag size={18} aria-hidden="true" />
      <span className="tt-boton-texto">Tiendita</span>
      <Sparkles className="tt-boton-chispa" size={13} aria-hidden="true" />
    </button>
  );
}

function Precio({ oferta, grande = false }: { oferta: Oferta; grande?: boolean }) {
  return (
    <div className={`tt-precio ${grande ? 'is-grande' : ''}`}>
      {oferta.suelto !== null && oferta.suelto > oferta.precio && <span className="tt-precio-antes"><s>{dinero(oferta.suelto)}</s> <em>Ahorras {dinero(oferta.suelto - oferta.precio)}</em></span>}
      <span><b>{dinero(oferta.precio)}</b> <small>{oferta.periodo}</small></span>
    </div>
  );
}

interface EnBolsa { enBolsa: boolean; choca: string | null; onLlevar: () => void }

/** «Lo quiero», «En tu bolsa» o, si se cruza con algo, por qué (al tocarlo Repuestín lo explica y ofrece cambiar). */
function BotonLlevar({ enBolsa, choca, onLlevar, grande = false }: EnBolsa & { grande?: boolean }) {
  const clase = `tt-llevar ${enBolsa ? 'is-adentro' : choca ? 'is-choca' : ''} ${grande ? 'is-grande' : ''}`;
  return (
    <button type="button" className={clase} onClick={onLlevar} aria-pressed={enBolsa} title={(!enBolsa && choca) || undefined}>
      {enBolsa ? <><Check size={17} strokeWidth={3} aria-hidden="true" /> En tu bolsa</>
        : choca ? <><Info size={16} aria-hidden="true" /> {choca}</>
          : <><ShoppingBag size={17} aria-hidden="true" /> Lo quiero</>}
    </button>
  );
}

function Producto({ oferta, elegido, onVer, i, ...bolsa }: EnBolsa & { oferta: Oferta; elegido: boolean; onVer: () => void; i: number }) {
  const Icono = ICONO_OFERTA[oferta.id] ?? ICONOS[oferta.categoria];
  return (
    <article className={`tt-producto ${elegido ? 'is-elegido' : ''} ${oferta.incluye ? 'es-pack' : ''}`} style={{ '--tono': oferta.tono, '--i': i }}>
      {oferta.sello && <span className="tt-cinta">{oferta.sello}</span>}
      <button type="button" className="tt-producto-ver" onClick={onVer} aria-pressed={elegido}>
        <span className="tt-producto-icono"><Icono size={24} aria-hidden="true" /></span>
        <strong>{oferta.titulo}</strong>
        <p>{oferta.gancho}</p>
        {oferta.incluye
          ? <ul>{oferta.incluye.map((id) => <li key={id}><Check size={14} strokeWidth={3} aria-hidden="true" /> {tituloDe(id)}</li>)}</ul>
          : <span className="tt-zona"><MapPin size={13} aria-hidden="true" /> {oferta.zona}</span>}
        {oferta.gratis > 0 && <span className="tt-gratis">Tienes {oferta.gratis} sin usar: promociona gratis desde tu inventario</span>}
        <span className="tt-producto-mirar"><Eye size={15} aria-hidden="true" /> {elegido ? 'Mirando' : 'Ver cómo se ve'}</span>
      </button>
      <footer><Precio oferta={oferta} /><BotonLlevar {...bolsa} /></footer>
    </article>
  );
}

function Vista({ oferta, yo, grande, onGrande, ...bolsa }: EnBolsa & { oferta: Oferta; yo: Yo; grande: boolean; onGrande: (si: boolean) => void }) {
  const [paso, setPaso] = useState(0);
  const [quieto, setQuieto] = useState(false);
  const total = oferta.incluye?.length ?? 0;
  useEffect(() => {
    if (!total || quieto || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const reloj = setInterval(() => setPaso((p) => (p + 1) % total), 4200);
    return () => clearInterval(reloj);
  }, [total, quieto]);
  const { titulo, zona } = (oferta.incluye && porId(oferta.incluye[paso])) || oferta;
  const cuenta = oferta.escena === 'extra';
  return (
    <aside className="tt-vista" aria-label="Vista previa" style={{ '--tono': oferta.tono }}>
      <header><span className="tt-vivo"><i aria-hidden="true" /> {cuenta ? 'En tu cuenta' : 'Así te verían'}</span><small>Vista de ejemplo</small></header>
      <h3>{oferta.titulo}</h3>
      {oferta.incluye && (
        <div className="tt-pasos" role="group" aria-label="Lo que trae el pack">
          {oferta.incluye.map((id, j) => (
            <button key={id} type="button" aria-pressed={j === paso} onClick={() => { setPaso(j); setQuieto(true); }}>
              <b>{j + 1}</b> {tituloDe(id)}{j === paso && !quieto && <i className="tt-pasos-reloj" aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
      {!cuenta && (
        <div className="tt-donde">
          <span><MapPin size={14} aria-hidden="true" /> {zona}</span>
          <button type="button" onClick={() => { onGrande(true); setQuieto(true); }}><Expand size={14} aria-hidden="true" /> Ver en grande</button>
        </div>
      )}
      <Escena oferta={oferta} yo={yo} paso={paso} />
      {grande && (
        <div className="tt-grande" role="dialog" aria-modal="true" aria-label={`${titulo}: vista en grande`} onMouseDown={(e) => { if (e.target === e.currentTarget) onGrande(false); }}>
          <div className="tt-grande-caja">
            <header>
              <span className="tt-vivo"><i aria-hidden="true" /> Así te verían</span>
              <strong>{titulo}</strong>
              <button type="button" className="tt-cerrar" onClick={() => onGrande(false)} aria-label="Cerrar la vista en grande" autoFocus><X size={20} /></button>
            </header>
            <Escena oferta={oferta} yo={yo} paso={paso} />
          </div>
        </div>
      )}
      <div className="tt-vista-dice"><Repuestin size={46} /><p>{oferta.gancho}</p></div>
      <footer><Precio oferta={oferta} grande /><BotonLlevar {...bolsa} grande /></footer>
    </aside>
  );
}

type Aviso = { tipo: 'bloqueo'; bloqueo: Bloqueo } | { tipo: 'cruce'; oferta: Oferta; lista: Cruce[] };

/** Repuestín explica por qué algo no entra a la bolsa, y cómo resolverlo. */
function AvisoBolsa({ aviso, onCambiar, onCerrar }: { aviso: Aviso; onCambiar: (oferta: Oferta, lista: Cruce[]) => void; onCerrar: () => void }) {
  const web = urlMarket();
  let titulo: string;
  let texto: string;
  let resolver = null;
  if (aviso.tipo === 'bloqueo') {
    titulo = aviso.bloqueo.motivo;
    texto = aviso.bloqueo.detalle;
    if (aviso.bloqueo.accion === 'PLAN_TIENDA' && web) resolver = <a className="tt-choque-cambiar" href={`${web}/activar-tienda`} target="_blank" rel="noopener noreferrer">Ir a mi plan</a>;
  } else {
    const { oferta, lista } = aviso;
    const vigente = lista.find((c) => c.hasta);
    const repetido = [...new Set(lista.map((c) => `«${c.titulo}»`))].join(' y ');
    const conQue = [...new Set(lista.flatMap((c) => (c.con ? [c.con.titulo] : [])))].join(' y ');
    titulo = '¡Ojo! Esto se repite';
    texto = vigente?.hasta
      ? `Ya tienes ${repetido} activo hasta el ${diaMes(vigente.hasta)}. No hace falta pagarlo de nuevo: cuando venza, vuelves a comprarlo aquí.`
      : `«${oferta.titulo}» trae ${repetido}, y eso ya viene en ${conQue}, que está en tu bolsa. Si lo agregas, pagarías dos veces lo mismo.`;
    if (!vigente) resolver = <button type="button" className="tt-choque-cambiar" onClick={() => onCambiar(oferta, lista)}>Cambiar por «{oferta.titulo}»</button>;
  }
  return (
    <div className="tt-choque" role="alertdialog" aria-live="assertive" aria-label={titulo}>
      <Repuestin size={48} />
      <p><b>{titulo}</b>{texto}</p>
      <div>{resolver}<button type="button" className="tt-choque-dejar" onClick={onCerrar}>{resolver ? 'Ahora no' : 'Entendido'}</button></div>
    </div>
  );
}

interface Props {
  categoriaInicial?: Categoria;
  foto: string | null;
  /** Se abre al volver de Flow: primero dice cómo terminó el pago. */
  regreso?: Regreso | null;
  onClose: () => void;
  /** El pago se confirmó: el inventario puede haber cambiado. */
  onComprado: () => void;
}

/** La Tiendita RepuesTop, la misma del Market, para la tienda que usa el panel. */
export function Tiendita({ categoriaInicial = 'resumen', foto, regreso = null, onClose, onComprado }: Props) {
  const catalogo = useConsulta('catalogo', getCatalogoTiendita);
  const compras = useConsulta('compras', getMisComprasTiendita);
  const ofertas = useMemo(() => ofertasDe(catalogo.datos ?? []), [catalogo.datos]);
  const categorias = CATEGORIAS.filter((c) => ofertas.some((o) => o.categoria === c.id));
  const [pedida, setPedida] = useState<Categoria>(categoriaInicial);
  const categoria = categorias.find((c) => c.id === pedida) ?? categorias[0];
  const [elegidaId, setElegidaId] = useState<string | null>(null);
  const elegida = ofertas.find((o) => o.id === elegidaId) ?? ofertas.find((o) => o.categoria === categoria?.id);
  const [bolsa, setBolsa] = useState<string[]>([]);
  const [salto, setSalto] = useState(0);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [caja, setCaja] = useState<'pago' | 'espera' | 'regreso' | null>(regreso && 'regreso');
  const [grande, setGrande] = useState(false);
  const [desdeId, setDesdeId] = useState(0);
  const vitrina = useRef<HTMLElement>(null);
  const ventana = useFocusTrap(true);
  const yo: Yo = { nombre: 'Tu tienda', foto, portada: `${IMG}/repuestos_warehouse_bg.jpg`, comuna: 'Santiago' };

  // Escape cierra primero lo que esté encima, y recién después la Tiendita.
  const escape = useRef(onClose);
  useEffect(() => {
    escape.current = () => {
      if (grande) setGrande(false);
      else if (caja === 'pago') setCaja(null);
      else if (aviso) setAviso(null);
      else onClose();
    };
  });
  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ventana.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); escape.current(); } };
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('keydown', tecla); document.body.style.overflow = overflow; };
  }, [ventana]);

  /** Lo que la tienda ya tiene activo (pieza -> hasta cuándo): no se vende dos veces el mismo lugar. */
  const vigentes = useMemo(() => {
    const salida: Record<string, string> = {};
    for (const c of compras.datos ?? []) {
      if (!c.activa || !c.vigenteHasta) continue;
      for (const p of c.piezas ?? []) if (!salida[p] || salida[p] < c.vigenteHasta) salida[p] = c.vigenteHasta;
    }
    return salida;
  }, [compras.datos]);

  const irA = (id: Categoria) => { setPedida(id); setElegidaId(null); setGrande(false); vitrina.current?.scrollTo({ top: 0, behavior: 'smooth' }); };
  const ver = (o: Oferta) => {
    setElegidaId(o.id);
    setGrande(false);
    if (window.innerWidth <= 980) requestAnimationFrame(() => ventana.current?.querySelector('.tt-vista')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const chocaCon = (o: Oferta): string | null => {
    if (bolsa.includes(o.id)) return null;
    if (o.bloqueo) return o.bloqueo.motivo;
    const [primero] = choques(o, bolsa, vigentes);
    return !primero ? null : primero.hasta ? `Lo tienes hasta el ${diaMes(primero.hasta)}` : `Ya viene en ${primero.con?.titulo}`;
  };
  const agregar = (ids: string[]) => { setBolsa(ids); setSalto((n) => n + 1); setAviso(null); };
  const llevar = (o: Oferta) => {
    if (bolsa.includes(o.id)) { setBolsa(bolsa.filter((x) => x !== o.id)); setAviso(null); return; }
    if (o.bloqueo) { setAviso({ tipo: 'bloqueo', bloqueo: o.bloqueo }); return; }
    const lista = choques(o, bolsa, vigentes);
    if (lista.length) setAviso({ tipo: 'cruce', oferta: o, lista });
    else agregar([...bolsa, o.id]);
  };
  /** Saca de la bolsa lo que se cruza y deja la oferta nueva. */
  const cambiar = (oferta: Oferta, lista: Cruce[]) => agregar([...bolsa.filter((id) => id !== oferta.id && !lista.some((c) => c.con?.id === id)), oferta.id]);
  /** El servidor encontró algo repetido al cobrar (otra pestaña, una compra recién pagada): se explica igual. */
  const repetidas = (lista: Repetida[]) => {
    setCaja(null);
    compras.releer();
    const oferta = ofertas.find((o) => o.id === lista[0]?.oferta) ?? enBolsa[0];
    setAviso({
      tipo: 'cruce', oferta, lista: lista.map((r) => ({
        pieza: r.pieza, titulo: r.titulo, con: r.conOferta ? { id: r.conOferta, titulo: tituloDe(r.conOferta) } : undefined, hasta: r.vigenteHasta ?? undefined,
      })),
    });
  };

  const enBolsa = bolsa.flatMap((id) => ofertas.find((o) => o.id === id) ?? []);
  const total = enBolsa.reduce((s, o) => s + o.precio, 0);
  const ahorro = enBolsa.reduce((s, o) => s + Math.max(0, (o.suelto ?? o.precio) - o.precio), 0);
  const lista = ofertas.filter((o) => o.categoria === categoria?.id);
  const favoritos = categoria?.id === 'resumen' ? ofertas.filter((o) => o.popular).sort((a, b) => a.popular! - b.popular!).slice(0, 4) : [];
  const deBolsa = (o: Oferta): EnBolsa => ({ enBolsa: bolsa.includes(o.id), choca: chocaCon(o), onLlevar: () => llevar(o) });
  const tarjeta = (o: Oferta, i: number) => <Producto key={o.id} i={i} oferta={o} elegido={elegida?.id === o.id} onVer={() => ver(o)} {...deBolsa(o)} />;

  return createPortal(
    <div className="tt-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="tt-local" role="dialog" aria-modal="true" aria-labelledby="tt-titulo" tabIndex={-1} ref={ventana}>
        <header className="tt-cabeza">
          <div className="tt-toldo" aria-hidden="true" />
          <div className="tt-cabeza-fila">
            <img className="tt-cabeza-repuestin" src="/repuestin-saluda.webp" alt="" />
            <div className="tt-letrero">
              <h2 id="tt-titulo">Tiendita <em>RepuesTop</em></h2>
              <p>Visibilidad en las mejores vitrinas de RepuesTop y extras para tu plan.</p>
            </div>
            <div className={`tt-bolsa ${enBolsa.length ? 'is-llena' : ''}`} key={salto} aria-live="polite">
              <ShoppingBag size={22} aria-hidden="true" /><b>{enBolsa.length}</b><span>{enBolsa.length ? dinero(total) : 'Tu bolsa'}</span>
            </div>
            <button className="tt-cerrar" type="button" onClick={onClose} aria-label="Cerrar la Tiendita"><X size={22} /></button>
          </div>
        </header>

        {!categoria ? (
          <div className="tt-vacia" role="status">
            {catalogo.cargando ? <><Loader2 className="eu-gira" size={20} aria-hidden="true" /> Abriendo la Tiendita…</>
              : <><p>{catalogo.error ?? 'Hoy no hay nada a la venta para tu tienda.'}</p><button type="button" className="tt-llevar" onClick={catalogo.releer}>Reintentar</button></>}
          </div>
        ) : (
          <div className="tt-cuerpo">
            <nav className="tt-menu" aria-label="Pasillos de la Tiendita">
              <small>Pasillos</small>
              {categorias.map(({ id, nombre, bajada }) => {
                const Icono = ICONOS[id];
                return (
                  <button key={id} type="button" className={categoria.id === id ? 'is-activa' : ''} aria-current={categoria.id === id ? 'page' : undefined} onClick={() => irA(id)} style={{ '--tono': TONOS[id] }}>
                    <i><Icono size={20} aria-hidden="true" /></i><span><b>{nombre}</b><small>{bajada}</small></span>
                  </button>
                );
              })}
              <div className="tt-menu-combo"><Zap size={20} aria-hidden="true" /><b>¿Lo agrandamos?</b><small>Como en un combo: tu plan es la base y aquí le sumas lo que te falte.</small></div>
            </nav>
            <main className="tt-vitrina" ref={vitrina}>
              <div className="tt-dice" key={categoria.id}><Repuestin size={58} /><p><b>{categoria.nombre}</b>{DICE[categoria.id]}</p></div>
              {categoria.id === 'resumen' && <h3 className="tt-subtitulo"><Gift size={20} aria-hidden="true" /> Packs con descuento</h3>}
              <div className="tt-productos">{lista.map(tarjeta)}</div>
              {favoritos.length > 0 && (
                <>
                  <h3 className="tt-subtitulo"><Flame size={20} aria-hidden="true" /> Recomendados</h3>
                  <div className="tt-productos">{favoritos.map((o, i) => tarjeta(o, i + lista.length))}</div>
                </>
              )}
              <p className="tt-aviso"><Tag size={14} aria-hidden="true" /> Precios en pesos chilenos con IVA. Pagas seguro con Flow y lo comprado se activa apenas se confirma el pago.</p>
            </main>
            {elegida && <Vista key={elegida.id} oferta={elegida} yo={yo} grande={grande} onGrande={setGrande} {...deBolsa(elegida)} />}
          </div>
        )}

        {aviso && <AvisoBolsa aviso={aviso} onCambiar={cambiar} onCerrar={() => setAviso(null)} />}
        {caja === 'pago' && enBolsa.length > 0 && (
          <CajaTiendita bolsa={enBolsa} onVolver={() => setCaja(null)} onRepetidas={repetidas} onPrecioViejo={catalogo.releer} onPagando={(id) => { setDesdeId(id); setCaja('espera'); }} />
        )}
        {caja === 'espera' && (
          <EsperaPago desdeId={desdeId} onVolver={() => setCaja(null)} onCerrar={onClose} onPagado={() => { setBolsa([]); compras.releer(); onComprado(); }} />
        )}
        {caja === 'regreso' && regreso && <RegresoFlow regreso={regreso} onSeguir={() => setCaja(null)} onCerrar={onClose} />}
        {enBolsa.length > 0 && (
          <footer className="tt-caja">
            <span className="tt-caja-items">{enBolsa.map((o) => <span key={o.id} style={{ '--tono': o.tono }}>{o.titulo}<button type="button" onClick={() => llevar(o)} aria-label={`Quitar ${o.titulo}`}><X size={13} /></button></span>)}</span>
            <span className="tt-caja-total"><small>{enBolsa.length} {enBolsa.length === 1 ? 'extra' : 'extras'}{ahorro > 0 && <em> · ahorras {dinero(ahorro)}</em>}</small><b>{dinero(total)}</b></span>
            <button type="button" className="tt-pagar" onClick={() => { setAviso(null); setCaja('pago'); }}><Lock size={16} aria-hidden="true" /> Pagar</button>
          </footer>
        )}
      </div>
    </div>,
    document.body,
  );
}
