// Utilidades de búsqueda de texto (la búsqueda del catálogo la hace la API: GET /api/catalogo?buscar=…).

/** Minúsculas y sin tildes: "Audífonos" → "audifonos". */
export const normalize = (text = '') =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
