import { useEffect, useState, type ReactNode } from 'react';
import { Check, Loader2, Package, Search, X } from 'lucide-react';
import { resolveImageUri } from '../../utils/imageHelper';
import { getElegiblesTiendita, type Elegible } from '../../utils/tienditaApi';
import { dinero, type Oferta } from './catalogo';
import { IMG } from './comun';
import { useConsulta } from './useConsulta';
import './elegir-repuesto.css';

/** Cuántos trae el servidor de una vez: con más, se busca. */
const MAXIMO = 40;
const ORDENES = [['', 'Con stock'], ['precio', 'Mayor precio'], ['recientes', 'Recientes']] as const;
const PARA_QUE: Record<string, string> = {
  'repuesto-top': 'Saldrá primero en las búsquedas por 30 días.',
  'repuesto-top-3': 'Los 3 saldrán primero en las búsquedas por 30 días.',
  'repuesto-home': 'Saldrá en «Las mejores ofertas» de la web por 30 días.',
  'pack-vitrina': 'Saldrá primero en las búsquedas y en el inicio de la web por 30 días.',
};

function Foto({ item }: { item: Elegible }) {
  const [falla, setFalla] = useState(false);
  return item.foto && !falla ? <img src={resolveImageUri(item.foto)} alt="" loading="lazy" onError={() => setFalla(true)} /> : <Package size={26} aria-hidden="true" />;
}

interface Props {
  oferta: Oferta;
  elegidos: Elegible[];
  onElegir: (elegidos: Elegible[]) => void;
  /** El total y el botón para seguir. */
  children: ReactNode;
}

/** Elegir el repuesto (o los 3) donde se usa una oferta, viendo cómo quedará, antes de pagar. Lo que no sirve sale apagado y dice por qué. */
export function ElegirRepuesto({ oferta, elegidos, onElegir, children }: Props) {
  const cuantos = oferta.cuantos ?? 1;
  const varios = cuantos > 1;
  const lleno = varios && elegidos.length >= cuantos;
  const [texto, setTexto] = useState('');
  const [busca, setBusca] = useState('');
  const [orden, setOrden] = useState('');
  useEffect(() => { const t = setTimeout(() => setBusca(texto.trim()), 350); return () => clearTimeout(t); }, [texto]);
  const { datos, error, releer } = useConsulta(`${oferta.id}|${busca}|${orden}`, () => getElegiblesTiendita(oferta.id, 'REPUESTO', busca, orden));
  const lista = datos ?? [];
  const marcado = (o: Elegible) => elegidos.some((e) => e.id === o.id);
  const tocar = (o: Elegible) => onElegir(!varios ? [o] : marcado(o) ? elegidos.filter((e) => e.id !== o.id) : [...elegidos, o]);
  const pregunta = varios ? `¿Qué ${cuantos} repuestos quieres promocionar?` : '¿Qué repuesto quieres promocionar?';
  const visto = varios ? null : elegidos[0];

  return (
    <div className="eu">
      <div className="eu-elige">
        <h3 id="tt-pago-titulo">{pregunta}</h3>
        <p>{PARA_QUE[oferta.id] ?? 'Se usará en el repuesto que elijas.'}</p>
        <label className="eu-busca"><Search size={18} aria-hidden="true" />
          <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Nombre, código o auto" aria-label="Buscar por nombre, código o auto" />
        </label>
        <div className="eu-orden" role="group" aria-label="Ordenar">
          {ORDENES.map(([id, nombre]) => <button key={id} type="button" aria-pressed={orden === id} onClick={() => setOrden(id)}>{nombre}</button>)}
        </div>
        {error ? <p className="eu-nota is-error" role="alert">{error} <button type="button" onClick={releer}>Reintentar</button></p>
          : !datos ? <p className="eu-nota"><Loader2 className="eu-gira" size={16} aria-hidden="true" /> Buscando tus repuestos…</p>
            : !lista.length ? <p className="eu-nota">{busca ? 'No encontramos nada con esa búsqueda.' : 'Aún no tienes repuestos publicados. Publica uno y vuelve.'}</p> : (
              <div className="eu-lista" role={varios ? 'group' : 'radiogroup'} aria-label={pregunta}>
                {lista.map((o) => (
                  <button key={o.id} type="button" role={varios ? 'checkbox' : 'radio'} aria-checked={marcado(o)} disabled={Boolean(o.motivo) || (lleno && !marcado(o))}
                    className={`eu-fila${marcado(o) ? ' is-elegido' : ''}`} onClick={() => tocar(o)}>
                    <span className="eu-foto"><Foto item={o} /></span>
                    <span className="eu-texto">
                      <b>{o.titulo}</b>
                      {o.detalle && <small>{o.detalle}</small>}
                      {o.motivo ? <em className={o.motivo.startsWith('Ya ') ? 'is-ya' : ''}>{o.motivo}</em>
                        : <span className="eu-datos"><strong>{o.precio ? dinero(o.precio) : 'A cotizar'}</strong><small>{o.nota}</small></span>}
                      {o.suma && <em className="is-ya">{o.suma}</em>}
                    </span>
                    {!o.motivo && <i aria-hidden="true">{marcado(o) && <Check size={15} strokeWidth={3.4} />}</i>}
                  </button>
                ))}
                {lista.length >= MAXIMO && <p className="eu-nota">Mostramos los primeros {MAXIMO}. Busca para ver otros.</p>}
              </div>
            )}
      </div>
      <aside className="eu-lado">
        <small className="eu-asi">{varios ? `Llevas ${elegidos.length} de ${cuantos}` : visto ? 'Así lo verán los compradores' : 'Elige uno para ver cómo quedará'}</small>
        {varios && (
          <div className="eu-casillas">
            {Array.from({ length: cuantos }, (_, i) => elegidos[i]).map((v, i) => (v ? (
              <button key={v.id} type="button" onClick={() => tocar(v)} aria-label={`Quitar ${v.titulo}`} title={v.titulo}>
                <span className="eu-foto"><Foto item={v} /><img className="eu-sello" src={`${IMG}/sello-promocionado.png`} alt="" /></span>
                <X size={13} strokeWidth={3} aria-hidden="true" />
              </button>
            ) : <span key={`vacia-${i}`} className="eu-vacia" aria-hidden="true">{i + 1}</span>))}
          </div>
        )}
        {visto && (
          <article className="eu-vista es-repuesto">
            <span className="eu-foto"><Foto key={visto.id} item={visto} /><img className="eu-promocionado" src={`${IMG}/sello-promocionado.png`} alt="Promocionado" /></span>
            <div><b>{visto.titulo}</b>{visto.detalle && <small>{visto.detalle}</small>}<strong>{visto.precio ? dinero(visto.precio) : 'A cotizar'}</strong></div>
          </article>
        )}
        {children}
      </aside>
    </div>
  );
}
