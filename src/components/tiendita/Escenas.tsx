import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, BadgeCheck, Check, Clock, Heart, MapPin, MessagesSquare, Play, Search, ShoppingCart, Star, Store, Truck, UserPlus, Users, Volume2 } from 'lucide-react';
import { porId, type NombreEscena, type Oferta } from './catalogo';
import { IMG, Repuestin, type Yo } from './comun';

/*
 * Las vistas previas de la Tiendita, iguales a las del Market: cada escena es una maqueta de la página real en un «navegador»
 * que se achica hasta caber. La tienda de la cuenta va marcada con «Tú».
 */
const ANCHO = 1080;
const PORTADAS = [`${IMG}/workshop-hero-mechanic.webp`, `${IMG}/portada-panel.webp`, `${IMG}/repuestos_warehouse_bg.jpg`];
const OTRAS = [['Repuestos del Sur', 'Chillán', '#0e8a52'], ['Frenos Alameda', 'Santiago', '#c8141b'], ['Motor Express', 'Las Condes', '#7c3aed']];
type Repuesto = [nombre: string, foto: string, precio: number, antes: number | null];
const REPUESTOS: Repuesto[] = [
  ['Pastillas de freno delanteras', `${IMG}/pastillas-freno.png`, 24990, 32990],
  ['Kit de embrague completo', `${IMG}/kit-embragues.png`, 89990, 104990],
  ['Amortiguador trasero', `${IMG}/amortiguadores.png`, 39990, null],
  ['Filtro de aceite', `${IMG}/filtro-aceite.png`, 6990, 8990],
];
const nf = (n: number) => n.toLocaleString('es-CL');
const iniciales = (nombre: string) => nombre.split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

function Pantalla({ ruta, children }: { ruta: string; children: ReactNode }) {
  const marco = useRef<HTMLDivElement>(null);
  const hoja = useRef<HTMLDivElement>(null);
  const [{ escala, alto }, setMedida] = useState({ escala: 0.4, alto: 0 });
  useLayoutEffect(() => {
    const medir = () => {
      const s = (marco.current?.clientWidth || ANCHO) / ANCHO;
      setMedida({ escala: s, alto: (hoja.current?.offsetHeight || 0) * s });
    };
    medir();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const obs = new ResizeObserver(medir);
    if (marco.current) obs.observe(marco.current);
    if (hoja.current) obs.observe(hoja.current);
    return () => obs.disconnect();
  }, []);
  return (
    <div className="tt-pantalla">
      <div className="tt-pantalla-barra" aria-hidden="true"><i /><i /><i /><span>repuestop.cl{ruta}</span></div>
      <div className="tt-pantalla-marco" ref={marco} style={{ height: alto || undefined }}>
        <div className="tt-pantalla-hoja" ref={hoja} style={{ width: ANCHO, transform: `scale(${escala})`, background: '#f4f7fc' }} inert>{children}</div>
      </div>
    </div>
  );
}

function Cabecera({ activa }: { activa?: string }) {
  return (
    <div className="tm-cabecera">
      <div className="tm-cabecera-fila">
        <img src={`${IMG}/repuestop_horizontal_logo.png`} alt="" />
        <span className="tm-buscar"><span>Ingresa el nombre del repuesto o código OEM</span><b><Search size={16} /> Buscar repuestos</b></span>
        <span className="tm-cuenta"><Users size={18} /> Mi cuenta</span>
        <span className="tm-cuenta"><ShoppingCart size={18} /> Carrito</span>
      </div>
      <nav>
        {['Catálogo de repuestos', 'Encargar repuesto', 'Casas de repuestos', 'Fallas automotrices', 'Servicios automotrices', 'Comunidad'].map((t) => (
          <span key={t} className={t === activa ? 'is-activa' : ''}>{t}</span>
        ))}
      </nav>
    </div>
  );
}

/** El cartel que marca a la tienda de la cuenta. */
const Tu = ({ texto = '¡Tú aquí!' }: { texto?: string }) => <span className="tm-tu"><Repuestin size={30} /> {texto}</span>;

const Cara = ({ nombre, color = '#0F4EC2', foto, tamano = 44 }: { nombre: string; color?: string; foto?: string | null; tamano?: number }) => (
  <span className="tm-cara" style={{ width: tamano, height: tamano, background: color }}>{foto ? <img src={foto} alt="" /> : iniciales(nombre)}</span>
);

