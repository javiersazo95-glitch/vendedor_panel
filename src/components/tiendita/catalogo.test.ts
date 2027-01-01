import { describe, expect, it } from 'vitest';
import { choques, leerRegreso, ofertasDe, pideRepuesto, porId } from './catalogo';

const oferta = (id: string) => porId(id)!;

describe('catálogo de la Tiendita en el panel', () => {
  it('ofrece solo lo que el servidor vende, con su precio', () => {
    const ofertas = ofertasDe([{ id: 'repuesto-top', precio: 8500, gratis: 2 }, { id: 'repuesto-top-3', precio: 19990 }, { id: 'citas', precio: 5000 }]);
    expect(ofertas.map((o) => [o.id, o.precio, o.gratis])).toEqual([['repuesto-top', 8500, 2], ['repuesto-top-3', 19990, 0]]);
    expect(ofertas[1].suelto).toBe(25500);
  });

  it('un lugar que ya viene en la bolsa o sigue activo no se paga dos veces', () => {
    expect(choques(oferta('pack-despega'), ['perfil-home'])[0]).toMatchObject({ pieza: 'perfil-home', con: { id: 'perfil-home' } });
    expect(choques(oferta('perfil-home'), [], { 'perfil-home': '2027-01-30' })[0]).toMatchObject({ hasta: '2027-01-30' });
  });

  it('un segundo repuesto promocionado o más cupo sí se pueden sumar', () => {
    expect(choques(oferta('repuesto-top'), ['pack-vitrina'], { 'repuesto-top': '2027-01-30' })).toEqual([]);
  });

  it('pide elegir repuesto solo cuando se usa en uno', () => {
    expect(['repuesto-top', 'pack-vitrina', 'perfil-home', 'productos'].map((id) => pideRepuesto(oferta(id)))).toEqual([true, true, false, false]);
  });

  it('del regreso de Flow solo acepta los tres finales conocidos', () => {
    expect(['?tiendita=exitosa', '?a=1&tiendita=rechazada', '?tiendita=pendiente', '?tiendita=otro', ''].map(leerRegreso)).toEqual(['exitosa', 'rechazada', 'pendiente', null, null]);
  });
});
