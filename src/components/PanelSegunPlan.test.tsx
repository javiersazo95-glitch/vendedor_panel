import '@testing-library/jest-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PanelSegunPlan } from './PanelSegunPlan';
import { apiFetch } from '../utils/apiFetch';
import { permiteElPlan, planesConPermiso } from '../utils/permisosPlan';
import { getStoredSession, saveSession } from '../utils/session';

const planes = [['BASICO', 'Básico', 9990, 7], ['MEDIO', 'Medio', 49990, 5], ['AVANZADO', 'Avanzado', 99990, 3]] as const;
const abre = (desde: number, valor: (comision: number) => string) =>
  planes.slice(desde).map(([codigo, nombre, mensualidad, comision]) => ({ codigo, nombre, mensualidad, valor: valor(comision) }));
const permisosDe = (planNombre: string, panel: boolean, sinRestricciones = false) => ({
  planCodigo: planNombre.toUpperCase(), planNombre, sinRestricciones,
  permisos: [
    { clave: 'comision.porcentaje', nombre: '', descripcion: '', valor: '7', permitido: true, abreEn: abre(1, String) },
    { clave: 'panel.acceso', nombre: '', descripcion: '', valor: String(panel), permitido: panel, abreEn: panel ? [] : abre(0, () => 'true') },
    { clave: 'cotizaciones.usar', nombre: '', descripcion: '', valor: 'false', permitido: false, abreEn: abre(1, () => 'true') },
  ],
});
const responde = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status });
const servidor = vi.fn<typeof fetch>();
const abrir = (onLogout = vi.fn()) => {
  render(<PanelSegunPlan onLogout={onLogout}><p>Inventario</p></PanelSegunPlan>);
  return onLogout;
};

describe('el panel según el plan de la tienda', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', servidor);
    saveSession({ email: 'tienda@qa.test', role: 'Vendedor', token: 'jwt', sellerId: '7' });
  });
  afterEach(() => { vi.unstubAllGlobals(); servidor.mockReset(); sessionStorage.clear(); });

  /** La comisión de Básico es peor que la del Gratis: el servidor no la manda entre las que mejoran. */
  const conComisiones = (basico: string) => servidor.mockImplementation(async (url) => (String(url).includes('/config/planes')
    ? responde([{ codigo: 'BASICO', beneficios: { 'comision.porcentaje': basico } }, { codigo: 'AVANZADO', beneficios: { 'comision.porcentaje': '3' } }])
    : responde(permisosDe('Gratis', false))));

  it('en Gratis muestra los planes que lo traen, con su comisión, y no el panel', async () => {
    conComisiones('8');
    abrir();
    expect(await screen.findByRole('heading', { name: 'Tu plan no incluye el panel' })).toBeInTheDocument();
    expect(screen.queryByText('Inventario')).not.toBeInTheDocument();
    await screen.findByText('8 %');
    const filas = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(filas).toHaveLength(3);
    expect(filas[0]).toContain('Básico8 % de comisión');
    expect(filas[0]).toContain('$9.990');
    expect(filas[2]).toContain('Avanzado3 % de comisión');
  });

  it('una comisión de 0 se dice, y la que no se sabe no se inventa', async () => {
    conComisiones('0');
    abrir();
    expect(await screen.findByText('0 %')).toBeInTheDocument();
    conComisiones('');
    fireEvent.click(screen.getByRole('button', { name: 'Ya tengo un plan' }));
    servidor.mockReset();
    servidor.mockResolvedValueOnce(responde(permisosDe('Gratis', false)));
    abrir();
    await waitFor(() => expect(screen.getAllByText('Básico')).toHaveLength(2));
    expect(screen.getAllByRole('listitem')[3].textContent).toBe('Básico$9.990 al mes, IVA incluido');
  });

  it('una respuesta que llega después de salir no deja permisos de esa tienda', async () => {
    let llegar: (r: Response) => void = () => undefined;
    servidor.mockImplementationOnce(() => new Promise((ok) => { llegar = ok; }));
    const { unmount } = render(<PanelSegunPlan onLogout={vi.fn()}><p>Inventario</p></PanelSegunPlan>);
    unmount();
    llegar(responde(permisosDe('Gratis', false)));
    await new Promise((ok) => setTimeout(ok, 20));
    expect(permiteElPlan('cotizaciones.usar')).toBe(true);
  });

  it('cerrar sesión mientras se revisa tampoco deja permisos en memoria', async () => {
    servidor.mockResolvedValueOnce(responde(permisosDe('Gratis', false)));
    const { unmount } = render(<PanelSegunPlan onLogout={vi.fn()}><p>Inventario</p></PanelSegunPlan>);
    const boton = await screen.findByRole('button', { name: 'Ya tengo un plan' });
    await waitFor(() => expect(servidor).toHaveBeenCalledTimes(2));
    let llegar: (r: Response) => void = () => undefined;
    servidor.mockImplementationOnce(() => new Promise((ok) => { llegar = ok; }));
    fireEvent.click(boton);
    unmount();
    llegar(responde(permisosDe('Gratis', false)));
    await new Promise((ok) => setTimeout(ok, 20));
    expect(permiteElPlan('cotizaciones.usar')).toBe(true);
  });

  it('con un plan que lo trae abre el panel y recuerda lo que falta', async () => {
    servidor.mockResolvedValue(responde(permisosDe('Básico', true)));
    abrir();
    expect(await screen.findByText('Inventario')).toBeInTheDocument();
    expect(permiteElPlan('cotizaciones.usar')).toBe(false);
    expect(planesConPermiso('cotizaciones.usar')[0].nombre).toBe('Medio');
  });

  it('con los planes apagados o sin respuesta, el panel abre como siempre', async () => {
    servidor.mockResolvedValueOnce(responde(permisosDe('Gratis', false, true)));
    abrir();
    expect(await screen.findByText('Inventario')).toBeInTheDocument();
    expect(permiteElPlan('cotizaciones.usar')).toBe(true);
    servidor.mockRejectedValue(new Error('sin red'));
    abrir();
    await waitFor(() => expect(screen.getAllByText('Inventario')).toHaveLength(2));
  });

  it('si el plan cambia con la sesión abierta, el 422 lleva a la explicación sin cerrar la sesión', async () => {
    servidor.mockResolvedValueOnce(responde(permisosDe('Básico', true)));
    abrir();
    await screen.findByText('Inventario');
    servidor.mockResolvedValueOnce(responde({ code: 'LIMITE_PLAN_TIENDA:panel.acceso', message: 'x' }, 422))
      .mockResolvedValueOnce(responde(permisosDe('Gratis', false)));
    const respuesta = await apiFetch('http://localhost/api/v1/proveedores/7/productos');
    expect(await respuesta.json()).toMatchObject({ message: 'x' });
    expect(await screen.findByText('Tu plan no incluye el panel')).toBeInTheDocument();
    expect(getStoredSession()).not.toBeNull();
  });

  it('después de contratar, «Ya tengo un plan» abre el panel', async () => {
    servidor.mockResolvedValueOnce(responde(permisosDe('Gratis', false)));
    const salir = abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }));
    expect(salir).toHaveBeenCalledTimes(1);
    servidor.mockResolvedValueOnce(responde(permisosDe('Básico', true)));
    fireEvent.click(screen.getByRole('button', { name: 'Ya tengo un plan' }));
    expect(await screen.findByText('Inventario')).toBeInTheDocument();
  });
});