function TarjetaTienda({ nombre, comuna, color, foto, portada, mia = false, nota, opiniones }: {
  nombre: string; comuna: string; color?: string; foto?: string | null; portada: string; mia?: boolean; nota: string; opiniones: number;
}) {
  return (
    <article className="hb-store-card">
      <div className="hb-store-portada"><img src={portada} alt="" />{mia && <span className="hb-store-tag">Promocionada</span>}</div>
      <div className="hb-store-top">
        <span className="hb-store-avatar" style={{ background: color }}>{foto ? <img src={foto} alt="" /> : <b>{iniciales(nombre)}</b>}</span>
        <span className="hb-store-name"><strong><span>{nombre}</span><BadgeCheck size={16} /></strong></span>
      </div>
      <span className="hb-store-rating"><Star size={13} fill="currentColor" /> {nota} <em>({opiniones} opiniones)</em></span>
      <span className="hb-store-line"><MapPin size={14} /> {comuna}</span>
      <span className="hb-store-line"><Clock size={14} /> Lun a Vie 09:00 a 18:00</span>
      <span className="hb-store-chips"><span>Toyota</span>{mia && <span>Hyundai</span>}</span>
      {mia && <span className="hb-store-line"><Check size={14} className="is-ok" /> Responde en minutos</span>}
      <span className="hb-btn is-suyo">Ver tienda <ArrowRight size={14} /></span>
    </article>
  );
}

function HomePerfil({ yo }: { yo: Yo }) {
  return (
    <Pantalla ruta="/">
      <Cabecera />
      <div className="tm-pagina">
        <section className="hb-vitrina is-tiendas tm-vitrina">
          <div className="hb-vitrina-panel">
            <span className="hb-vitrina-icono"><Store size={30} /></span>
            <h2>Casas de repuestos <em>en las que puedes confiar</em></h2>
            <ul><li><BadgeCheck size={17} /> Documentos revisados</li><li><BadgeCheck size={17} /> Pagas protegido</li></ul>
            <span className="hb-btn is-sol">Ver todos <ArrowRight size={19} /></span>
          </div>
          <div className="hb-carrusel"><div className="hb-carrusel-fila">
            <div className="tm-tuyo"><Tu /><TarjetaTienda mia nombre={yo.nombre} comuna={yo.comuna} foto={yo.foto} portada={yo.portada} nota="4.9" opiniones={128} /></div>
            {OTRAS.map(([nombre, comuna, color], i) => <TarjetaTienda key={nombre} nombre={nombre} comuna={comuna} color={color} portada={PORTADAS[i]} nota={`4.${6 - i * 2}`} opiniones={90 - i * 20} />)}
          </div></div>
        </section>
      </div>
    </Pantalla>
  );
}

function Publicacion({ nombre, color, texto, foto }: { nombre: string; color: string; texto: string; foto?: string }) {
  return (
    <article className="tm-post">
      <header><Cara nombre={nombre} color={color} /><span><b>{nombre}</b><small>hace 2 h · Consulta</small></span></header>
      <p>{texto}</p>
      {foto && <img src={foto} alt="" />}
      <footer><span><Heart size={15} /> 24</span><span><MessagesSquare size={15} /> 8 respuestas</span></footer>
    </article>
  );
}

function CajaLado({ yo }: { yo: Yo }) {
  return (
    <section className="tm-caja">
      <h3><Store size={18} /> Promocionada</h3>
      <ul>
        <li className="tm-tuyo-fila"><Tu texto="Tú" /><Cara nombre={yo.nombre} foto={yo.foto} /><span><b>{yo.nombre}</b><small>Casa de repuestos · {yo.comuna}</small></span><em>Promocionado</em></li>
        {OTRAS.map(([n, c, color]) => <li key={n}><Cara nombre={n} color={color} /><span><b>{n}</b><small>Casa de repuestos · {c}</small></span><UserPlus size={18} /></li>)}
      </ul>
    </section>
  );
}

