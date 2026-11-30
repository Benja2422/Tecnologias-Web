import { api, query } from './api';
import { SHIPPING_METHODS } from '../utils/cart';
import { fromApi as addressFromApi } from './addressService';
import { quotationCode } from './quotationService';

const STEP = { 'Recibido': 0, 'En preparación': 1, 'Enviado': 2, 'Entregado': 3 };
const iso = (d) => (d ? new Date(d).toISOString() : null);

/** PedidoDto de la API → pedido de "Mis pedidos" / detalle / confirmación. */
// Un pedido que pagó una cotización la nombra en ORDEN.Nota ("Cotización N° 1001")
const quoteOf = (nota) => { const m = /Cotización N° (\d+)/.exec(nota ?? ''); return m ? quotationCode(Number(m[1])) : null; };

export function toOrder(p) {
  const step = STEP[p.estadoPedido] ?? 0;
  const method = SHIPPING_METHODS.find((m) => m.api && m.api === p.metodoEnvio);
  const card = p.metodoPago && p.metodoPago !== 'Transferencia';
  return {
    id: String(p.id),
    number: p.id,
    createdAt: iso(p.fecha),
    status: p.estadoOrden === 'Cancelada' ? 'cancelado' : 'activo',
    statusLabel: p.estadoPedido,
    timeline: {
      confirmado: iso(p.fecha),
      preparando: step >= 1 ? iso(p.fecha) : null,
      enviado: step >= 2 ? iso(p.fechaDespacho ?? p.fecha) : null,
      entregado: step >= 3 ? iso(p.fechaEntrega ?? p.fechaDespacho ?? p.fecha) : null,
    },
    cancelled: p.estadoOrden === 'Cancelada' ? { reason: p.nota ?? 'Pedido anulado', at: null } : null,
    carrier: p.empresaTransporte,
    tracking: p.codigoSeguimiento,
    seller: { id: p.vendedorRut, name: p.vendedor },
    quotationId: quoteOf(p.nota),
    recipient: p.cliente,
    phone: '',
    items: p.items.map((l) => ({
      productId: String(l.publicacionId), itemId: l.itemId, kind: l.tipo === 'Servicio' ? 'servicio' : 'producto',
      name: l.nombre, detail: l.detalle, image: null, quantity: l.cantidad, unitPrice: l.precio,
      listPrice: l.precioLista > l.precio ? l.precioLista : null, subtotal: l.precio * l.cantidad,
    })),
    shipping: p.metodoEnvio ? { id: method?.id ?? 'estandar', name: method?.name ?? `Envío ${p.metodoEnvio}`, price: p.envio, eta: method?.eta ?? '' } : null,
    address: p.direccion ? addressFromApi(p.direccion) : null,
    estimatedDelivery: method && step < 3 ? {
      from: new Date(new Date(p.fecha).getTime() + method.minDays * 86400000).toISOString(),
      to: new Date(new Date(p.fecha).getTime() + method.maxDays * 86400000).toISOString(),
    } : null,
    totals: { subtotal: p.subtotal, discount: p.descuento, shipping: p.envio, neto: p.total - p.iva, iva: p.iva, total: p.total },
    note: p.nota,
    payment: card
      ? { method: 'tarjeta', last4: p.digitosTarjeta, brand: p.marcaTarjeta, holder: p.cliente }
      : { method: 'transferencia', code: p.codigoTransaccion },
  };
}

export const quoteShipping = (sellerRut, communeId, subtotal) =>
  api(`/api/pedidos/envio${query({ vendedor: sellerRut, comunaId: communeId, subtotal })}`);

export const listOrders = async () => (await api('/api/pedidos')).map(toOrder);
export const getOrder = async (id) => toOrder(await api(`/api/pedidos/${id}`));

/** Marca de la tarjeta según su primer dígito. */
const brandOf = (last4, first) => ({ 4: 'Visa', 5: 'Mastercard', 3: 'American Express' }[first] ?? 'Tarjeta');

/** POST /api/pedidos. lines: líneas del carrito; method: SHIPPING_METHODS; payment: { method, last4, first } */
export async function createOrder({ lines, addressId, method, payment, quotationId = null }) {
  const body = {
    items: quotationId ? [] : lines.map((l) => ({ itemId: l.itemId, cantidad: l.quantity })),
    cotizacionId: quotationId,
    direccionId: method?.api ? addressId : null,
    metodoEnvio: method?.api ?? null,
    pago: payment.method === 'tarjeta'
      ? { metodo: 'Tarjeta de Crédito', marca: brandOf(payment.last4, payment.first), digitos: payment.last4 }
      : { metodo: 'Transferencia', banco: 'Transferencia bancaria' },
  };
  return toOrder(await api('/api/pedidos', { method: 'POST', body }));
}
