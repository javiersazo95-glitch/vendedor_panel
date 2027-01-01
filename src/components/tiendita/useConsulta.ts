import { useCallback, useEffect, useRef, useState } from 'react';

interface Estado<T> { clave: string; datos: T | null; error: string | null }

/** Lee algo del servidor cada vez que cambia `clave`. Mientras llega lo nuevo se sigue viendo lo anterior. */
export function useConsulta<T>(clave: string, leer: () => Promise<T>) {
  const [estado, setEstado] = useState<Estado<T>>({ clave: '', datos: null, error: null });
  const [vuelta, setVuelta] = useState(0);
  const leerRef = useRef(leer);
  useEffect(() => { leerRef.current = leer; });
  const pedida = `${clave}#${vuelta}`;
  useEffect(() => {
    let vigente = true;
    leerRef.current()
      .then((datos) => { if (vigente) setEstado({ clave: pedida, datos, error: null }); })
      .catch((e: unknown) => { if (vigente) setEstado((antes) => ({ clave: pedida, datos: antes.datos, error: e instanceof Error ? e.message : 'No pudimos cargar esto.' })); });
    return () => { vigente = false; };
  }, [pedida]);
  const releer = useCallback(() => setVuelta((n) => n + 1), []);
  return { datos: estado.datos, error: estado.clave === pedida ? estado.error : null, cargando: estado.clave !== pedida, releer };
}
