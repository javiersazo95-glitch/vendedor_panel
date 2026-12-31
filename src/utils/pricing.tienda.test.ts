import { afterEach, describe, expect, it } from 'vitest';
import { pricingFeeBreakdown, standardRateLabel, usarTasaDeLaTienda } from './pricing';

// 18-dic: la tienda con sesion paga la comision de su plan (7/6/5 %), no el 7 % fijo.
describe('comisión de la tienda con sesión', () => {
  afterEach(() => usarTasaDeLaTienda(null));

  it('usa la tasa de su plan en textos y calculadoras, para cualquier precio', () => {
    usarTasaDeLaTienda(0.05);
    expect(standardRateLabel()).toBe('5%');
    expect(pricingFeeBreakdown(100_000).rate).toBe(0.05);
    expect(pricingFeeBreakdown(900_000).rate).toBe(0.05);
  });

  it('sin sesión vuelve a la estándar', () => {
    usarTasaDeLaTienda(0.05);
    usarTasaDeLaTienda(null);
    expect(standardRateLabel()).toBe('7%');
  });

  it('la marcha blanca sigue en su tasa', () => {
    usarTasaDeLaTienda(0.05);
    expect(pricingFeeBreakdown(100_000, true).rate).toBe(0);
  });
});
