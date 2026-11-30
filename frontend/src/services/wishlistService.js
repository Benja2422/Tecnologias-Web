import { api } from './api';
import { toCard } from './catalogService';

export const listWishlist = async () => (await api('/api/favoritos')).map(toCard);
export const addToWishlist = (itemId) => api(`/api/favoritos/${itemId}`, { method: 'POST' });
export const removeFromWishlist = (itemId) => api(`/api/favoritos/${itemId}`, { method: 'DELETE' });
