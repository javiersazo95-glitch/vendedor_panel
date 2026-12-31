import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { LogOut, History, UploadCloud, Database, Menu, X, Info, Crown, Grid2X2, List, CheckCircle2, PanelLeftClose, PanelLeftOpen, PlayCircle } from 'lucide-react';
import { VideoTutorialModal } from './VideoTutorialModal';
import type { Product } from '../db';
import logoImg from '../assets/logo.png';
import { getAllProducts, deleteProduct, addProduct, updateProduct, pauseProduct, resumeProduct, getProductTopSummary, getWalletBalance, getSellerProfileImage, setProductTop, type ProductTopSummary } from '../db';
import { KPIs } from './KPIs';
import { AvisoPlanTienda } from './AvisoPlanTienda';
import { Filters } from './Filters';
import { InventoryTable } from './InventoryTable';
import { InventoryGrid } from './InventoryGrid';
import { ManualUpload } from './ManualUpload';
import { CargaInventario } from './CargaInventario';
import { TopModal } from './TopModal';
import { WalletModal } from './WalletModal';
import { RepuestopCoin } from './RepuestopCoin';
import { ordenarInventario, type OrdenInventario } from '../utils/inventoryOrder';
import type { GuardiaSalida } from '../utils/guardiaSalida';
import { DialogoGuardarCambios } from './DialogoGuardarCambios';
import { BotonSoporte } from './soporte/BotonSoporte';
import { founderBadgeLabel, founderDaysLeft, founderTooltip } from '../utils/founderBenefit';
import { useFlag } from '../remoteConfig/hooks';
import { useModoInvitado } from '../utils/modoInvitado';

