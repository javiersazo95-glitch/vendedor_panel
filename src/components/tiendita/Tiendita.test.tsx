import '@testing-library/jest-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { saveSession } from '../../utils/session';
import { Tiendita } from './Tiendita';

const json = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status });
const servidor = vi.fn<typeof fetch>();
const pestana = { location: { href: '' }, opener: {} as unknown, close: vi.fn() };
let compras: unknown[];
let pagar: () => Response;

const abrir = () => {
  const props = { onClose: vi.fn(), onComprado: vi.fn() };
  render(<Tiendita categoriaInicial="repuesto" foto={null} {...props} />);
  return props;
};
/** Elige «Promociona en búsquedas», su repuesto, y llega a la caja. */
const llegarALaCaja = async () => {
  const tarjeta = (await screen.findAllByText('Promociona en búsquedas'))[0].closest('article')!;
  fireEvent.click(within(tarjeta).getByRole('button', { name: 'Lo quiero' }));
  fireEvent.click(screen.getByRole('button', { name: 'Pagar' }));
  fireEvent.click(await screen.findByRole('radio', { name: /Pastillas Bosch/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Continuar al pago' }));
  return screen.findByRole('button', { name: 'Pagar $7.990' });
};

describe('la Tiendita en el panel', () => {
  beforeEach(() => {
    compras = [{ id: 10, oferta: 'reel', titulo: 'Reel publicitario', piezas: ['reel'], estado: 'PAGADO', activa: true, vigenteHasta: null }];
    pagar = () => json({ url: 'https://flow.cl/pagar/abc', token: 'abc' });
    pestana.location.href = '';
    vi.stubGlobal('fetch', servidor);
    vi.stubGlobal('open', vi.fn(() => pestana));
    Element.prototype.scrollTo = vi.fn() as never;
    saveSession({ email: 'tienda@qa.test', role: 'Vendedor', token: 'jwt', sellerId: '7' });
    servidor.mockImplementation(async (url) => {
      const ruta = String(url);
      if (ruta.includes('/tiendita/catalogo')) return json([{ id: 'repuesto-top', precio: 7990 }, { id: 'perfil-home', precio: 19990, bloqueo: { motivo: 'Tu tienda no se ve', detalle: 'Activa tu plan.', accion: 'PLAN_TIENDA' } }]);
      if (ruta.includes('/tiendita/mis-compras')) return json(compras);
      if (ruta.includes('/tiendita/elegibles')) return json([{ id: 45, titulo: 'Pastillas Bosch', detalle: null, foto: null, precio: 24990, nota: '4 en stock', motivo: null, suma: null }]);
      if (ruta.includes('/datos-documento')) return json({ tipoSugerido: 'BOLETA' });
      if (ruta.includes('/tiendita/compras')) return pagar();
      return json({}, 404);
    });
  });
  afterEach(() => { vi.unstubAllGlobals(); servidor.mockReset(); sessionStorage.clear(); });

  it('elige el repuesto, abre Flow en otra pestaña y avisa cuando se confirma', async () => {
    const { onComprado } = abrir();
    fireEvent.click(await llegarALaCaja());
    await waitFor(() => expect(pestana.location.href).toBe('https://flow.cl/pagar/abc'));
    const [, init] = servidor.mock.calls.find(([url]) => String(url).endsWith('/tiendita/compras'))!;
    expect(JSON.parse(String(init?.body))).toMatchObject({
      ofertas: ['repuesto-top'], destinos: { 'repuesto-top': { REPUESTO: [45] } }, total: 7990, perfil: 'TIENDA', origen: 'PANEL_VENDEDOR', tipoDocumento: 'BOLETA', facturaRut: null,
    });
    compras = [{ id: 11, oferta: 'repuesto-top', titulo: 'Promociona en búsquedas', piezas: ['repuesto-top'], estado: 'PAGADO', activa: true, vigenteHasta: '2027-01-30' }, ...compras];
    expect(await screen.findByText('¡Listo! Tu compra ya está activa', undefined, { timeout: 6000 })).toBeInTheDocument();
    expect(onComprado).toHaveBeenCalledTimes(1);
  }, 10_000);

  it.each([['exitosa', '¡Listo! Tu pago está confirmado'], ['pendiente', 'Estamos confirmando tu pago'], ['rechazada', 'El pago no se completó']] as const)(
    'al volver de Flow con %s lo dice, y deja seguir en la Tiendita o en el panel', async (regreso, titulo) => {
      const onClose = vi.fn();
      render(<Tiendita foto={null} regreso={regreso} onClose={onClose} onComprado={vi.fn()} />);
      expect(screen.getByRole('dialog', { name: titulo })).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Ir a mi inventario' }));
      expect(onClose).toHaveBeenCalledTimes(1);
      fireEvent.click(screen.getByRole('button', { name: 'Ver la Tiendita' }));
      expect(screen.queryByRole('dialog', { name: titulo })).not.toBeInTheDocument();
    });

  it('si el servidor no cobra, dice por qué y cierra la pestaña', async () => {
    pagar = () => json({ message: 'El precio cambió.' }, 400);
    abrir();
    fireEvent.click(await llegarALaCaja());
    expect(await screen.findByText('El precio cambió.')).toBeInTheDocument();
    expect(pestana.close).toHaveBeenCalled();
  });

  it('lo que hoy no le serviría se explica y no entra a la bolsa', async () => {
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: /Promocionar mi tienda/ }));
    fireEvent.click((await screen.findAllByRole('button', { name: 'Tu tienda no se ve' }))[0]);
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Activa tu plan.');
    expect(screen.queryByRole('button', { name: 'Pagar' })).not.toBeInTheDocument();
  });
});
