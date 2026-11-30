import { api } from './api';

const imageUrl = (url) => (url && /^https?:\/\//.test(url) ? url : null);
const day = (d) => (d ? new Date(`${d}T12:00:00`).toISOString() : null);

export const claimCode = (n) => `RCL-${String(n).padStart(5, '0')}`;

// Estado global (RECLAMO.Estado) → estado de la pantalla del cliente
const STATUS = { Abierto: 'Pendiente', 'En Revisión': 'En análisis', 'Resuelto Total': 'Resuelto', 'Resuelto Parcial': 'Resuelto', Rechazado: 'Resuelto' };

const itemStatus = (l) => {
  if (l.estado === 'Pendiente') return 'En revisión';
  if (l.estado === 'Rechazado') return 'Rechazado';
  return l.reembolso ? 'Aprobado - Reembolso Emitido' : 'Aprobado';
};

/** ReclamoDto → reclamo del cliente (Devoluciones y reembolsos). */
export function toClaim(r) {
  return {
    id: claimCode(r.id),
    apiId: r.id,
    openedAt: day(r.fechaApertura),
    closedAt: day(r.fechaCierre),
    orderId: String(r.ordenId),
    type: r.tipo === 'R' ? 'Reembolso' : 'Devolución',
    status: STATUS[r.estado] ?? r.estado,
    dbStatus: r.estado,
    buyer: { id: r.clienteRut, name: r.cliente },
    seller: { id: r.vendedorRut, name: r.vendedor },
    items: r.items.map((l) => ({
      id: String(l.itemId), itemId: l.itemId, productId: String(l.publicacionId), name: l.nombre, detail: l.detalle ?? '',
      image: imageUrl(l.imagen), quantity: l.cantidad, reason: l.motivo, dbStatus: l.estado, status: itemStatus(l),
      requested: l.montoSolicitado, refund: l.reembolso, refundStatus: l.estadoReembolso,
    })),
  };
}

// Estado de una línea → estado de la pantalla "Devoluciones" del emprendedor
const RETURN_STATUS = { Pendiente: 'Pendiente', Aprobado: 'Aceptada', Rechazado: 'Rechazada' };

/** Reclamos recibidos → una fila por producto reclamado (panel del emprendedor). */
export const toSellerReturns = (claims) => claims.flatMap((c) => c.items.map((l) => ({
  id: `${c.id}/${l.itemId}`, claimId: c.apiId, itemId: l.itemId, createdAt: c.openedAt,
  buyer: { name: c.buyer.name, type: c.type }, orderId: c.orderId, product: l.name, quantity: l.quantity, reason: l.reason,
  status: RETURN_STATUS[l.dbStatus] ?? l.dbStatus,
  resolution: l.dbStatus === 'Pendiente' ? null : {
    comment: l.dbStatus === 'Aprobado' ? (l.refund ? `Reembolso de $${l.refund.toLocaleString('es-CL')} (${l.refundStatus}).` : 'Solicitud aprobada.') : 'Solicitud rechazada.',
    at: c.closedAt,
  },
})));

export const listMyClaims = () => api('/api/reclamos').then((l) => l.map(toClaim));
export const getClaim = (apiId) => api(`/api/reclamos/${apiId}`).then(toClaim);
/** type: 'D' (devolver el producto) | 'R' (solo reembolso); items: [{ itemId, quantity, reason }] */
export const createClaim = ({ orderId, type, items }) => api('/api/reclamos', {
  method: 'POST',
  body: { ordenId: Number(orderId), tipo: type, items: items.map((l) => ({ itemId: l.itemId, cantidad: l.quantity, motivo: l.reason })) },
}).then(toClaim);

export const listSellerClaims = () => api('/api/emprendedor/reclamos').then((l) => l.map(toClaim));
export const resolveSellerClaim = (claimId, itemId, approve) =>
  api(`/api/emprendedor/reclamos/${claimId}/items/${itemId}`, { method: 'PUT', body: { aprobar: approve } }).then(toClaim);

export const listAllClaims = () => api('/api/admin/reclamos').then((l) => l.map(toClaim));
export const resolveClaimAsAdmin = (claimId, itemId, approve) =>
  api(`/api/admin/reclamos/${claimId}/items/${itemId}`, { method: 'PUT', body: { aprobar: approve } }).then(toClaim);
