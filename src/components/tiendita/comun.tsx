declare module 'react' {
  interface CSSProperties { [variable: `--${string}`]: string | number | undefined }
}

/** Imágenes de la Tiendita, copiadas del Market. */
export const IMG = '/tiendita';

/** La tienda de la cuenta, como sale en las vistas previas. */
export interface Yo { nombre: string; foto: string | null; portada: string; comuna: string }

export const Repuestin = ({ size }: { size: number }) => (
  <img className="tt-repuestin" src={`${IMG}/repuestin.webp`} width={size} height={size} style={{ width: size, height: size }} alt="" draggable={false} />
);
