import { api } from './api';
import { productCategories, serviceCategories } from '../utils/mockCategories';

const TYPE = { Producto: 'productos', Servicio: 'servicios' };
const plain = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s*\(.*\)\s*$/, '').trim();

// Cada categoría de la base toma el id del árbol original si coincide por nombre y posición (así siguen
// funcionando las rutas /categorias/:id y el catálogo de ejemplo); si no, usa "cat-<id de la base>".
function build(apiList, type, defaults) {
  const rows = apiList.filter((c) => TYPE[c.tipo] === type).sort((a, b) => a.id - b.id); // orden de creación (el del enunciado)
  const byParent = new Map();
  rows.forEach((c) => byParent.set(c.categoriaPadreId ?? null, [...(byParent.get(c.categoriaPadreId ?? null) ?? []), c]));
  // La raíz "Productos" / "Servicios" de la base agrupa todo: el árbol del frontend empieza en sus hijas
  const label = type === 'productos' ? 'productos' : 'servicios';
  const rootRow = (byParent.get(null) ?? []).find((c) => plain(c.nombre) === label);
  const tops = [...(rootRow ? byParent.get(rootRow.id) ?? [] : []), ...(byParent.get(null) ?? []).filter((c) => c !== rootRow)];

  const nodes = (list, defaultsLevel) => list.map((c) => {
    const match = defaultsLevel?.find((d) => plain(d.name) === plain(c.nombre));
    const children = byParent.get(c.id) ?? [];
    return {
      id: match?.id ?? `cat-${c.id}`,
      name: c.nombre,
      dbId: c.id,
      count: c.publicaciones,
      ...(children.length && { children: nodes(children, match?.children) }),
    };
  });
  return { tree: nodes(tops, defaults), rootDbId: rootRow?.id ?? null };
}

/** Árbol { productos, servicios } a partir de GET /api/categorias, con dbId y cantidad de publicaciones en cada nodo. */
export async function fetchCategoryTrees() {
  const list = await api('/api/categorias', { auth: false });
  const p = build(list, 'productos', productCategories);
  const s = build(list, 'servicios', serviceCategories);
  return { productos: p.tree, servicios: s.tree, roots: { productos: p.rootDbId, servicios: s.rootDbId } };
}

const body = (name, type, parentDbId) => ({ nombre: name, tipo: type === 'servicios' ? 'Servicio' : 'Producto', categoriaPadreId: parentDbId ?? null });
export const createCategory = (name, type, parentDbId) => api('/api/categorias', { method: 'POST', body: body(name, type, parentDbId) });
export const updateCategory = (dbId, name, type, parentDbId) => api(`/api/categorias/${dbId}`, { method: 'PUT', body: body(name, type, parentDbId) });
export const deleteCategory = (dbId) => api(`/api/categorias/${dbId}`, { method: 'DELETE' });
