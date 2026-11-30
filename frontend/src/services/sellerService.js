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

// ---------- Ofertas (OFERTA + ITEM_OFERTA: porcentaje sobre todos los ítems de la publicación) ----------
const toOffer = (o) => ({ id: o.id, publicationId: o.publicacionId, percent: o.porcentaje, startsAt: new Date(o.inicio).toISOString(), endsAt: new Date(o.termino).toISOString(), endedAt: o.estado === 'Inactiva' ? new Date(o.termino).toISOString() : null });
export const listOffers = () => api('/api/emprendedor/ofertas').then((l) => l.map(toOffer));
const local = (iso) => { const d = new Date(iso); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`; };
export const createOffer = ({ publicationId, percent, startsAt, endsAt }) =>
  api('/api/emprendedor/ofertas', { method: 'POST', body: { publicacionId: publicationId, porcentaje: percent, inicio: local(startsAt), termino: local(endsAt) } }).then(toOffer);
export const endOfferApi = (id) => api(`/api/emprendedor/ofertas/${id}/terminar`, { method: 'PUT' }).then(toOffer);

// ---------- Tarifas de despacho (TARIFA_ENVIO) ----------
const toRates = (t) => ({
  regions: Object.fromEntries(t.regiones.map((z) => [z.region, { estandar: z.estandar, express: z.express }])),
  communes: t.comunas.map((z) => ({ region: z.region, commune: z.comuna, communeId: z.comunaId, estandar: z.estandar, express: z.express })),
  gratisDesde: t.gratisDesde, kgIncluidos: t.kgIncluidos, porKgExtra: t.porKgExtra,
});
export const getShippingRates = () => api('/api/emprendedor/tarifas').then(toRates);
export const saveShippingRates = (rates) => api('/api/emprendedor/tarifas', {
  method: 'PUT',
  body: {
    regiones: Object.entries(rates.regions).filter(([, z]) => z && (z.estandar || z.express)).map(([region, z]) => ({ region, estandar: Number(z.estandar) || 0, express: Number(z.express) || 0 })),
    comunas: rates.communes.map((c) => ({ region: c.region, comunaId: c.communeId ?? null, comuna: c.commune, estandar: Number(c.estandar) || 0, express: Number(c.express) || 0 })),
    gratisDesde: Number(rates.gratisDesde) || 0, kgIncluidos: Number(rates.kgIncluidos) || 0, porKgExtra: Number(rates.porKgExtra) || 0,
  },
}).then(toRates);