function Comunidad({ yo }: { yo: Yo }) {
  return (
    <Pantalla ruta="/comunidad">
      <Cabecera activa="Comunidad" />
      <div className="tm-pagina tm-tres">
        <aside className="tm-caja tm-menu"><h3>Comunidad</h3>{['Recientes', 'Siguiendo', 'Mis publicaciones', 'Concursos'].map((t, i) => <span key={t} className={i === 0 ? 'is-activa' : ''}>{t}</span>)}</aside>
        <div className="tm-feed">
          <Publicacion nombre="Camila R." color="#7c3aed" texto="Mi Yaris 2017 hace un ruido al frenar. ¿Pastillas o discos?" foto={`${IMG}/discos.png`} />
          <Publicacion nombre="Pedro M." color="#0e8a52" texto="¿Alguien sabe dónde encontrar el filtro de cabina del Tucson?" />
        </div>
        <aside><CajaLado yo={yo} /><section className="tm-caja"><h3>Más comentados</h3><p className="tm-gris" /><p className="tm-gris" /></section></aside>
      </div>
    </Pantalla>
  );
}

function Personas({ yo }: { yo: Yo }) {
  const gente = [['Camila R.', '#7c3aed'], ['Pedro M.', '#0e8a52'], ['Andrés P.', '#ff8a1f'], ['Valentina S.', '#c8141b'], ['Jorge L.', '#0ea5e9'], ['Rocío T.', '#0F4EC2']];
  return (
    <Pantalla ruta="/comunidad/personas">
      <Cabecera activa="Comunidad" />
      <div className="tm-pagina">
        <section className="tm-heroe-personas"><h2>Encuentra a quien tiene un auto como el tuyo</h2><span className="tm-campo"><Search size={18} /> Toyota Yaris</span></section>
        <div className="tm-dos">
          <div className="tm-personas">{gente.map(([n, c]) => <article key={n}><Cara nombre={n} color={c} tamano={64} /><b>{n}</b><small>12 publicaciones</small><span>Seguir</span></article>)}</div>
          <aside><CajaLado yo={yo} /></aside>
        </div>
      </div>
    </Pantalla>
  );
}

function Directorio({ yo }: { yo: Yo }) {
  return (
    <Pantalla ruta="/tiendas">
      <Cabecera activa="Casas de repuestos" />
      <div className="tm-pagina">
        <section className="tm-heroe-dir" style={{ backgroundImage: `linear-gradient(90deg,#06307Aee,#0F4EC288), url(${IMG}/repuestos_warehouse_bg.jpg)` }}>
          <h2>Casas de repuestos verificadas</h2><p>Compara, revisa opiniones y contacta.</p>
        </section>
        <div className="tm-dir">
          <aside className="tm-caja tm-filtros"><h3>Filtros</h3>{['Región', 'Comuna', 'Marcas', 'Envío'].map((f) => <span key={f}>{f}</span>)}</aside>
          <div className="tm-dir-lista">
            <article className="tm-dir-item is-tuyo"><Tu /><div style={{ backgroundImage: `url("${yo.portada}")` }}><em>★ Promocionado</em></div><Cara nombre={yo.nombre} foto={yo.foto} tamano={52} /><b>{yo.nombre}</b><small><MapPin size={13} /> {yo.comuna}</small><small><Star size={13} fill="#f2a000" color="#f2a000" /> 4,9 · 128 opiniones</small><span>Ver perfil <ArrowRight size={14} /></span></article>
            {OTRAS.map(([n, c, color], i) => (
              <article key={n} className="tm-dir-item"><div style={{ backgroundImage: `url(${PORTADAS[i]})` }} /><Cara nombre={n} color={color} tamano={52} /><b>{n}</b><small><MapPin size={13} /> {c}</small><small><Star size={13} /> 4,{6 - i} · {80 - i * 15} opiniones</small><span>Ver perfil <ArrowRight size={14} /></span></article>
            ))}
          </div>
        </div>
      </div>
    </Pantalla>
  );
}

