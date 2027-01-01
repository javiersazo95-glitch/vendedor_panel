import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Lock, Pencil, ShieldCheck } from 'lucide-react';
import { formatRut, isValidRut } from '../../utils/rut';
import { BolsaRepetidaError, getDatosDocumento, getMisComprasTiendita, iniciarCompraTiendita, type DatosDocumento, type Elegible, type Repetida, type TipoDocumento } from '../../utils/tienditaApi';
import { dinero, pideRepuesto, tituloDe, type Oferta } from './catalogo';
import { Repuestin } from './comun';
import { ElegirRepuesto } from './ElegirRepuesto';

interface Props {
  bolsa: Oferta[];
  onVolver: () => void;
  onRepetidas: (repetidas: Repetida[]) => void;
  /** Flow quedó abierto en otra pestaña: aquí se espera la confirmación. `desdeId`: la compra más nueva de antes de este pago. */
  onPagando: (desdeId: number) => void;
  onPrecioViejo: () => void;
}

/**
 * El último paso: elegir el repuesto donde se usa lo que lo pide, boleta o factura, y a Flow. El documento se pregunta antes de
 * cobrar: una factura mal pedida después obliga a devolver la plata. Lo que se cobra lo calcula el servidor.
 */
export function CajaTiendita({ bolsa, onVolver, onRepetidas, onPagando, onPrecioViejo }: Props) {
  const total = bolsa.reduce((suma, o) => suma + o.precio, 0);
  const porElegir = bolsa.filter(pideRepuesto);
  const [elegidos, setElegidos] = useState<Record<string, Elegible[]>>({});
  const [eligiendo, setEligiendo] = useState<string | null>(porElegir[0]?.id ?? null);
  const [documento, setDocumento] = useState<DatosDocumento>({ tipo: 'BOLETA', rut: '', razonSocial: '', giro: '' });
  const [rutTocado, setRutTocado] = useState(false);
  const [pagando, setPagando] = useState(false);
  const [error, setError] = useState('');
  const leFaltan = (o: Oferta) => (o.cuantos ?? 1) - (elegidos[o.id]?.length ?? 0);
  const faltan = porElegir.filter((o) => leFaltan(o) > 0);

  useEffect(() => {
    let vigente = true;
    // Sin prellenado igual se puede pagar: queda en boleta y elige.
    getDatosDocumento().then((d) => { if (vigente) setDocumento({ ...d, rut: formatRut(d.rut) }); }).catch(() => {});
    return () => { vigente = false; };
  }, []);

  const factura = documento.tipo === 'FACTURA';
  const rutValido = !factura || isValidRut(documento.rut);

  const pagar = async (evento: FormEvent) => {
    evento.preventDefault();
    if (faltan.length) { setEligiendo(faltan[0].id); return; }
    if (!rutValido) { setRutTocado(true); setError('Revisa el RUT: no es válido.'); return; }
    if (factura && (!documento.razonSocial.trim() || !documento.giro.trim())) { setError('Para la factura necesitamos la razón social y el giro.'); return; }
    setPagando(true);
    setError('');
    // La pestaña se abre con el clic: si se abriera al llegar la respuesta, el navegador la bloquearía.
    const pestana = window.open('', '_blank');
    try {
      const desdeId = Math.max(0, ...(await getMisComprasTiendita()).map((c) => c.id));
      const url = await iniciarCompraTiendita({
        ofertas: bolsa.map((o) => o.id),
        destinos: Object.fromEntries(porElegir.map((o) => [o.id, { REPUESTO: elegidos[o.id].map((e) => e.id) }])),
        total,
        documento,
      });
      if (pestana) {
        pestana.opener = null;
        pestana.location.href = url;
        onPagando(desdeId);
      } else {
        window.location.assign(url);
      }
    } catch (e) {
      pestana?.close();
      setPagando(false);
      if (e instanceof BolsaRepetidaError) { onRepetidas(e.repetidas); return; }
      onPrecioViejo();
      setError(e instanceof Error ? e.message : 'No pudimos iniciar el pago. Intenta nuevamente.');
    }
  };

  const paso = porElegir.find((o) => o.id === eligiendo);
  if (paso) {
    const otros = faltan.filter((o) => o.id !== paso.id);
    return (
      <div className="tt-pago" role="dialog" aria-modal="true" aria-labelledby="tt-pago-titulo">
        <div className="tt-pago-caja es-elegir">
          <header>
            <button type="button" className="tt-pago-volver" onClick={onVolver}><ArrowLeft size={16} aria-hidden="true" /> Seguir mirando</button>
            {porElegir.length > 1 && <span>{porElegir.indexOf(paso) + 1} de {porElegir.length}</span>}
          </header>
          <ElegirRepuesto key={paso.id} oferta={paso} elegidos={elegidos[paso.id] ?? []} onElegir={(v) => { setError(''); setElegidos((e) => ({ ...e, [paso.id]: v })); }}>
            <dl className="eu-total">
              {bolsa.map((o) => <div key={o.id}><dt>{o.titulo}</dt><dd>{bolsa.length > 1 ? dinero(o.precio) : o.periodo}</dd></div>)}
              <div><dt>Total</dt><dd>{dinero(total)}</dd></div>
            </dl>
            <button type="button" className="eu-seguir" disabled={leFaltan(paso) > 0} onClick={() => setEligiendo(otros[0]?.id ?? null)}>
              {(paso.cuantos ?? 1) > 1 && leFaltan(paso) > 0 ? `Elige ${leFaltan(paso)} más` : otros.length ? 'Continuar' : 'Continuar al pago'}
            </button>
          </ElegirRepuesto>
        </div>
      </div>
    );
  }

  const campo = (clave: 'razonSocial' | 'giro', nombre: string, maximo: number) => (
    <label>{nombre}<input value={documento[clave]} maxLength={maximo} onChange={(e) => setDocumento((d) => ({ ...d, [clave]: e.target.value }))} /></label>
  );
  return (
    <div className="tt-pago" role="dialog" aria-modal="true" aria-labelledby="tt-pago-titulo">
      <form className="tt-pago-caja" onSubmit={pagar} noValidate>
        <header>
          <button type="button" className="tt-pago-volver" onClick={onVolver} disabled={pagando}><ArrowLeft size={16} aria-hidden="true" /> Seguir mirando</button>
          <h3 id="tt-pago-titulo">Tu compra</h3>
        </header>
        <div className="tt-pago-dice">
          <Repuestin size={44} />
          <p>Pagas seguro con Flow, en otra pestaña. Apenas se confirme el pago, lo comprado se activa y te aviso aquí.</p>
        </div>
        <ul className="tt-pago-lista">
          {bolsa.map((o) => (
            <li key={o.id} style={{ '--tono': o.tono }}>
              <span><b>{o.titulo}</b><small>{o.incluye ? o.incluye.map(tituloDe).join(' · ') : o.zona}</small></span>
              <strong>{dinero(o.precio)}<small>{o.periodo}</small></strong>
              {pideRepuesto(o) && (
                <button type="button" className="tt-pago-elegido" disabled={pagando} onClick={() => { setError(''); setEligiendo(o.id); }}>
                  <span>{elegidos[o.id]?.map((e) => e.titulo).join(' · ')}</span><b><Pencil size={13} aria-hidden="true" /> Cambiar</b>
                </button>
              )}
            </li>
          ))}
        </ul>
        <fieldset className="tt-pago-doc">
          <legend>¿Boleta o factura?</legend>
          <div className="tt-pago-tipos">
            {([['BOLETA', 'Boleta', 'Para ti'], ['FACTURA', 'Factura', 'Usa el IVA como crédito fiscal']] as [TipoDocumento, string, string][]).map(([tipo, nombre, para]) => (
              <label key={tipo} className={documento.tipo === tipo ? 'is-elegido' : ''}>
                <input type="radio" name="tt-documento" value={tipo} checked={documento.tipo === tipo} onChange={() => setDocumento((d) => ({ ...d, tipo }))} />
                <b>{nombre}</b><small>{para}</small>
              </label>
            ))}
          </div>
          {factura && (
            <div className="tt-pago-factura">
              <label>RUT
                <input value={documento.rut} onChange={(e) => setDocumento((d) => ({ ...d, rut: formatRut(e.target.value) }))}
                  onBlur={() => setRutTocado(true)} aria-invalid={rutTocado && !rutValido} placeholder="76.123.456-7" />
              </label>
              {campo('razonSocial', 'Razón social', 180)}
              {campo('giro', 'Giro', 150)}
            </div>
          )}
        </fieldset>
        {error && <p className="tt-pago-error" role="alert">{error}</p>}
        <footer>
          <span><small>Total con IVA</small><b>{dinero(total)}</b></span>
          <button type="submit" className="tt-pagar" disabled={pagando}><Lock size={17} aria-hidden="true" /> {pagando ? 'Abriendo Flow…' : `Pagar ${dinero(total)}`}</button>
        </footer>
        <p className="tt-pago-seguro"><ShieldCheck size={14} aria-hidden="true" /> No guardamos los datos de tu tarjeta: los ingresas en Flow.</p>
      </form>
    </div>
  );
}
