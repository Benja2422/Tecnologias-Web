import { api } from './api';
import { toOrder } from './orderService';
import { toQuotation } from './quotationService';
import { toClaim } from './claimService';
import { getCategoryIdByDbId } from '../utils/categoryStore';
import { formatRut } from '../utils/validators';

// Conversiones de la API del administrador (/api/admin/…) al formato de filas de sus pantallas.
const imageUrl = (url) => (url && /^https?:\/\//.test(url) ? url : null);
const day = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toISOString() : null);
const iso = (d) => (d ? new Date(d).toISOString() : null);
const dmy = (d) => { if (!d) return ''; const [y, m, dd] = String(d).slice(0, 10).split('-'); return `${dd}/${m}/${y}`; };
const ANULADO = 'Anulado: ';

// ---------- Publicaciones ----------
export function toAdminPublication(p) {
  const kind = p.tipo === 'Servicio' ? 'servicio' : 'producto';
  const onOffer = p.precioVigente > 0 && p.precioVigente < p.precio;
  return {
    key: `p:${p.id}`, source: 'tienda', id: String(p.id), apiId: p.id, kind, name: p.nombre, sku: String(p.id),
    seller: p.vendedor, sellerRut: p.vendedorRut, categoryId: getCategoryIdByDbId(p.categoriaId) ?? `cat-${p.categoriaId}`, categoryDbId: p.categoriaId,
    price: onOffer ? p.precioVigente : p.precio, basePrice: p.precio, originalPrice: onOffer ? p.precio : null,
    stock: kind === 'servicio' ? null : p.stock ?? 0, hasVariants: p.variantes > 1, image: imageUrl(p.imagen), href: `/producto/${p.id}`,
    suspended: p.estado === 'Suspendido' ? { reason: p.motivoModeracion ?? 'Moderación', note: '', at: null } : null,
    storeSuspended: p.vendedorSuspendido, removed: p.estado === 'Eliminado', draft: p.estado === 'Inactivo', createdAt: day(p.fecha),
  };
}
export const listAdminPublications = () => api('/api/admin/publicaciones').then((l) => l.map(toAdminPublication));
export const createAdminPublication = (body) => api('/api/admin/publicaciones', { method: 'POST', body }).then(toAdminPublication);
export const updateAdminPublication = (id, body) => api(`/api/admin/publicaciones/${id}`, { method: 'PUT', body }).then(toAdminPublication);
export const setPublicationState = (id, estado, motivo = null) => api(`/api/admin/publicaciones/${id}/estado`, { method: 'PUT', body: { estado, motivo } }).then(toAdminPublication);

// ---------- Pedidos ----------
const weightOf = (detail) => { const m = /peso(?: kg)?:\s*([\d.,]+)/i.exec(detail ?? ''); return m ? Number(m[1].replace(',', '.')) : 0; };
const STATUS = { 'Recibido': 'Recibido', 'En preparación': 'En preparación', 'Enviado': 'Enviado', 'Entregado': 'Entregado', 'Anulado': 'Anulado' };

/** PedidoDto + reclamos de la orden → fila del panel de pedidos (y del dashboard y las consultas). */
export function toAdminOrder(p, claims = []) {
  const o = toOrder(p);
  const nota = p.nota ?? '';
  const cancelled = p.estadoOrden === 'Cancelada'
    ? { reason: nota.includes(ANULADO) ? nota.slice(nota.indexOf(ANULADO) + ANULADO.length) : 'Anulado', note: '', at: null }
    : null;
  const returns = claims.flatMap((c) => c.items.map((l) => ({
    id: `${c.id}/${l.itemId}`, product: l.name, reason: l.reason,
    status: l.dbStatus === 'Aprobado' ? 'Aceptada' : l.dbStatus === 'Rechazado' ? 'Rechazada' : 'Pendiente',
    amount: l.refund ?? 0, at: c.closedAt ?? c.openedAt,
  })));
  const d = p.direccion;
  return {
    key: `o:${p.id}`, source: 'plataforma', id: String(p.id), apiId: p.id, createdAt: iso(p.fecha),
    buyer: p.cliente, buyerRut: p.clienteRut, seller: p.vendedor ?? '—', sellerRut: p.vendedorRut,
    items: p.items.map((l) => ({
      name: l.nombre, detail: l.detalle, quantity: l.cantidad, unitPrice: l.precio, listPrice: l.precioLista > l.precio ? l.precioLista : null,
      kind: l.tipo === 'Servicio' ? 'servicio' : 'producto', weightKg: weightOf(l.detalle),
    })),
    subtotal: p.subtotal, discount: p.descuento, shippingName: o.shipping?.name ?? null, shippingCost: p.envio,
    total: p.total, neto: p.total - p.iva, iva: p.iva,
    payment: o.payment, address: d ? [`${d.calle} ${d.numero}`, d.depto, d.comuna, d.region].filter(Boolean).join(', ') : null,
    region: d?.region ?? null, commune: d?.comuna ?? null,
    carrier: p.empresaTransporte, tracking: p.codigoSeguimiento, needsShipping: p.items.some((l) => l.tipo !== 'Servicio'),
    shippedAt: day(p.fechaDespacho), deliveredAt: day(p.fechaEntrega), timeline: o.timeline,
    status: cancelled ? 'Anulado' : STATUS[p.estadoPedido] ?? 'Recibido', cancelled, returns,
    refunded: returns.filter((r) => r.status === 'Aceptada').reduce((s, r) => s + r.amount, 0),
    quotationId: o.quotationId,
  };
}
export const listAdminOrders = () => api('/api/admin/pedidos');
export const updateAdminDispatch = (id, body) => api(`/api/admin/pedidos/${id}/despacho`, { method: 'PUT', body });
export const cancelAdminOrder = (id, motivo) => api(`/api/admin/pedidos/${id}/anular`, { method: 'PUT', body: { motivo } });
export const restoreAdminOrder = (id) => api(`/api/admin/pedidos/${id}/restaurar`, { method: 'PUT' });
export const listAdminClaims = () => api('/api/admin/reclamos').then((l) => l.map(toClaim));

