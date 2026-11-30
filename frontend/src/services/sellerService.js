import { api } from './api';

const iso = (d) => (d ? new Date(d).toISOString() : null);
// Estado del pedido (V_ESTADO_PEDIDO); "En reparto" se muestra como Enviado
const STATUS = { 'Recibido': 'Recibido', 'En preparación': 'En preparación', 'Enviado': 'Enviado', 'Entregado': 'Entregado' };

/** PedidoDto (venta) → pedido del panel de emprendedor. */
export function toSellerOrder(p) {
  const d = p.direccion;
  return {
    id: String(p.id),
    apiId: p.id,
    createdAt: iso(p.fecha),
    buyer: { name: p.cliente, type: p.clienteRut },
    status: STATUS[p.estadoPedido] ?? 'Recibido',
    address: d ? { street: `${d.calle} ${d.numero}${d.depto ? `, ${d.depto}` : ''}`, commune: d.comuna, region: d.region ?? '' } : null,
    items: p.items.map((l) => ({ itemId: String(l.publicacionId), name: l.nombre, quantity: l.cantidad, unitPrice: l.precio, kind: l.tipo === 'Servicio' ? 'servicio' : 'producto' })),
    shipping: p.metodoEnvio || p.empresaTransporte
      ? { method: p.metodoEnvio ? (p.metodoEnvio === 'Express' ? 'express' : 'estandar') : 'retiro', cost: p.envio, carrier: p.empresaTransporte, tracking: p.codigoSeguimiento }
      : null,
    total: p.total,
    cancelled: p.estadoOrden === 'Cancelada' || p.estadoPedido === 'Anulado' ? { reason: p.nota ?? 'Pedido anulado', note: '', at: null } : null,
  };
}

export const listSales = () => api('/api/emprendedor/pedidos').then((l) => l.map(toSellerOrder));
/** estado: En preparación | Enviado | Entregado; empresa y código son obligatorios para Enviado (salvo retiro). */
export const updateDispatch = (id, { estado, empresa, codigo }) =>
  api(`/api/emprendedor/pedidos/${id}/despacho`, { method: 'PUT', body: { estado, empresa: empresa || null, codigo: codigo || null } }).then(toSellerOrder);

const toQuestion = (q) => ({
  id: String(q.id), apiId: q.id, askedAt: iso(q.fecha), buyer: { name: q.cliente, type: 'Cliente' },
  itemId: String(q.publicacionId), product: q.publicacion, text: q.texto,
  answer: q.respuesta ? { text: q.respuesta, at: iso(q.fechaRespuesta) } : null,
});
export const listQuestions = () => api('/api/emprendedor/preguntas').then((l) => l.map(toQuestion));
export const answerQuestion = (id, texto) => api(`/api/emprendedor/preguntas/${id}/respuesta`, { method: 'PUT', body: { texto } }).then(toQuestion);

const toReview = (r) => ({
  id: r.id, createdAt: iso(r.fecha), buyer: r.cliente, target: r.objetivo,
  // el panel distingue servicio/producto por el prefijo del id
  itemId: r.itemId ? `${r.tipo === 'Servicio' ? 's' : 'p'}-${r.itemId}` : null,
  rating: r.puntaje, comment: r.comentario ?? '',
});
export const listReviews = () => api('/api/emprendedor/resenas').then((l) => l.map(toReview));

export const getCompany = () => api('/api/emprendedor/empresa');
export const saveCompany = (body) => api('/api/emprendedor/empresa', { method: 'PUT', body });
