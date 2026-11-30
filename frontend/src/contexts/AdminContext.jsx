import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSession } from '../hooks/useSession';
import {
  getModeration, listAdminClaims, listAdminCompanies, listAdminOrders, listAdminPublications, listAdminQuotations,
} from '../services/adminService';

// Conjuntos de datos del panel de administración (todos desde /api/admin/…)
const LOADERS = {
  publications: listAdminPublications,
  orders: listAdminOrders,
  claims: listAdminClaims,
  quotations: listAdminQuotations,
  companies: listAdminCompanies,
  moderation: getModeration,
};
const EMPTY = { publications: null, orders: null, claims: null, quotations: null, companies: null, moderation: null };

const AdminContext = createContext({ data: EMPTY, loading: false, error: '', setData: () => {}, reload: async () => {}, act: async () => null, clearError: () => {} });

/**
 * Datos del panel de administración: publicaciones, pedidos, reclamos, cotizaciones, empresas y contenido a moderar.
 * Se cargan una vez al entrar con una sesión de administrador y cada acción actualiza el conjunto que cambió.
 * act(fn, ...datasets) ejecuta una acción de la API; si la base la rechaza, guarda el mensaje en `error`
 * (AdminLayout lo muestra) y vuelve a cargar esos datos para no mostrar un estado que no existe.
 */
export function AdminProvider({ children }) {
  const session = useSession();
  const isAdmin = session?.user.rol === 'Admin';
  const [data, setAll] = useState(EMPTY);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAdmin) return undefined;
    let alive = true;
    Object.entries(LOADERS).forEach(([key, load]) => {
      load()
        .then((v) => { if (alive) setAll((d) => ({ ...d, [key]: v })); })
        .catch((err) => { if (alive) { setAll((d) => ({ ...d, [key]: d[key] ?? (key === 'moderation' ? { preguntas: [], mensajes: [], resenas: [] } : []) })); setError(err.message); } });
    });
    return () => { alive = false; setAll(EMPTY); };
  }, [isAdmin]);

  const setData = useCallback((key, fn) => setAll((d) => ({ ...d, [key]: typeof fn === 'function' ? fn(d[key]) : fn })), []);

  const reload = useCallback(async (...keys) => {
    await Promise.all(keys.map(async (key) => {
      try { const v = await LOADERS[key](); setAll((d) => ({ ...d, [key]: v })); } catch (err) { setError(err.message); }
    }));
  }, []);

  const act = useCallback(async (fn, ...keys) => {
    try {
      return await fn();
    } catch (err) {
      setError(err.message);
      if (keys.length) await reload(...keys);
      return null;
    }
  }, [reload]);

  const loading = isAdmin && Object.values(data).some((v) => v === null);
  const value = useMemo(() => ({ data, loading, error, setData, reload, act, clearError: () => setError('') }), [data, loading, error, setData, reload, act]);
  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export const useAdmin = () => useContext(AdminContext);
