import { Repuestin } from './comun';
import type { Regreso } from './catalogo';

const TEXTOS: Record<Regreso, [titulo: string, texto: string]> = {
  exitosa: ['¡Listo! Tu pago está confirmado', 'Lo que compraste ya está activo. Puedes seguir trabajando en el panel.'],
  pendiente: ['Estamos confirmando tu pago', 'Flow todavía no nos confirma. Apenas lo haga, tu compra se activa sola: no la pagues de nuevo.'],
  rechazada: ['El pago no se completó', 'No se hizo ningún cargo ni se activó nada. Puedes intentarlo de nuevo cuando quieras.'],
};

/** Lo primero que se ve al volver de Flow al panel. */
export function RegresoFlow({ regreso, onSeguir, onCerrar }: { regreso: Regreso; onSeguir: () => void; onCerrar: () => void }) {
  const [titulo, texto] = TEXTOS[regreso];
  return (
    <div className="tt-pago" role="dialog" aria-modal="true" aria-labelledby="tt-regreso-titulo">
      <div className="tt-pago-caja">
        <h3 id="tt-regreso-titulo">{titulo}</h3>
        <div className="tt-pago-dice"><Repuestin size={44} /><p>{texto}</p></div>
        <footer>
          <button type="button" className="tt-pago-volver" onClick={onSeguir}>Ver la Tiendita</button>
          <button type="button" className="tt-pagar" onClick={onCerrar}>Ir a mi inventario</button>
        </footer>
      </div>
    </div>
  );
}
