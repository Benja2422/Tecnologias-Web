import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSession } from '../hooks/useSession';
import { createAddress, deleteAddress as removeAddress, isSaved, listAddresses, updateAddress } from '../services/addressService';

const AddressesContext = createContext({ addresses: [], loading: false, error: '', saveAddress: async () => {}, deleteAddress: async () => {}, reload: async () => {} });

// Garantiza que siempre exista una dirección principal
export const ensurePrincipal = (list) =>
  list.length && !list.some((a) => a.isPrincipal) ? list.map((a, i) => (i === 0 ? { ...a, isPrincipal: true } : a)) : list;

const BUYERS = ['Cliente', 'Emprendedor'];

/**
 * Direcciones del usuario autenticado, desde la API (/api/direcciones). Las comparten "Mis direcciones" y el checkout.
 * La base aplica las reglas: una sola principal y no se puede eliminar la única dirección.
 */
export function AddressesProvider({ children }) {
  const session = useSession();
  const owner = session && BUYERS.includes(session.user.rol) ? session.user.rut : null;
  const [data, setData] = useState({ owner: null, list: null, error: '' }); // list null = cargando

  const fetchList = useCallback(async () => {
    try {
      const list = await listAddresses();
      setData({ owner, list, error: '' });
    } catch (err) {
      setData((d) => ({ owner, list: d.owner === owner ? d.list : [], error: err.message }));
    }
  }, [owner]);

  useEffect(() => {
    if (owner) fetchList();
  }, [owner, fetchList]);

  /** Crea (id temporal) o actualiza (id de la base) una dirección. Devuelve la dirección guardada; lanza ApiError si falla. */
  const saveAddress = useCallback(async (address) => {
    const saved = isSaved(address) ? await updateAddress(address) : await createAddress(address);
    await fetchList(); // marcar una principal desmarca la anterior: se vuelve a leer la lista
    return saved;
  }, [fetchList]);

  const deleteAddress = useCallback(async (id) => {
    await removeAddress(id);
    await fetchList();
  }, [fetchList]);

  const value = useMemo(() => {
    const mine = owner && data.owner === owner;
    return {
      addresses: mine ? data.list ?? [] : [],
      loading: Boolean(owner) && (!mine || data.list === null),
      error: mine ? data.error : '',
      saveAddress, deleteAddress, reload: fetchList,
    };
  }, [owner, data, saveAddress, deleteAddress, fetchList]);
  return <AddressesContext.Provider value={value}>{children}</AddressesContext.Provider>;
}

export const useAddresses = () => useContext(AddressesContext);
