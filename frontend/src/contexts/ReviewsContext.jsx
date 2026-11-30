import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSession } from '../hooks/useSession';
import { createReview, listMyReviews } from '../services/reviewService';
import { LIMITS } from '../utils/limits';

export const MAX_COMMENT_LENGTH = LIMITS.review;

// Sin proveedor, el contexto responde vacío (así los componentes no fallan en pruebas aisladas)
const ReviewsContext = createContext({ pending: [], done: [], publishReview: async () => null, hasReview: () => false });

const BUYERS = ['Cliente', 'Emprendedor'];

/**
 * Reseñas del usuario desde /api/resenas. `pending`: productos comprados y recibidos sin opinión
 * { id (ITEM), name, seller, purchasedAt }. `done`: opiniones publicadas (+ rating, comment, reviewedAt).
 * publishReview(itemOrId, { rating, comment }) la guarda en la base (TRG_RESENA_COMPRADA verifica la compra);
 * lanza un Error con el mensaje de la API si se rechaza. hasReview(itemId) indica si ya fue calificado.
 */
export function ReviewsProvider({ children }) {
  const session = useSession();
  const owner = session && BUYERS.includes(session.user.rol) ? session.user.rut : null;
  const [data, setData] = useState({ owner: null, pending: [], done: [] });

  const load = useCallback(async () => {
    const res = await listMyReviews();
    setData({ owner, ...res });
  }, [owner]);

  useEffect(() => {
    if (!owner) return undefined;
    let alive = true;
    listMyReviews().then((res) => { if (alive) setData({ owner, ...res }); }).catch(() => {});
    return () => { alive = false; };
  }, [owner]);

  const mine = owner && data.owner === owner;
  const pending = useMemo(() => (mine ? data.pending : []), [mine, data.pending]);
  const done = useMemo(() => (mine ? data.done : []), [mine, data.done]);

  const publishReview = useCallback(async (itemOrId, { rating, comment = '' }) => {
    const item = typeof itemOrId === 'string' ? pending.find((p) => p.id === itemOrId) : itemOrId;
    const itemId = Number(item?.itemId ?? item?.id);
    if (!itemId || !Number.isInteger(rating) || rating < 1 || rating > 5) return null;
    await createReview(itemId, rating, comment.trim().slice(0, MAX_COMMENT_LENGTH));
    await load();
    return { ...item, rating, comment };
  }, [pending, load]);

  const hasReview = useCallback((id) => done.some((d) => d.id === String(id)), [done]);

  const value = useMemo(() => ({ pending, done, publishReview, hasReview, reload: load }), [pending, done, publishReview, hasReview, load]);
  return <ReviewsContext.Provider value={value}>{children}</ReviewsContext.Provider>;
}

export const useReviews = () => useContext(ReviewsContext);
