import { useSyncExternalStore } from 'react';
import { getCategoryTrees, setCategoryTrees, subscribeCategories } from '../utils/mockCategories';
import { fetchCategoryTrees } from '../services/categoryService';

/**
 * Árbol de categorías vigente ({ productos, servicios }). Se vuelve a renderizar cuando cambia.
 * No necesita proveedor: el estado vive en utils/mockCategories y se carga desde la API (GET /api/categorias).
 */
export function useCategories() {
  const trees = useSyncExternalStore(subscribeCategories, getCategoryTrees, getCategoryTrees);
  return { trees, saveTrees: setCategoryTrees, reload: loadCategories };
}

let roots = { productos: null, servicios: null };
/** Id en la base de la categoría raíz "Productos" / "Servicios" (padre de las categorías principales). */
export const getRootDbId = (type) => roots[type];

/** Trae las categorías de la API y reemplaza el árbol. Si la API no responde, se mantiene el árbol guardado. */
export async function loadCategories() {
  const { productos, servicios, roots: r } = await fetchCategoryTrees();
  roots = r;
  setCategoryTrees({ productos, servicios });
}
