import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSession } from '../hooks/useSession';
import { addToWishlist, listWishlist, removeFromWishlist } from '../services/wishlistService';

// Sin proveedor, el contexto responde con una lista vacía (así los componentes no fallan en pruebas aisladas)
const WishlistContext = createContext({ items: [], count: 0, ids: new Set(), has: () => false, toggle: () => false, remove: () => {} });

/** Convierte un producto o servicio de cualquier listado en un ítem de la lista de deseos. */
export function toWishlistItem(item, kind) {
  const k = kind ?? item.kind ?? 'producto';
  return {
    id: item.id,
    itemId: item.itemId,
    kind: k,
    name: item.name,
    price: item.price,
    priceSuffix: item.priceSuffix ?? '',
    image: item.image ?? item.images?.[0]?.src ?? null,
    href: item.href ?? `/producto/${item.id}`,
    ...(item.seller && { seller: item.seller }),
  };
}

/**
 * Lista de deseos del usuario (USUARIO_FAVORITOS en la base, /api/favoritos). Sin sesión está vacía.
 * Cada ítem: { id (publicación), itemId, kind, name, price, image, href, seller? }.
 * toggle(item) agrega o quita y devuelve true si quedó agregado; sin sesión devuelve null.
 */
export function WishlistProvider({ children }) {
  const session = useSession();
  const owner = session?.user.rut ?? null;
  const [data, setData] = useState({ owner: null, items: [] });

  useEffect(() => {
    if (!owner) return undefined;
    let alive = true;
    listWishlist().then((items) => { if (alive) setData({ owner, items }); }).catch(() => { if (alive) setData({ owner, items: [] }); });
    return () => { alive = false; };
  }, [owner]);

  const items = useMemo(() => (owner && data.owner === owner ? data.items : []), [owner, data]);
  const ids = useMemo(() => new Set(items.map((i) => i.id)), [items]);

  const toggle = useCallback((item, kind) => {
    if (!owner) { window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`); return null; }
    const existing = items.find((i) => i.id === item.id);
    if (existing) {
      setData((d) => ({ ...d, items: d.items.filter((i) => i.id !== item.id) }));
      removeFromWishlist(existing.itemId).catch(() => setData((d) => ({ ...d, items: [existing, ...d.items] })));
      return false;
    }
    const entry = toWishlistItem(item, kind);
    setData((d) => ({ owner, items: [entry, ...(d.owner === owner ? d.items : [])] }));
    addToWishlist(entry.itemId).catch(() => setData((d) => ({ ...d, items: d.items.filter((i) => i.id !== entry.id) })));
    return true;
  }, [owner, items]);

  const remove = useCallback((id) => {
    const existing = items.find((i) => i.id === id);
    if (!existing) return;
    setData((d) => ({ ...d, items: d.items.filter((i) => i.id !== id) }));
    removeFromWishlist(existing.itemId).catch(() => {});
  }, [items]);
  const has = useCallback((id) => ids.has(id), [ids]);

  const value = useMemo(() => ({ items, count: items.length, ids, has, toggle, remove }), [items, ids, has, toggle, remove]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export const useWishlist = () => useContext(WishlistContext);