// ---------- Cotizaciones ----------
export const listAdminQuotations = () => api('/api/admin/cotizaciones').then((l) => l.map(toQuotation));
export const setQuotationState = (id, estado) => api(`/api/admin/cotizaciones/${id}/estado`, { method: 'PUT', body: { estado } }).then(toQuotation);
export const renewQuotation = (id) => api(`/api/admin/cotizaciones/${id}/renovar`, { method: 'PUT' }).then(toQuotation);
export const deleteAdminQuotation = (id) => api(`/api/admin/cotizaciones/${id}`, { method: 'DELETE' });
export const manageAdminQuotations = () => api('/api/admin/cotizaciones/gestionar', { method: 'POST' }).then((l) => l.map(toQuotation));

// ---------- Empresas ----------
export function toAdminCompany(e) {
  return {
    id: e.rut, apiRut: e.rut, source: 'plataforma', name: e.nombre, rut: formatRut(e.rut), giro: e.giro ?? '', email: e.correo ?? '',
    website: e.paginaWeb ?? null, phone: e.telefono ? String(e.telefono) : '', description: e.giro ?? '',
    owner: { name: e.dueno, run: formatRut(e.duenoRut), email: e.duenoCorreo ?? '', birthDate: dmy(e.duenoNacimiento) },
    ownerRut: e.duenoRut, stores: [], createdAt: day(e.fechaRegistro),
    suspended: e.estado === 'Suspendida' ? { reason: e.motivoSuspension ?? 'Suspendida', note: '', at: null } : null,
    publications: e.publicaciones, orders: e.pedidos, sales90: Number(e.ventas90), lastSale: iso(e.ultimaVenta),
    rating: e.calificacion != null ? Number(e.calificacion) : null, reviews: e.resenas,
  };
}
export const listAdminCompanies = () => api('/api/admin/empresas').then((l) => l.map(toAdminCompany));
const companyBody = (v) => ({ rut: v.rut, nombre: v.name, giro: v.giro || null, paginaWeb: v.website || null, duenoRut: v.owner.run });
export const createAdminCompany = (v) => api('/api/admin/empresas', { method: 'POST', body: companyBody(v) }).then(toAdminCompany);
export const updateAdminCompany = (rut, v) => api(`/api/admin/empresas/${encodeURIComponent(rut)}`, { method: 'PUT', body: companyBody(v) }).then(toAdminCompany);
export const suspendAdminCompany = (rut, motivo) => api(`/api/admin/empresas/${encodeURIComponent(rut)}/suspender`, { method: 'PUT', body: { motivo } }).then(toAdminCompany);
export const reactivateAdminCompany = (rut) => api(`/api/admin/empresas/${encodeURIComponent(rut)}/reactivar`, { method: 'PUT' }).then(toAdminCompany);
export const deleteAdminCompany = (rut) => api(`/api/admin/empresas/${encodeURIComponent(rut)}`, { method: 'DELETE' });

// ---------- Moderación ----------
export const getModeration = () => api('/api/admin/moderacion');
export const setHidden = (tipo, id, ocultar, motivo = null) => api(`/api/admin/moderacion/${tipo}/${encodeURIComponent(id)}`, { method: 'PUT', body: { ocultar, motivo } });
export const deleteContent = (tipo, id) => api(`/api/admin/moderacion/${tipo}/${encodeURIComponent(id)}`, { method: 'DELETE' });
