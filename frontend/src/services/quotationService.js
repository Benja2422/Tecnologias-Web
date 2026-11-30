import { api } from './api';
import { formatRut } from '../utils/validators';

// Las fotos de la base apuntan a archivos del servidor; si no son una URL pública, se muestra el placeholder.
const imageUrl = (url) => (url && /^https?:\/\//.test(url) ? url : null);
// Las fechas de la base son días (yyyy-mm-dd): se leen a mediodía local para que no cambien de día por la zona horaria.
const day = (d) => (d ? new Date(`${d}T12:00:00`).toISOString() : null);
const STATUS = { 'Aceptada por el cliente': 'Aceptada' };

export const quotationCode = (n) => `COT-${String(n).padStart(5, '0')}`;
export const quotationNumber = (code) => Number(String(code).replace(/\D/g, '')) || null;

/** CotizacionDto → cotización de las pantallas (cliente, emprendedor y administrador). */
export function toQuotation(c) {
  const status = STATUS[c.estado] ?? c.estado;
  const updated = day(c.fechaActualizacion);
  // Si el administrador renovó la vigencia, el ciclo de 15/45 días parte en la renovación
  const cycle = new Date(new Date(`${c.fechaExpiracion}T12:00:00`).getTime() - 15 * 86400000);
  const renewedAt = cycle > new Date(`${c.fechaCreacion}T12:00:00`) ? cycle.toISOString() : null;
  return {
    id: quotationCode(c.id),
    apiId: c.id,
    createdAt: day(c.fechaCreacion),
    updatedAt: updated,
    expiresAt: day(c.fechaExpiracion),
    renewedAt,
    status,
    buyer: { id: c.clienteRut, name: c.cliente, rut: formatRut(c.clienteRut), type: 'Cliente' },
    seller: { id: c.vendedorRut, name: c.vendedor ?? '—', rut: c.vendedorRut ? formatRut(c.vendedorRut) : '' },
    items: c.items.map((l) => ({
      productId: String(l.publicacionId), itemId: l.itemId, name: l.nombre, detail: l.detalle ?? '', image: imageUrl(l.imagen),
      quantity: l.cantidad, unitPrice: l.precio, listPrice: l.precioVigente > l.precio ? l.precioVigente : null,
      currentPrice: l.precioVigente, stock: l.stock,
    })),
    message: c.mensaje ?? '',
    reply: c.respuesta ? { text: c.respuesta, at: updated } : null,
    respondedAt: status !== 'Solicitada' && c.respuesta ? updated : null,
    decidedAt: status === 'Aceptada' || status === 'Rechazada' ? updated : null,
    orderId: c.ordenId ? String(c.ordenId) : null,
    totals: { neto: c.total - c.iva, iva: c.iva, total: c.total },
  };
}

const list = (path) => api(path).then((l) => l.map(toQuotation));

// Cliente
export const listMyQuotations = () => list('/api/cotizaciones');
export const createQuotation = ({ items, message }) =>
  api('/api/cotizaciones', { method: 'POST', body: { items: items.map((l) => ({ itemId: l.itemId, cantidad: l.quantity })), mensaje: message || null } })
    .then(toQuotation);
export const decideQuotation = (apiId, accept) =>
  api(`/api/cotizaciones/${apiId}/decision`, { method: 'PUT', body: { aceptar: accept } }).then(toQuotation);

// Emprendedor
export const listSellerQuotations = () => list('/api/emprendedor/cotizaciones');
/** prices: { itemId: precio con IVA } (opcional) */
export const respondQuotation = (apiId, { text, prices }) =>
  api(`/api/emprendedor/cotizaciones/${apiId}/respuesta`, { method: 'PUT', body: { respuesta: text, precios: prices ?? null } }).then(toQuotation);

// Administrador
export const listAllQuotations = () => list('/api/admin/cotizaciones');
export const deleteQuotation = (apiId) => api(`/api/admin/cotizaciones/${apiId}`, { method: 'DELETE' });
export const manageQuotations = () => api('/api/admin/cotizaciones/gestionar', { method: 'POST' }).then((l) => l.map(toQuotation));
