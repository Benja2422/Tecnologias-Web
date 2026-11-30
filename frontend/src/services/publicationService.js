import { api } from './api';

export const listMyPublications = () => api('/api/publicaciones/mias');

/** dto: { nombre, descripcion, condicion, categoriaId, edadMinima, precio, stock, estado? } */
export const createPublication = (dto) => api('/api/publicaciones', { method: 'POST', body: dto });
export const updatePublication = (id, dto) => api(`/api/publicaciones/${id}`, { method: 'PUT', body: dto });
export const deletePublication = (id) => api(`/api/publicaciones/${id}`, { method: 'DELETE' });
