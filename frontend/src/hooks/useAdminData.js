import { useMemo } from 'react';
import { useAdminOrders } from './useAdminOrders';
import { useAdminCatalog } from './useAdminCatalog';
import { useModerationFeed } from './useModerationFeed';
import { useModeration } from '../contexts/ModerationContext';
import { useAdminQuotations } from './useAdminQuotations';

/**
 * Todos los datos que usan el dashboard y el módulo de consultas (desde la base): pedidos, catálogo, preguntas,
 * conversaciones, reseñas visibles (sin las ocultas por moderación), cotizaciones y la lista de tiendas (sellers).
 */
export function useAdminData() {
  const { rows: orders } = useAdminOrders();
  const { rows: catalog } = useAdminCatalog();
  const { questions, conversations, reviews } = useModerationFeed();
  const { isVisible } = useModeration();
  const { rows: quotations } = useAdminQuotations();
  // Todas las tiendas que aparecen en el catálogo o en las ventas
  const sellers = useMemo(() => [...new Set([...catalog.map((r) => r.seller), ...orders.map((o) => o.seller)])].filter((s) => s && s !== '—').sort((a, b) => a.localeCompare(b, 'es')), [catalog, orders]);
  return useMemo(() => ({
    sellers, orders, catalog, questions: questions.filter((q) => isVisible(q.key)), conversations,
    reviews: reviews.filter((r) => isVisible(r.key)), quotations,
  }), [sellers, orders, catalog, questions, conversations, reviews, quotations, isVisible]);
}
