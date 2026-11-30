import { api } from './api';

// ResenaItemDto → ítem de "Mis reseñas" (el id es el ITEM de la base)
const toReview = (r) => ({
  id: String(r.itemId),
  itemId: r.itemId,
  productId: String(r.publicacionId),
  kind: r.tipo === 'Servicio' ? 'servicio' : 'producto',
  name: r.nombre,
  seller: r.vendedor,
  image: null,
  purchasedAt: r.fechaCompra,
  ...(r.puntaje != null && { rating: r.puntaje, comment: r.comentario ?? '', reviewedAt: r.fechaResena }),
});

export async function listMyReviews() {
  const res = await api('/api/resenas');
  return { pending: res.pendientes.map(toReview), done: res.realizadas.map(toReview) };
}

export const createReview = (itemId, rating, comment) => api('/api/resenas', { method: 'POST', body: { itemId, puntaje: rating, comentario: comment || null } });
