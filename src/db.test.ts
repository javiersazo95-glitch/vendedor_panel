import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getAllProducts, getProductTopSummary, saveProductsBatch, setProductTop, updateProduct } from './db';
import { saveSession, clearSession } from './utils/session';

const baseRow = {
  sku: 'SKU-EXISTING',
  oem: '',
  name: 'Producto existente',
  category: 'Motor',
  partBrand: '',
  vehicleBrand: '',
  vehicleModel: '',
  vehicleYear: 2020,
  vehicleVersion: '',
  price: 1000,
  stock: 1,
  description: '',
  image: '',
};

describe('saveProductsBatch', () => {
  beforeEach(() => {
    saveSession({ email: 'a@a.com', role: 'vendedor', token: 'tok', sellerId: 'seller-1' });
  });

  afterEach(() => {
    clearSession();
    vi.restoreAllMocks();
  });

  it('aborts the whole batch instead of creating duplicates when the existing inventory cannot be verified (ENG-SRC-004)', async () => {
    const fetchMock = vi.fn(() => Promise.reject(new Error('network down')));
    vi.stubGlobal('fetch', fetchMock);

    const result = await saveProductsBatch([baseRow], true);

    // The failed inventory check must not be swallowed: no rows should be
    // reported as saved, and every row must surface an explicit error.
    expect(result.success).toHaveLength(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].error).toMatch(/inventario existente/i);

    // Only the getAllProducts() call should have happened — no addProduct/
    // updateProduct call should ever be attempted once the batch is aborted.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not reactivate a paused/deactivated product when it gets overwritten by a bulk update', async () => {
    const requests: { url: string; body: unknown }[] = [];
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      requests.push({ url: String(url), body: init?.body });
      if (String(url).includes('/inventario') && !String(url).match(/\/\d+$/)) {
        // getAllProducts(): one existing product, deactivated.
        return Promise.resolve(new Response(JSON.stringify([
          { id: 42, skuProveedor: 'SKU-EXISTING', nombrePublicado: 'Producto existente', activo: false }
        ]), { status: 200 }));
      }
      // updateProduct() JSON branch (no new image): the PUT to /inventario/{id}.
      return Promise.resolve(new Response(JSON.stringify({ id: 42, skuProveedor: 'SKU-EXISTING', activo: false }), { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await saveProductsBatch([baseRow], true);

    expect(result.errors).toHaveLength(0);
    const updateCall = requests.find((r) => r.url.match(/\/inventario\/42$/));
    expect(updateCall).toBeDefined();
    const payload = JSON.parse(updateCall!.body as string);
    // The bug: this used to hardcode `activo: true`, silently reactivating a
    // product the seller had deliberately deactivated (ENG-inventario, bug de activo:true).
    expect(payload.activo).toBe(false);
  });

  it('reports the original file row (sourceRow), not the array position, when rows were filtered out during analysis (QA-SRC-009)', async () => {
    const fetchMock = vi.fn((url: string) => {
      if (String(url).includes('/inventario') && !String(url).includes('personalizado')) {
        // getAllProducts(): empty existing catalog, so every row is a create.
        return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }));
      }
      // addProduct(): simulate a backend failure for this row.
      return Promise.resolve(new Response(JSON.stringify({ message: 'SKU invalido' }), { status: 400 }));
    });
    vi.stubGlobal('fetch', fetchMock);

    // Row 3 of the original file was dropped during analysis (e.g. duplicate SKU),
    // so productsData only contains what survived — row 4's real sourceRow is 4,
    // not its array index.
    const result = await saveProductsBatch([{ ...baseRow, sku: 'SKU-ROW-4', sourceRow: 4 }], true);

    expect(result.errors).toHaveLength(1);
    expect(result.errors[0].row).toBe(4);
  });

  it('uses the shared Top endpoints and sends a renewal explicitly', async () => {
    const fetchMock = vi.fn((url: string, _init?: RequestInit) => {
      void _init;
      if (url.includes('/top/resumen')) return Promise.resolve(new Response(JSON.stringify({ activos: 1 }), { status: 200 }));
      return Promise.resolve(new Response(JSON.stringify({ id: 7, destacado: true, topHasta: '2026-10-01T00:00:00Z' }), { status: 200 }));
    });
    vi.stubGlobal('fetch', fetchMock);
    await getProductTopSummary();
    await setProductTop('7', true);
    expect(fetchMock.mock.calls[0][0]).toContain('/inventario/top/resumen');
    expect(fetchMock.mock.calls[1][0]).toContain('/inventario/7/top');
    expect(JSON.parse((fetchMock.mock.calls[1][1] as RequestInit).body as string)).toEqual({ destacado: true, renovar: true });
  });
});

describe('updateProduct: los años vacíos no viajan como 0 (Fase 4)', () => {
  afterEach(() => { vi.unstubAllGlobals(); clearSession(); });

  it('sin año en el panel, el PUT no manda anioDesde ni anioHasta', async () => {
    saveSession({ email: 'v@x.cl', role: 'vendedor', token: 'tok', sellerId: '1' });
    const requests: { url: string; body: unknown }[] = [];
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      requests.push({ url: String(url), body: init?.body });
      return Promise.resolve(new Response(JSON.stringify({ id: 42 }), { status: 200 }));
    }));

    await updateProduct({
      ...baseRow, id: '42', vehicleBrand: 'Toyota', vehicleModel: 'Corolla', vehicleYear: 0, vehicleYearTo: 0,
      esUniversal: false, pricingMode: 'show_price', condition: 'ORIGINAL', requiresChassis: false,
      vehiculoCatalogoIds: [1], compatibilityGroupsJson: '', lastUpdated: '', activo: true, pausado: false,
      destacado: false, topDesde: null,
    } as never);

    const put = requests.find((r) => r.url.match(/\/inventario\/42$/));
    const payload = JSON.parse(put!.body as string);
    expect(payload).not.toHaveProperty('anioDesde');
    expect(payload).not.toHaveProperty('anioHasta');
    expect(payload.compatibilidadMarca).toBe('Toyota');
  });
});