function TarjetaRepuesto({ yo, datos: [titulo, foto, precio, antes], etiqueta, tuyo = false }: { yo: Yo; datos: Repuesto; etiqueta?: [string, string]; tuyo?: boolean }) {
  const tarjeta = (
    <article className="hb-part">
      <div className="hb-part-media">
        {tuyo && <img className="tm-sello" src={`${IMG}/sello-promocionado.png`} alt="" />}
        {etiqueta && <span className={`hb-part-badge is-${etiqueta[1]}`}>{etiqueta[0]}</span>}
        <span className="hb-part-fav"><Heart size={20} /></span>
        <img src={foto} alt="" />
      </div>
      <div className="hb-part-body">
        <h3>{titulo}</h3>
        <p className="hb-part-sub">Toyota · Hyundai · Kia</p>
        <div className="hb-part-store"><span className="hb-part-store-dot"><Store size={11} /></span><strong>{tuyo ? yo.nombre : 'Repuestos del Sur'}</strong><BadgeCheck size={15} /></div>
        <div className="hb-part-rating"><Star size={13} fill="currentColor" /> <b>4.9</b> <span>({tuyo ? 312 : 18} ventas)</span></div>
        <div className="hb-part-ship"><Truck size={14} /> Envío a todo Chile</div>
        <div className="hb-part-price"><strong>${nf(precio)} CLP</strong>{antes && <del>${nf(antes)} CLP</del>}</div>
        <span className="hb-part-buy"><ShoppingCart size={16} /> Comprar ahora</span>
      </div>
    </article>
  );
  return tuyo ? <div className="tm-tuyo-card"><Tu />{tarjeta}</div> : tarjeta;
}

function RepuestoHome({ yo }: { yo: Yo }) {
  return (
    <Pantalla ruta="/">
      <Cabecera />
      <div className="tm-pagina">
        <section className="hb-offers tm-ofertas">
          <div className="hb-offers-lado">
            <h2>Las mejores ofertas <em>en repuestos</em></h2>
            <div className="hb-dice"><Repuestin size={84} /><p>Elegí estos para ti. Pasa por uno y te cuento.</p></div>
          </div>
          <div className="hb-offers-grid">
            <TarjetaRepuesto yo={yo} datos={REPUESTOS[0]} tuyo />
            <TarjetaRepuesto yo={yo} datos={REPUESTOS[1]} etiqueta={['-15%', 'discount']} />
            <TarjetaRepuesto yo={yo} datos={REPUESTOS[2]} etiqueta={['Nuevo', 'offer']} />
          </div>
        </section>
      </div>
    </Pantalla>
  );
}

function RepuestoTop({ yo }: { yo: Yo }) {
  return (
    <Pantalla ruta="/catalogo?q=frenos">
      <Cabecera activa="Catálogo de repuestos" />
      <div className="tm-pagina">
        <h2 className="tm-titulo">Resultados para «frenos» <small>248 repuestos</small></h2>
        <div className="tm-catalogo">{REPUESTOS.map((r, i) => <TarjetaRepuesto key={r[0]} yo={yo} datos={r} tuyo={i === 0} />)}</div>
      </div>
    </Pantalla>
  );
}

/** Un reel: video vertical que se reproduce solo (portada con movimiento, textos y barra de avance). */
function Reel({ nombre, foto, portada, apagado = false }: { nombre: string; foto?: string | null; portada: string; apagado?: boolean }) {
  return (
    <div className={`tm-reel ${apagado ? 'is-apagado' : 'is-grande'}`}>
      <div className="tm-reel-video" style={{ backgroundImage: `url("${portada}")` }} />
      <div className="tm-reel-velo" />
      <span className="tm-reel-avance"><i /></span>
      {apagado ? <span className="tm-reel-play"><Play size={22} fill="#fff" /></span> : (
        <>
          <div className="tm-reel-frases">{['Frenos con 20% OFF', 'Envío a todo Chile', 'Stock real, hoy'].map((f, i) => <b key={f} style={{ '--i': i }}>{f}</b>)}</div>
          <span className="tm-reel-sonido"><Volume2 size={16} /></span>
        </>
      )}
      <div className="tm-reel-pie"><Cara nombre={nombre} foto={foto} tamano={30} /><b>{nombre}</b>{!apagado && <span>Ver perfil</span>}</div>
    </div>
  );
}

