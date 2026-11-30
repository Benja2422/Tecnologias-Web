import { useCallback, useMemo } from 'react';
import { useAdmin } from '../contexts/AdminContext';
import { cancelAdminOrder, restoreAdminOrder, toAdminOrder, updateAdminDispatch } from '../services/adminService';

/** "Tarjeta ···· 3456" · "Transferencia (TRF-…)" */
export function paymentLabel(p) {
  if (!p) return '—';
  return p.method === 'transferencia' ? `Transferencia${p.code ? ` (${p.code})` : ''}` : `${p.brand ?? 'Tarjeta'} ···· ${p.last4 ?? '••••'}`;
}

/**
 * Todos los pedidos de la plataforma (GET /api/admin/pedidos) con sus reclamos, en el formato común del administrador:
 * { key, id, createdAt, buyer, seller, items: [{ name, quantity, unitPrice, kind, weightKg }], subtotal, shippingName, shippingCost,
 *   total, neto, iva, payment, address, carrier, tracking, needsShipping, region, commune, discount, shippedAt, deliveredAt,
 *   status: Recibido | En preparación | Enviado | Entregado | Anulado, cancelled, returns: [{ id, product, reason, status, amount, at }], refunded }
 * Acciones en la base: setStatus (F_AVANZAR_DESPACHO), setShipping (empresa y seguimiento), cancel (anula la orden), restore.
 */
export function useAdminOrders() {
  const { data, setData, act } = useAdmin();

  const rows = useMemo(() => {
    const claimsByOrder = new Map();
    (data.claims ?? []).forEach((c) => claimsByOrder.set(c.orderId, [...(claimsByOrder.get(c.orderId) ?? []), c]));
    return (data.orders ?? []).map((p) => toAdminOrder(p, claimsByOrder.get(String(p.id)) ?? []))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [data.orders, data.claims]);

  const replace = useCallback((p) => { if (p) setData('orders', (list) => (list ?? []).map((x) => (x.id === p.id ? p : x))); }, [setData]);

  const setStatus = useCallback(async (row, status) => {
    if (status === 'Recibido') return;
    replace(await act(() => updateAdminDispatch(row.apiId, { estado: status, empresa: row.carrier, codigo: row.tracking }), 'orders'));
  }, [act, replace]);

  /** Guarda empresa de transporte y seguimiento sin cambiar el estado del despacho. */
  const setShipping = useCallback(async (row, { carrier, tracking }) => {
    const estado = row.status === 'Recibido' ? 'En preparación' : row.status;
    replace(await act(() => updateAdminDispatch(row.apiId, { estado, empresa: carrier || null, codigo: tracking || null }), 'orders'));
  }, [act, replace]);

  const cancel = useCallback(async (row, reason, note) => {
    const motivo = [reason, (note ?? '').trim()].filter(Boolean).join(': ');
    replace(await act(() => cancelAdminOrder(row.apiId, motivo), 'orders'));
  }, [act, replace]);

  const restore = useCallback(async (row) => replace(await act(() => restoreAdminOrder(row.apiId), 'orders')), [act, replace]);

  return { rows, setStatus, setShipping, cancel, restore };
}