describe('updateProduct: las fotos publicadas que se quedan (existingPhotos)', () => {
  afterEach(() => { vi.unstubAllGlobals(); clearSession(); });

  const editar = async (extra: Record<string, unknown>, fotos?: File[]) => {
    saveSession({ email: 'v@x.cl', role: 'vendedor', token: 'tok', sellerId: '1' });
    const requests: { url: string; method?: string; body: unknown }[] = [];
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      requests.push({ url: String(url), method: init?.method, body: init?.body });
      return Promise.resolve(new Response(JSON.stringify({ id: 42 }), { status: 200 }));
    }));
    await updateProduct({
      ...baseRow, id: '42', esUniversal: true, pricingMode: 'show_price', condition: 'ORIGINAL',
      requiresChassis: false, vehiculoCatalogoIds: [], compatibilityGroupsJson: '', activo: true, ...extra,
    } as never, fotos);
    return requests;
  };

  it('con una foto nueva, el multipart manda las publicadas que se conservan', async () => {
    const requests = await editar(
      { existingPhotos: ['/api/v1/img/1', '/api/v1/img/2', '/api/v1/img/3'] },
      [new File(['x'], 'nueva.jpg', { type: 'image/jpeg' })],
    );
    const post = requests.find((r) => r.url.endsWith('/inventario/42/editar'));
    expect(post?.method).toBe('POST');
    const form = post!.body as FormData;
    expect(form.getAll('existingPhotos')).toEqual(['/api/v1/img/1', '/api/v1/img/2', '/api/v1/img/3']);
    expect(form.getAll('imagenes')).toHaveLength(1);
  });

  it('quitar una publicada sin agregar otra también va por el multipart, con la lista', async () => {
    const requests = await editar({ existingPhotos: ['/api/v1/img/1'] });
    const post = requests.find((r) => r.url.endsWith('/inventario/42/editar'));
    expect((post!.body as FormData).getAll('existingPhotos')).toEqual(['/api/v1/img/1']);
    expect((post!.body as FormData).getAll('imagenes')).toHaveLength(0);
  });

  it('los vehículos van en un solo campo: uno por id pasaba el tope de 50 partes de Tomcat (413)', async () => {
    const ids = Array.from({ length: 60 }, (_, i) => i + 1);
    const requests = await editar({ esUniversal: false, vehiculoCatalogoIds: ids, existingPhotos: ['/api/v1/img/1'] });
    const form = requests.find((r) => r.url.endsWith('/inventario/42/editar'))!.body as FormData;
    expect(form.getAll('vehiculoCatalogoIds')).toEqual([ids.join(',')]);
    expect([...form.keys()].length).toBeLessThan(50);
  });

  it('quitar todas manda la lista vacía, no la omite', async () => {
    const requests = await editar({ existingPhotos: [] });
    const post = requests.find((r) => r.url.endsWith('/inventario/42/editar'));
    expect((post!.body as FormData).getAll('existingPhotos')).toEqual(['']);
  });

  it('sin cambios de fotos sigue siendo el PUT JSON de siempre', async () => {
    const requests = await editar({});
    expect(requests.some((r) => r.url.endsWith('/editar'))).toBe(false);
    expect(requests.find((r) => r.url.match(/\/inventario\/42$/))?.method).toBe('PUT');
  });
});

describe('mapDtoToProduct (vía getAllProducts)', () => {
  beforeEach(() => {
    saveSession({ email: 'a@a.com', role: 'vendedor', token: 'tok', sellerId: 'seller-1' });
  });

  afterEach(() => {
    clearSession();
    vi.restoreAllMocks();
  });

  it('deja el año en 0 cuando el backend no lo manda, en vez de inventar el año actual', async () => {
    // Un repuesto universal llega así: sin marca, modelo ni años de compatibilidad.
    const dto = { id: 7, skuProveedor: 'UNIV-1', nombrePublicado: 'Filtro universal', esUniversal: true };
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify([dto]), { status: 200 }))));

    const [producto] = await getAllProducts();

    expect(producto.esUniversal).toBe(true);
    expect(producto.vehicleYear).toBe(0);
    expect(producto.vehicleYearTo).toBe(0);
    // El año actual acá era un dato inventado: se veía en la tabla y se colaba en el filtro de años.
    expect(producto.vehicleYear).not.toBe(new Date().getFullYear());
  });

  it('respeta los años que sí vienen del backend', async () => {
    const dto = { id: 8, skuProveedor: 'COMP-1', anioDesde: 2014, anioHasta: 2019 };
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify([dto]), { status: 200 }))));

    const [producto] = await getAllProducts();

    expect(producto.vehicleYear).toBe(2014);
    expect(producto.vehicleYearTo).toBe(2019);
  });
});