function ReelPerfil({ yo }: { yo: Yo }) {
  return (
    <Pantalla ruta="/tiendas/tu-tienda">
      <Cabecera />
      <div className="tm-pagina">
        <section className="tm-perfil" style={{ backgroundImage: `linear-gradient(0deg,#0b1736cc,#0b173600 70%), url("${yo.portada}")` }}>
          <Cara nombre={yo.nombre} foto={yo.foto} tamano={96} />
          <div><h2>{yo.nombre} <BadgeCheck size={22} /></h2><p>Casa de repuestos · {yo.comuna} · ★ 4,9 (128)</p></div>
          <span className="tm-boton">Seguir</span>
        </section>
        <nav className="tm-pestanas"><span className="is-activa">Inicio</span><span>Repuestos</span><span>Opiniones</span><span>Sobre</span></nav>
        <div className="tm-reel-zona">
          <div className="tm-tuyo"><Tu texto="Tu reel" /><Reel nombre={yo.nombre} foto={yo.foto} portada={yo.portada} /></div>
          <div className="tm-reel-texto"><h3>Conoce {yo.nombre}</h3><p className="tm-gris" /><p className="tm-gris is-corta" /><p className="tm-gris" /><span className="tm-boton">Ver más <ArrowRight size={16} /></span></div>
        </div>
      </div>
    </Pantalla>
  );
}

function ReelHome({ yo }: { yo: Yo }) {
  const otros = [['Frenos Alameda', PORTADAS[2]], ['Taller Los Andes', PORTADAS[0]], ['Autos Pacífico', PORTADAS[1]], ['Motor Express', PORTADAS[2]]];
  return (
    <Pantalla ruta="/">
      <Cabecera />
      <div className="tm-pagina">
        <section className="tm-reels-home">
          <h2><Play size={22} fill="currentColor" /> Reels <em>de la comunidad</em></h2>
          <div className="tm-reels-fila">
            <div className="tm-tuyo"><Tu texto="Tu reel" /><Reel nombre={yo.nombre} foto={yo.foto} portada={yo.portada} /></div>
            {otros.map(([n, f]) => <Reel key={n} nombre={n} portada={f} apagado />)}
          </div>
        </section>
      </div>
    </Pantalla>
  );
}

/** Un extra del plan: el cupo crece ante los ojos. */
function Extra({ titulo, medida: [nombre, antes, despues] }: { titulo: string; medida: [string, number, number] }) {
  const [lleno, setLleno] = useState(false);
  useEffect(() => { const t = setTimeout(() => setLleno(true), 500); return () => clearTimeout(t); }, []);
  const base = (antes / despues) * 100;
  return (
    <div className="tm-extra">
      <div className="tm-extra-cabeza"><Repuestin size={52} /><p><b>¡Agrandado!</b> Tu plan sigue igual y sumas {titulo.replace('+', '')}.</p></div>
      <div className="tm-extra-medida">
        <span>{nombre}</span>
        <div className="tm-extra-barra"><i style={{ width: `${base}%` }} /><i className={`is-extra ${lleno ? 'is-lleno' : ''}`} style={{ left: `${base}%`, width: lleno ? `${100 - base}%` : 0 }} /></div>
        <div className="tm-extra-cifras"><span>Por ejemplo, con un plan de <b>{nf(antes)}</b></span><strong className={lleno ? 'is-lleno' : ''}>{nf(despues)}</strong></div>
      </div>
      <ul className="tm-extra-pasos"><li><b>1</b> Lo agregas aquí</li><li><b>2</b> Se suma a tu cuenta apenas se confirma el pago</li><li><b>3</b> Dura 30 días y lo sumas de nuevo cuando quieras</li></ul>
    </div>
  );
}

const ESCENAS: Partial<Record<NombreEscena, (p: { yo: Yo }) => ReactNode>> = {
  'home-perfil': HomePerfil, comunidad: Comunidad, personas: Personas, directorio: Directorio,
  'repuesto-home': RepuestoHome, 'repuesto-top': RepuestoTop, 'reel-perfil': ReelPerfil, 'reel-home': ReelHome,
};

/** La escena de una oferta. Un pack pasa por cada cosa que trae. */
export function Escena({ oferta, yo, paso = 0 }: { oferta: Oferta; yo: Yo; paso?: number }) {
  const actual = (oferta.incluye && porId(oferta.incluye[paso])) || oferta;
  if (actual.medida) return <Extra key={actual.id} titulo={actual.titulo} medida={actual.medida} />;
  const Vista = ESCENAS[actual.escena];
  return Vista ? <div className="tm-entra" key={actual.id}><Vista yo={yo} /></div> : null;
}
