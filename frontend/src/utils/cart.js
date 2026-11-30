// Reglas del carrito y del pedido. Como en la base (ORDEN), los precios incluyen IVA:
// Total = Subtotal - descuento + envío; el IVA (19 %) es el que va incluido en ese total.
export const IVA_RATE = 0.19;

/** Neto de un monto con IVA incluido, igual que la base: TRUNC(total / 1,19) en enteros (sin errores de coma flotante). */
export const netoDe = (total) => Math.floor((total * 100) / 119);
/** IVA incluido en un monto bruto (ORDEN.IVA = Total - neto). */
export const ivaIncluido = (total) => total - netoDe(total);

export const DEFAULT_SELLER = { id: 'techstore', name: 'TechStore' };

// `api`: valor de DESPACHO.Metodo_envio (null = retiro, sin despacho). El precio lo calcula la base (F_COSTO_ENVIO_ZONA).
export const SHIPPING_METHODS = [
  { id: 'estandar', api: 'Estándar', name: 'Envío estándar', price: 3990, eta: '3-5 días hábiles', minDays: 3, maxDays: 5 },
  { id: 'express', api: 'Express', name: 'Envío express', price: 7990, eta: '1-2 días hábiles', minDays: 1, maxDays: 2 },
  { id: 'retiro', api: null, name: 'Retiro en tienda', price: 0, eta: 'Disponible en 24 horas', minDays: 1, maxDays: 1 },
];

/** Métodos que ofrece el vendedor hacia la comuna elegida, con el precio de su tarifa (quote = { estandar, express }). */
export const availableMethods = (quote) =>
  SHIPPING_METHODS
    .map((m) => (m.id === 'retiro' ? m : { ...m, price: quote ? quote[m.id] : m.price }))
    .filter((m) => m.price !== null && m.price !== undefined);

export const getShippingMethod = (id, quote) => {
  const list = availableMethods(quote);
  return list.find((m) => m.id === id) ?? list[0];
};

/**
 * Convierte un producto, una tarjeta del listado o un servicio en una línea de carrito.
 * variant: { id, label, stock } (p. ej. el color elegido).
 */
export function toCartLine(item, { quantity = 1, variant = null, image } = {}) {
  const kind = item.kind ?? 'producto';
  return {
    lineId: variant ? `${item.id}:${variant.id}` : item.id,
    productId: item.id,
    itemId: variant?.itemId ?? item.itemId ?? null, // ITEM de la base que se compra
    kind,
    name: item.name,
    image: image ?? item.image ?? item.images?.[0]?.src ?? null,
    detail: variant ? `Opción: ${variant.label}` : (item.detail ?? ''),
    unitPrice: variant?.price ?? item.price,
    listPrice: variant ? variant.listPrice ?? null : item.originalPrice ?? null, // precio de lista (tachado) si el producto está con descuento
    quantity,
    maxQuantity: variant ? variant.stock : (item.stock ?? 99),
    seller: item.seller ?? DEFAULT_SELLER,
    href: item.href ?? (kind === 'producto' ? `/producto/${item.id}` : null),
  };
}

export const lineTotal = (line) => line.unitPrice * line.quantity;
export const sumLines = (lines) => lines.reduce((sum, l) => sum + lineTotal(l), 0);

/** [{ seller, items, subtotal }] en el orden en que aparece cada vendedor. */
export function groupBySeller(items) {
  const groups = new Map();
  items.forEach((line) => {
    if (!groups.has(line.seller.id)) groups.set(line.seller.id, { seller: line.seller, items: [] });
    groups.get(line.seller.id).items.push(line);
  });
  return [...groups.values()].map((g) => ({ ...g, subtotal: sumLines(g.items) }));
}

/** Un pedido con solo servicios no se despacha: no lleva método de envío. */
export const needsShipping = (lines) => lines.some((l) => l.kind === 'producto');

/** Totales como los calcula la base (TRG_Z_CALCULAR_TOTAL): precios con IVA, total = subtotal + envío. */
export function calcTotals(lines, shippingMethod) {
  const subtotal = sumLines(lines);
  const shipping = shippingMethod ? shippingMethod.price : 0;
  const total = subtotal + shipping;
  return { subtotal, shipping, neto: netoDe(total), iva: ivaIncluido(total), total };
}