interface DashboardProps {
  userEmail: string;
  userRole: string;
  /** Marcha blanca vigente (0 %): manda en las calculadoras. */
  founder: boolean;
  /** Distintivo Fundador (corona): no vence. */
  founderBadge: boolean;
  /** Fin de la marcha blanca Fundador (ISO-8601); null si el backend no la informa. */
  founderUntil: string | null;
  onLogout: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ userEmail, userRole, founder, founderBadge, founderUntil, onLogout }) => {
  const [products, setProducts] = useState<Product[]>([]);
  // Visibilidad desde el Mantenedor común (`panel.nav.*` para el menú, `panel.*` para los extras).
  // Sin bootstrap todo vale `true` y el panel se ve como siempre.
  const navInventario = useFlag('panel.nav.inventario');
  const navCargar = useFlag('panel.nav.cargar');
  const navHistorial = useFlag('panel.nav.historial');
  const navVideoTutorial = useFlag('panel.nav.video-tutorial');
  // Acceso asistido: soporte entra como invitado; no ve monedero, Top, chat de soporte ni cierra la sesion del vendedor.
  const invitado = useModoInvitado();
  const conMonedero = useFlag('panel.monedero') && !invitado.activo;
  const conProductoTop = useFlag('panel.producto-top') && !invitado.activo;
  const conSoporteChat = useFlag('panel.soporte-chat') && !invitado.activo;
  // 19-oct: video tutorial para tiendas (menu lateral).
  const [videoTutorialOpen, setVideoTutorialOpen] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<'inventory' | 'bulk'>('inventory');
  // Sidebar is a fixed 280px column with no responsive behavior before this
  // fix: on tablet/mobile viewports it covered most of the screen and left no
  // usable space for the inventory table (UX-SRC-001). Below 992px it now
  // renders as an off-canvas drawer toggled by this state.
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  /** Cuántos productos actualizó la última carga Express limpia, para avisarlo en el inventario. */
  const [expressCargados, setExpressCargados] = useState<number | null>(null);
  /**
   * Fase 8: "Cargar inventario" abre la pregunta "¿Qué tienes?"; "Historial de cargas" (y el
   * "Ver detalle" del aviso) abre el historial. La clave vuelve a la pregunta cada vez que se
   * entra por el menú, aunque ya se estuviera dentro de un camino.
   */
  const [cargaVista, setCargaVista] = useState<'elegir' | 'historial'>('elegir');
  const [cargaKey, setCargaKey] = useState(0);
  /** Mientras se revisa, publica o suben fotos, el menú no deja salir (se perdería el avance). */
  const [cargaOcupada, setCargaOcupada] = useState(false);
  const [inventoryView, setInventoryView] = useState<'table' | 'grid'>('table');
  /** Ultima semana de marcha blanca Fundador: el badge sube un poco el tono. */
  const founderEnding = useMemo(() => {
    if (!founder) return false;
    const { daysLeft, endsAt, isExpired } = founderDaysLeft(founderUntil);
    return endsAt !== null && !isExpired && daysLeft <= 7;
  }, [founder, founderUntil]);
  /**
   * La pantalla con trabajo sin guardar ("Mi propio Excel") registra acá su guardia: antes de
   * cambiar de vista se le pregunta si hay cambios pendientes y, si los hay, se avisa.
   */
  const guardiaRef = useRef<GuardiaSalida | null>(null);
  const [salidaPendiente, setSalidaPendiente] = useState<(() => void) | null>(null);
  const registrarGuardia = useCallback((guardia: GuardiaSalida | null) => { guardiaRef.current = guardia; }, []);
  const solicitarSalida = (accion: () => void) => {
    if (guardiaRef.current?.hayCambiosSinGuardar()) setSalidaPendiente(() => accion);
    else accion();
  };
  /** La etapa 3 de "Mi propio Excel" pide todo el ancho: el menú se pliega y un botón lo muestra. */
  const [anchoCompleto, setAnchoCompleto] = useState(false);
  const [menuEnAncho, setMenuEnAncho] = useState(false);
  const cambiarAnchoCompleto = useCallback((activo: boolean) => {
    setAnchoCompleto(activo);
    if (activo) setMenuEnAncho(false);
  }, []);
  const menuPlegado = anchoCompleto && !menuEnAncho;
  const [inventoryOrder, setInventoryOrder] = useState<OrdenInventario>('recomendado');
  const [walletOpen, setWalletOpen] = useState(false);
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletLoading, setWalletLoading] = useState(false);
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [profileImageFailed, setProfileImageFailed] = useState(false);
  /** Cómo volvió el vendedor de Flow, si es que volvió de Flow. */
  const [rechargeReturn, setRechargeReturn] = useState<'exitosa' | 'pendiente' | 'rechazada' | null>(null);
  const [topProduct, setTopProduct] = useState<Product | null>(null);
  const [topSummary, setTopSummary] = useState<ProductTopSummary | null>(null);
  const [topLoading, setTopLoading] = useState(false);
  const [topSaving, setTopSaving] = useState(false);
  const [topError, setTopError] = useState<string | null>(null);

  // Modals visibility state
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [partBrandFilter, setPartBrandFilter] = useState('');
  const [vehicleBrandFilter, setVehicleBrandFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');

  // 1. Initialise and load products
  const fetchProducts = async () => {
    setError(null);
    try {
      const list = await getAllProducts();
      const activeList = list.filter((p) => p.activo !== false);
      setProducts(activeList);
      
      // Determine last update timestamp based on product edits
      const times = activeList.map((p) => p.lastUpdated).filter(Boolean) as string[];
      if (times.length > 0) {
        const sorted = times.sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
        setLastUpdated(sorted[0]);
      } else {
        setLastUpdated(null);
      }
    } catch (err: unknown) {
      console.error('Error fetching inventory products:', err);
      setError(err instanceof Error ? err.message : 'Error al obtener el inventario desde el servidor.');
    }
  };

  const refreshWallet = async () => {
    setWalletLoading(true);
    try { const result = await getWalletBalance(); setWalletBalance(result.saldo); }
    catch { /* The Top summary still provides the authoritative balance when available. */ }
    finally { setWalletLoading(false); }
  };

  /**
   * Cupos, costo y máximo de productos Top. El monedero los necesita para decir cuántos Top
   * quedan y cuánto cuesta el próximo, no solo el modal de la estrella.
   */
  const refreshTopSummary = async () => {
    try { const summary = await getProductTopSummary(); setTopSummary(summary); setWalletBalance(summary.saldoMonedas); }
    catch { /* Sin resumen el monedero usa los valores por defecto y el saldo que ya tiene. */ }
  };

  useEffect(() => {
    document.documentElement.removeAttribute('data-theme');
    localStorage.removeItem('theme');
    // Standard fetch-on-mount: fetchProducts() only calls setState after its
    // internal awaits resolve, never synchronously in this effect body. The
    // lint rule can't see through the async call, so this is a deliberate,
    // reviewed exception rather than unnoticed debt (QA-SRC-002).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchProducts();
    // El saldo es global de la cuenta y debe cargarse igual que el inventario;
    // antes el encabezado quedaba en el valor inicial (0) hasta abrir el popup.
    void refreshWallet();
    void getSellerProfileImage().then((url) => setProfileImageUrl(url));
  }, []);

  /**
   * El regreso desde Flow.
   *
   * El backend termina el pago en una página puente que manda de vuelta acá con `?recarga=`
   * (`PagoController.paginaPuenteRecarga`). Es un parámetro propio y no el `status=success` del
   * pago de un pedido, justamente para que volver de otra cosa no abra el monedero.
   *
   * El parámetro se limpia de la URL apenas se lee: si queda puesto, recargar la página vuelve a
   * celebrar una recarga que ya se celebró.
   */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const recarga = params.get('recarga');
    if (recarga !== 'exitosa' && recarga !== 'pendiente' && recarga !== 'rechazada') return;
    params.delete('recarga');
    const query = params.toString();
    window.history.replaceState({}, '', window.location.pathname + (query ? `?${query}` : ''));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRechargeReturn(recarga);
    setWalletOpen(true);
    // Se releen las dos cosas: el saldo lo movió el webhook, y el resumen de Top lleva su propia
    // copia del saldo que si no queda vieja.
    void refreshWallet();
    void refreshTopSummary();
  }, []);

  const openWallet = () => { setWalletOpen(true); void refreshWallet(); void refreshTopSummary(); };

  const openTop = (product: Product) => {
    // Producto Top apagado desde el Mantenedor: el botón de la fila no abre nada.
    if (!conProductoTop) return;
    setTopProduct(product); setTopError(null); setTopLoading(true);
    void getProductTopSummary().then((summary) => { setTopSummary(summary); setWalletBalance(summary.saldoMonedas); })
      .catch((err: unknown) => setTopError(err instanceof Error ? err.message : 'No se pudo consultar productos Top.'))
      .finally(() => setTopLoading(false));
  };

  const handleTopConfirm = async (renew: boolean) => {
    if (!topProduct) return;
    setTopSaving(true); setTopError(null);
    try {
      await setProductTop(topProduct.id, renew);
      setTopProduct(null);
      await Promise.all([fetchProducts(), refreshWallet()]);
    } catch (err) { setTopError(err instanceof Error ? err.message : 'No se pudo actualizar el producto Top.'); }
    finally { setTopSaving(false); }
  };

  // 4. Product actions
  const handleDeleteProduct = async (id: string) => {
    try {
      await deleteProduct(id);
      await fetchProducts();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Error al eliminar producto.');
    }
  };

  const handleTogglePauseProduct = async (product: Product) => {
    try {
      if (product.pausado) {
        await resumeProduct(product.id);
      } else {
        await pauseProduct(product.id);
      }
      await fetchProducts();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Error al actualizar la publicación.');
    }
  };

  const handleSaveProduct = async (
    productData: Omit<Product, 'id' | 'lastUpdated'> & { id?: string },
    imageFiles?: File[] | null
  ) => {
    if (productData.id) {
      // Edit mode
      await updateProduct(productData as Product, imageFiles);
    } else {
      // Create mode
      await addProduct(productData, imageFiles);
    }
    await fetchProducts();
  };

  const handleQuickUpdateProduct = async (
    product: Product,
    updates: { price?: number; stock?: number }
  ) => {
    const updatedProduct: Product = {
      ...product,
      price: updates.price !== undefined ? updates.price : product.price,
      stock: updates.stock !== undefined ? updates.stock : product.stock,
    };
    await updateProduct(updatedProduct);
    await fetchProducts();
  };

  const handleOpenEditModal = (product: Product) => {
    setEditingProduct(product);
    setIsManualOpen(true);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setCategoryFilter('');
    setPartBrandFilter('');
    setVehicleBrandFilter('');
    setYearFilter('');
  };

  // 5. Client-side filtering logic
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      !searchQuery ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.oem && p.oem.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesCategory = !categoryFilter || p.category === categoryFilter;
    const matchesPartBrand = !partBrandFilter || p.partBrand === partBrandFilter;
    const matchesVehicleBrand = !vehicleBrandFilter || p.vehicleBrand === vehicleBrandFilter;
    const matchesYear = !yearFilter || String(p.vehicleYear) === yearFilter;

    return matchesSearch && matchesCategory && matchesPartBrand && matchesVehicleBrand && matchesYear;
  });

  /**
   * El orden de la lista.
   *
   * Antes no había ninguno: se mostraba el orden en que el backend devolvía los productos
   * (`updatedAt DESC`), o sea arriba quedaba lo último que el vendedor tocó. El orden recomendado
   * pone adelante lo que cuesta plata -- los Top, primero el vencido y después el que está por
   * vencer -- y lo que no se puede vender. Las reglas viven en `utils/inventoryOrder.ts`.
   */
  const { productos: sortedProducts, grupos: inventoryGroups } = useMemo(
    () => ordenarInventario(filteredProducts, inventoryOrder),
    // `filteredProducts` se recalcula en cada render, así que las dependencias son lo que de
    // verdad lo determina; con el array mismo, el memo no serviría de nada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, searchQuery, categoryFilter, partBrandFilter, vehicleBrandFilter, yearFilter, inventoryOrder],
  );

  const closeSidebarOnMobile = () => setIsSidebarOpen(false);

  return (
    <div className="app-container">
      {isSidebarOpen && <div className="sidebar-backdrop" onClick={closeSidebarOnMobile} />}

      {/* Sidebar Navigation */}
      <aside className={`sidebar ${isSidebarOpen ? 'sidebar-open' : ''} ${menuPlegado ? 'sidebar-plegada' : ''}`}>
        <div className="logo-container" style={{ margin: '0.5rem 0 2.5rem 0', justifyContent: 'center' }}>
          <img
            src={logoImg}
            alt="RepuesTop"
            style={{
              height: '75px',
              width: 'auto',
              objectFit: 'contain'
            }}
            className="logo-sidebar-img"
          />
        </div>

        <nav className="nav-links">
          {navInventario && (
            <button
              className={`nav-item ${activeView === 'inventory' ? 'active' : ''}`}
              onClick={() => solicitarSalida(() => { setActiveView('inventory'); closeSidebarOnMobile(); })}
              disabled={cargaOcupada}
            >
              <Database size={18} />
              Inventario
            </button>
          )}

          {navCargar && (
            <button
              className={`nav-item ${activeView === 'bulk' && cargaVista === 'elegir' ? 'active' : ''}`}
              onClick={() => solicitarSalida(() => { setCargaVista('elegir'); setCargaKey((k) => k + 1); setExpressCargados(null); setActiveView('bulk'); closeSidebarOnMobile(); })}
              disabled={cargaOcupada}
            >
              <UploadCloud size={18} />
              Cargar inventario
            </button>
          )}

          {navHistorial && (
            <button
              className={`nav-item ${activeView === 'bulk' && cargaVista === 'historial' ? 'active' : ''}`}
              onClick={() => solicitarSalida(() => { setCargaVista('historial'); setCargaKey((k) => k + 1); setActiveView('bulk'); closeSidebarOnMobile(); })}
              disabled={cargaOcupada}
            >
              <History size={18} />
              Historial de cargas
            </button>
          )}

          {navVideoTutorial && (
            <button
              className="nav-item"
              onClick={() => { setVideoTutorialOpen(true); closeSidebarOnMobile(); }}
            >
              <PlayCircle size={18} />
              Video tutorial
            </button>
          )}
          {cargaOcupada && (
            <p className="nav-ocupado" role="status">Espera a que termine la carga para cambiar de pantalla.</p>
          )}
        </nav>

        <div className="sidebar-footer">


          {/* El invitado sale por la barra de arriba ("Salir"), que termina su acceso y avisa al vendedor. */}
          {!invitado.activo && (
            <button className="nav-item" onClick={() => solicitarSalida(onLogout)} style={{ color: 'hsl(var(--danger))' }}>
              <LogOut size={18} />
              Cerrar Sesión
            </button>
          )}
        </div>
      </aside>

      {/* Main Panel Content Area */}
      {anchoCompleto && activeView === 'bulk' && (
        <button
          type="button"
          className={`menu-ancho-toggle ${menuEnAncho ? 'con-menu' : ''}`}
          onClick={() => setMenuEnAncho((v) => !v)}
          aria-label={menuEnAncho ? 'Ocultar el menú para ver la tabla completa' : 'Mostrar el menú'}
          title={menuEnAncho ? 'Ocultar menú' : 'Mostrar menú'}
        >
          {menuEnAncho ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
        </button>
      )}

      <main className={`main-content ${activeView === 'bulk' ? 'main-content-bulk' : ''} ${menuPlegado ? 'contenido-ancho' : ''}`}>
        {/* Top Header Navigation */}
        <header className="top-header">
          <div className="header-title-section" style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <button
              type="button"
              className="mobile-menu-toggle"
              onClick={() => setIsSidebarOpen((open) => !open)}
              aria-label={isSidebarOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
              aria-expanded={isSidebarOpen}
            >
              {isSidebarOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <div>
              <h1>Panel de gestión masiva del vendedor</h1>
              <p>{activeView === 'bulk'
                ? 'Publica y actualiza cientos de repuestos a la vez desde una sola plantilla.'
                : 'Administra todo tu inventario y realiza cargas masivas. Cada cambio se sincroniza al instante con la plataforma web y la app móvil.'}</p>
            </div>
          </div>

          <div className="header-actions">
            {conMonedero && (
              <button type="button" className="wallet-header-button" onClick={openWallet} aria-label="Abrir monedero RepuesTop">
                <RepuestopCoin size={42} /><span>{walletLoading ? '…' : walletBalance.toLocaleString('es-CL')}</span><small>monedas</small>
              </button>
            )}
            {/* Profile Avatar Widget */}
            <div className="user-profile">
              <div className="avatar">
                {profileImageUrl && !profileImageFailed
                  ? <img src={profileImageUrl} alt="" referrerPolicy="no-referrer" onError={() => setProfileImageFailed(true)} />
                  : userEmail.charAt(0).toUpperCase()}
              </div>
              <div className="user-info">
                <span className="user-name">{userEmail}</span>
                <span className="user-role">{userRole}</span>
                {founderBadge ? (
                  // Marcha blanca Fundador: 0 % de tarifa de servicio (1 mes, o 2 si postulo hasta el 10-nov). El contador de dias es
                  // sutil, y en la ultima semana (`is-ending`) sube un poco el tono para que no sorprenda.
                  <span className={`founder-badge-web${founderEnding ? ' is-ending' : ''}`}>
                    <Crown size={13} className="founder-crown-icon" /> {founderBadgeLabel(founderUntil)}
                    <button type="button" className="founder-info" aria-label="Información sobre Vendedor Fundador">
                      <Info size={13} /><span className="founder-tooltip">{founderTooltip(founderUntil)}</span>
                    </button>
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </header>

        {/* I10: aprobada sin activar, mensualidad impaga, baja en curso o año sin mensualidad por terminar. */}
        <AvisoPlanTienda />

        {error && (
          <div 
            style={{ 
              background: '#fef2f2', 
              border: '1px solid #fee2e2', 
              borderRadius: '12px', 
              color: '#ef4444', 
              padding: '0.85rem 1.25rem', 
              fontSize: '0.85rem', 
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxShadow: '0 2px 4px rgba(239, 68, 68, 0.05)'
            }}
          >
            <span>{error}</span>
            <button 
              onClick={fetchProducts} 
              className="btn btn-secondary" 
              style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem', height: 'auto' }}
            >
              Reintentar
            </button>
          </div>
        )}

        {expressCargados !== null && activeView === 'inventory' && (
          <div
            style={{
              background: 'var(--success-bg)',
              border: '1px solid hsl(var(--success) / 0.25)',
              borderRadius: '12px',
              color: 'hsl(var(--success))',
              padding: '0.85rem 1.25rem',
              fontSize: '0.85rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              marginBottom: '0.75rem'
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
              Listo: {expressCargados === 1
                ? 'actualizaste el precio y el stock de 1 repuesto.'
                : `actualizaste el precio y el stock de ${expressCargados} repuestos.`} Los ves abajo, en tu inventario.
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.75rem', height: 'auto' }}
                onClick={() => solicitarSalida(() => { setCargaVista('historial'); setCargaKey((k) => k + 1); setActiveView('bulk'); setExpressCargados(null); })}
              >
                Ver detalle
              </button>
              <button
                type="button"
                className="icon-close"
                aria-label="Cerrar aviso de carga"
                onClick={() => setExpressCargados(null)}
              >
                <X size={16} />
              </button>
            </span>
          </div>
        )}

        {activeView === 'bulk' ? (
          <CargaInventario
            key={cargaKey}
            isOpen={activeView === 'bulk'}
            onClose={() => setActiveView('inventory')}
            onUploadSuccess={fetchProducts}
            onExpressSuccess={(cargados) => { setActiveView('inventory'); setExpressCargados(cargados); }}
            onAbrirUnoAUno={() => { setEditingProduct(null); setIsManualOpen(true); }}
            vista={cargaVista}
            onVerHistorial={() => { setCargaVista('historial'); setCargaKey((k) => k + 1); }}
            founder={founder}
            embedded
            onBusyChange={setCargaOcupada}
            onRegistrarGuardia={registrarGuardia}
            onAnchoCompletoChange={cambiarAnchoCompleto}
          />
        ) : (

          <>
            {/* Dashboard Metrics (KPIs) */}
            <KPIs products={products} lastUpdated={lastUpdated} />

            {/* Filters Bar Control */}
            <Filters
              products={products}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              categoryFilter={categoryFilter}
              setCategoryFilter={setCategoryFilter}
              partBrandFilter={partBrandFilter}
              setPartBrandFilter={setPartBrandFilter}
              vehicleBrandFilter={vehicleBrandFilter}
              setVehicleBrandFilter={setVehicleBrandFilter}
              yearFilter={yearFilter}
              setYearFilter={setYearFilter}
              onClearFilters={handleClearFilters}
            />

            <div className="inventory-view-toolbar">
              <div><strong>Vista de inventario</strong><span>{sortedProducts.length.toLocaleString('es-CL')} repuestos encontrados</span></div>
              {/* La salida para el día de la carga masiva: recién subidas 150 filas, lo que el
                  vendedor quiere ver es lo que acaba de subir, no sus productos Top. */}
              <label className="inventory-order-select">
                Ordenar por
                <select value={inventoryOrder} onChange={(event) => setInventoryOrder(event.target.value as OrdenInventario)}>
                  <option value="recomendado">Recomendado</option>
                  <option value="reciente">Última modificación</option>
                </select>
              </label>
              <div className="inventory-view-switch" role="group" aria-label="Cambiar vista de inventario">
                <button type="button" className={inventoryView === 'table' ? 'active' : ''} onClick={() => setInventoryView('table')} aria-pressed={inventoryView === 'table'} title="Vista de tabla"><List size={17} /> Tabla</button>
                <button type="button" className={inventoryView === 'grid' ? 'active' : ''} onClick={() => setInventoryView('grid')} aria-pressed={inventoryView === 'grid'} title="Vista de cuadrícula"><Grid2X2 size={17} /> Cuadrícula</button>
              </div>
            </div>

            {/* Main High Density Inventory Table */}
            {inventoryView === 'table' ? <InventoryTable
              key={`${searchQuery}-${categoryFilter}-${partBrandFilter}-${vehicleBrandFilter}-${yearFilter}-${inventoryOrder}`}
              products={sortedProducts}
              grupos={inventoryGroups}
              onEdit={handleOpenEditModal}
              onDelete={handleDeleteProduct}
              onTogglePause={handleTogglePauseProduct}
              onManageTop={openTop}
              onQuickUpdate={invitado.activo ? undefined : handleQuickUpdateProduct}
            /> : <InventoryGrid
              key={`${searchQuery}-${categoryFilter}-${partBrandFilter}-${vehicleBrandFilter}-${yearFilter}-${inventoryOrder}`}
              products={sortedProducts}
              grupos={inventoryGroups}
              onEdit={handleOpenEditModal}
              onDelete={handleDeleteProduct}
              onTogglePause={handleTogglePauseProduct}
              onManageTop={openTop}
            />}
          </>
        )}
      </main>

      {/* Modals & Slide-overs */}
      <ManualUpload
        isOpen={isManualOpen}
        onClose={() => { setIsManualOpen(false); setEditingProduct(null); }}
        onVerInventario={() => { setIsManualOpen(false); setEditingProduct(null); setActiveView('inventory'); }}
        onSave={handleSaveProduct}
        editProduct={editingProduct}
        founder={founder}
      />
      {conProductoTop && (
        <TopModal product={topProduct} visible={!walletOpen} summary={topSummary} loading={topLoading} saving={topSaving} error={topError} onClose={() => !topSaving && setTopProduct(null)} onConfirm={handleTopConfirm} onRecharge={openWallet} />
      )}
      {salidaPendiente && (
        <DialogoGuardarCambios
          onGuardarYSalir={async () => {
            const ok = (await guardiaRef.current?.guardar()) ?? true;
            if (ok) { const accion = salidaPendiente; setSalidaPendiente(null); accion(); }
            return ok;
          }}
          onSalirSinGuardar={() => { const accion = salidaPendiente; setSalidaPendiente(null); accion(); }}
          onQuedarse={() => setSalidaPendiente(null)}
        />
      )}
      {/* Soporte: en todo el panel, abajo a la derecha. */}
      {conSoporteChat && <BotonSoporte />}
      <VideoTutorialModal isOpen={videoTutorialOpen} onClose={() => setVideoTutorialOpen(false)} />
      {conMonedero && walletOpen && <WalletModal
        balance={walletBalance}
        loading={walletLoading}
        summary={topSummary}
        celebrar={rechargeReturn === 'exitosa'}
        pendiente={rechargeReturn === 'pendiente'}
        rechazada={rechargeReturn === 'rechazada'}
        onCelebracionLista={() => setRechargeReturn(null)}
        onBalance={setWalletBalance}
        onClose={() => { setWalletOpen(false); setRechargeReturn(null); }}
      />}
    </div>
  );
};
