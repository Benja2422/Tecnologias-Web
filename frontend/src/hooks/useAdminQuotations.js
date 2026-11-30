import { useCallback, useMemo } from 'react';
import { useAdmin } from '../contexts/AdminContext';
import { deleteAdminQuotation, manageAdminQuotations, renewQuotation, setQuotationState } from '../services/adminService';
import { cycleDay, daysLeft, deleteOn, effectiveStatus, getQuoteTotals, isPurged, quoteLines, validUntil, weeksSinceExpiry } from '../utils/quotations';

const LIFECYCLE_KEY = 'todomart.quotesLifecycle';
const DAY = 86400000;
export const LIFECYCLE_EVERY_DAYS = 7; // la limpieza automática (F_GESTIONAR_COTIZACIONES) corre una vez por semana

/** Última ejecución de la limpieza en este navegador ({ at, removed }). La primera vez se asume una de hace 3 días. */
export function readLifecycle() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(LIFECYCLE_KEY));
    if (saved?.at) return saved;
  } catch { /* sin almacenamiento */ }
  return { at: new Date(Date.now() - 3 * DAY).toISOString(), removed: 0, auto: true };
}
const writeLifecycle = (value) => { try { window.localStorage.setItem(LIFECYCLE_KEY, JSON.stringify(value)); } catch { /* ignorar */ } };
const DB_STATUS = { Aceptada: 'Aceptada por el cliente' };

/**
 * Cotizaciones de toda la plataforma (GET /api/admin/cotizaciones):
 * { key, id, createdAt, buyer, seller, lines, total, quotedTotal, status: Solicitada | Respondida | Aceptada | Rechazada | Expirada | Por eliminar,
 *   stored, message, reply, validUntil, deleteOn, daysLeft, cycleDay, adjustWeeks, orderId, renewedAt }
 * Acciones en la base: setStatus (TRG_COTIZACION_ESTADO valida la transición), renew (+15 días), remove, purge (F_GESTIONAR_COTIZACIONES).
 */
export function useAdminQuotations() {
  const { data, setData, act } = useAdmin();

  const rows = useMemo(() => {
    const now = new Date();
    return (data.quotations ?? []).map((q) => {
      const purged = isPurged(q, now);
      return {
        key: `q:${q.id}`, source: 'plataforma', id: q.id, apiId: q.apiId, createdAt: q.createdAt, renewedAt: q.renewedAt ?? null, stored: q.status,
        buyer: q.buyer.name, buyerType: 'Cliente', seller: q.seller.name, message: q.message, reply: q.reply?.text ?? null, raw: q,
        status: purged ? 'Por eliminar' : effectiveStatus(q, now), lines: quoteLines(q, now), total: getQuoteTotals(q, now).total,
        quotedTotal: q.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0), validUntil: validUntil(q), deleteOn: deleteOn(q),
        daysLeft: daysLeft(q, now), cycleDay: Math.min(45, cycleDay(q, now)), adjustWeeks: effectiveStatus(q, now) === 'Expirada' ? weeksSinceExpiry(q, now) : 0,
        orderId: q.orderId ?? null,
      };
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data.quotations]);

  const replace = useCallback((q) => { if (q) setData('quotations', (list) => (list ?? []).map((x) => (x.id === q.id ? q : x))); }, [setData]);

  /** Fuerza un estado guardado (Solicitada | Respondida | Aceptada | Rechazada). */
  const setStatus = useCallback(async (row, status) => replace(await act(() => setQuotationState(row.apiId, DB_STATUS[status] ?? status), 'quotations')), [act, replace]);

  /** Renueva la vigencia: 15 días desde hoy (una expirada vuelve a quedar Solicitada). */
  const renew = useCallback(async (row) => replace(await act(() => renewQuotation(row.apiId), 'quotations')), [act, replace]);

  const remove = useCallback(async (row) => {
    setData('quotations', (list) => (list ?? []).filter((x) => x.id !== row.id));
    await act(() => deleteAdminQuotation(row.apiId), 'quotations');
  }, [setData, act]);

  /** Ejecuta F_GESTIONAR_COTIZACIONES (expira, reajusta y elimina las de 45 días). Devuelve { at, removed, auto }. */
  const purge = useCallback((auto = false) => {
    const removed = rows.filter((r) => r.status === 'Por eliminar').length;
    const run = { at: new Date().toISOString(), removed, auto };
    writeLifecycle(run);
    act(async () => setData('quotations', await manageAdminQuotations()), 'quotations');
    return run;
  }, [rows, act, setData]);

  return { rows, setStatus, renew, remove, purge };
}
