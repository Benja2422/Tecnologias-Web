import { useCallback, useMemo } from 'react';
import { useAdmin } from '../contexts/AdminContext';
import { useCategories } from '../contexts/CategoriesContext';
import { createAdminPublication, setPublicationState, updateAdminPublication } from '../services/adminService';
import { getCategoryDbId, getCategoryIdByDbId } from '../utils/categoryStore';

/** Estado de una publicación para el administrador. */
export function publicationStatus(row) {
  if (row.removed) return 'Dado de baja';
  if (row.suspended || row.storeSuspended) return 'Suspendido';
  if (row.draft) return 'Borrador';
  if (row.kind === 'producto' && row.stock === 0) return 'Sin stock';
  return 'Publicado';
}

const reasonOf = (reason, note) => [reason, (note ?? '').trim()].filter(Boolean).join(': ').slice(0, 256);

/**
 * Catálogo completo de la plataforma para el administrador (GET /api/admin/publicaciones), una fila por publicación:
 * { key, id, kind, name, sku, seller, sellerRut, categoryId, price, originalPrice, stock (null en servicios), basePrice,
 *   hasVariants, image, href, suspended, storeSuspended, removed, draft, status }
 * Acciones (todas en la base): save, suspend, reactivate, remove (baja lógica), restore.
 */
export function useAdminCatalog() {
  const { data, setData, act } = useAdmin();
  const { trees } = useCategories(); // vuelve a calcular los ids de categoría si cambia el árbol

  const rows = useMemo(
    () => (data.publications ?? []).map((r) => ({ ...r, categoryId: getCategoryIdByDbId(r.categoryDbId) ?? r.categoryId, status: publicationStatus(r) })),
    [data.publications, trees], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const replace = useCallback((p) => {
    if (!p) return;
    setData('publications', (list) => ((list ?? []).some((x) => x.apiId === p.apiId) ? list.map((x) => (x.apiId === p.apiId ? p : x)) : [p, ...(list ?? [])]));
  }, [setData]);

  /** Crea (row = null) o edita una publicación. values: { kind, seller, name, categoryId, price, stock } */
  const save = useCallback(async (row, values) => {
    const categoriaId = getCategoryDbId(values.categoryId);
    const body = { nombre: values.name, categoriaId, precio: Math.round(Number(values.price) || 0), stock: Number.isInteger(values.stock) ? values.stock : null };
    if (!row) {
      const sellerRut = (data.publications ?? []).find((p) => p.seller === values.seller)?.sellerRut
        ?? (data.companies ?? []).find((c) => c.name === values.seller)?.ownerRut;
      const p = await act(() => createAdminPublication({ ...body, vendedorRut: sellerRut ?? values.seller }), 'publications');
      replace(p);
      return p?.id ?? null;
    }
    replace(await act(() => updateAdminPublication(row.apiId, body), 'publications'));
    return row.id;
  }, [data.publications, data.companies, act, replace]);

  const setState = useCallback(async (row, estado, motivo = null) => replace(await act(() => setPublicationState(row.apiId, estado, motivo), 'publications')), [act, replace]);
  const suspend = useCallback((row, reason, note) => setState(row, 'Suspendido', reasonOf(reason, note)), [setState]);
  const reactivate = useCallback((row) => setState(row, row.draft ? 'Inactivo' : 'Activo'), [setState]);
  /** Baja lógica: deja de mostrarse, pero se conserva (las ventas anteriores la referencian). */
  const remove = useCallback((row) => setState(row, 'Eliminado'), [setState]);
  const restore = useCallback((row) => setState(row, 'Activo'), [setState]);

  return { rows, save, suspend, reactivate, remove, restore };
}

