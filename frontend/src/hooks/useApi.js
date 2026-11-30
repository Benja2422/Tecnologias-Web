import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Carga datos de la API y vuelve a cargarlos cuando cambian las dependencias.
 * loader: () => Promise. Devuelve { data, loading, error, reload, setData }.
 */
export function useApi(loader, deps) {
  const [state, setState] = useState({ key: null, data: null, error: '' });
  const key = JSON.stringify(deps);
  const loaderRef = useRef(loader);
  useEffect(() => { loaderRef.current = loader; });

  useEffect(() => {
    let alive = true;
    loaderRef.current()
      .then((data) => { if (alive) setState({ key, data, error: '' }); })
      .catch((err) => { if (alive) setState({ key, data: null, error: err.message }); });
    return () => { alive = false; };
  }, [key]);

  const reload = useCallback(async () => {
    try {
      const data = await loaderRef.current();
      setState({ key, data, error: '' });
    } catch (err) {
      setState({ key, data: null, error: err.message });
    }
  }, [key]);

  const setData = useCallback((fn) => setState((s) => ({ ...s, data: typeof fn === 'function' ? fn(s.data) : fn })), []);

  const current = state.key === key;
  return { data: current ? state.data : null, loading: !current, error: current ? state.error : '', reload, setData };
}
