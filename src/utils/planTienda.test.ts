import { describe, expect, it } from 'vitest';
import { avisoDePlan, fechaLarga, urlMarket, type EstadoPlanDTO } from './planTienda';

const base: EstadoPlanDTO = { modelo: 'SUSCRIPCION', pendienteActivacion: false, aprobada: true, bajaEnCurso: false };

describe('aviso del plan en el panel', () => {
  it('una tienda con su plan en orden no ve nada', () => {
    expect(avisoDePlan(null)).toBeNull();
    expect(avisoDePlan({ ...base, estadoSuscripcion: 'ACTIVA' })).toBeNull();
    expect(avisoDePlan({ ...base, modelo: 'LEGADO' })).toBeNull();
  });

  it('aprobada y sin activar se pide activar, pero no mientras la revisan', () => {
    expect(avisoDePlan({ ...base, pendienteActivacion: true })?.boton).toBe('Activar mi tienda');
    expect(avisoDePlan({ ...base, pendienteActivacion: true, aprobada: false })).toBeNull();
  });

  it('con la mensualidad impaga dice hasta cuándo puede pagar', () => {
    const conPlazo = avisoDePlan({ ...base, estadoSuscripcion: 'IMPAGA', plazoHasta: '2027-06-08' });
    expect(conPlazo?.texto).toContain('8 de junio de 2027');
    expect(conPlazo?.boton).toBe('Ponerme al día');
    expect(avisoDePlan({ ...base, estadoSuscripcion: 'IMPAGA' })?.titulo).toBe('Tienes una mensualidad pendiente');
  });

  it('la baja en curso manda sobre el resto', () => {
    expect(avisoDePlan({ ...base, estadoSuscripcion: 'IMPAGA', bajaEnCurso: true })?.titulo).toBe('Tu baja está en curso');
  });

  it('una tienda actual ve cuándo pasa al Gratis, y nada si no hay fecha o ya contrató', () => {
    const actual: EstadoPlanDTO = { ...base, modelo: 'LEGADO', finGratis: '2027-01-30' };
    expect(avisoDePlan(actual)?.texto).toContain('30 de enero de 2027');
    expect(avisoDePlan(actual)?.boton).toBe('Ver los planes');
    expect(avisoDePlan({ ...actual, finGratis: null })).toBeNull();
    expect(avisoDePlan({ ...actual, estadoSuscripcion: 'PRUEBA' })).toBeNull();
  });

  it('las fechas no se corren de día', () => {
    expect(fechaLarga('2027-05-30')).toBe('30 de mayo de 2027');
  });
});

describe('dirección de la web para «Mi plan»', () => {
  it('manda la variable de entorno y, sin ella, se deduce del dominio del panel', () => {
    expect(urlMarket('x.com', 'https://web.cl/')).toBe('https://web.cl');
    expect(urlMarket('dev-inventario.repuestop.cl', undefined)).toBe('https://dev-repuestop.repuestop.cl');
    expect(urlMarket('inventario.repuestop.cl', undefined)).toBe('https://repuestop.cl');
    expect(urlMarket('localhost', undefined)).toBe('http://localhost:5173');
    expect(urlMarket('otro.dominio.cl', undefined)).toBe('');
  });
});
