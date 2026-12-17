import { describe, expect, it } from 'vitest';
import { founderBadgeLabel, founderTooltip } from './founderBenefit';

const AHORA = new Date('2026-12-17T13:00:00Z');

describe('badge Fundador del panel', () => {
  it('durante la marcha blanca cuenta los dias', () => {
    expect(founderBadgeLabel('2026-12-20T17:01:00Z', AHORA)).toBe('Fundador · Servicio gratis · quedan 4 días');
    expect(founderBadgeLabel('2026-12-18T12:00:00Z', AHORA)).toBe('Fundador · Servicio gratis · último día');
    expect(founderBadgeLabel(null, AHORA)).toBe('Fundador · Servicio gratis');
  });

  it('terminada la marcha blanca queda la corona, sin decir gratis', () => {
    expect(founderBadgeLabel('2026-12-17T12:30:00Z', AHORA)).toBe('Fundador');
    const texto = founderTooltip('2026-11-01T12:00:00Z');
    expect(texto).toContain('se queda contigo');
    expect(texto).toContain('7% + IVA');
    expect(texto).not.toMatch(/gratis|0%/);
  });
});
