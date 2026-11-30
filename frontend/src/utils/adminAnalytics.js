// Cálculos del dashboard y del módulo de consultas del administrador (funciones puras sobre los datos de
// hooks/useAdminOrders, useModerationFeed y useAdminCatalog). Montos en pesos con IVA incluido.
const DAY = 86400000;
const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const dm = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
export const avg = (list) => (list.length ? list.reduce((s, v) => s + v, 0) / list.length : 0);
export const sum = (list, fn = (x) => x) => list.reduce((s, x) => s + fn(x), 0);

/** Período [desde, hasta) de los últimos `days` días y el período anterior de igual largo. */
export function periodRange(days, now = new Date()) {
  const to = new Date(startOfDay(now).getTime() + DAY);
  const from = new Date(to.getTime() - days * DAY);
  return { from, to, prevFrom: new Date(from.getTime() - days * DAY), prevTo: from };
}
export const within = (iso, from, to) => { const t = new Date(iso).getTime(); return t >= from.getTime() && t < to.getTime(); };

/** Pedidos válidos (no anulados) creados en el rango. */
export const ordersIn = (orders, from, to) => orders.filter((o) => !o.cancelled && within(o.createdAt, from, to));

/** Días de tránsito de un pedido (salida → llegada), si tiene ambas fechas. */
export const transitDays = (o) => { const v = o.shippedAt && o.deliveredAt ? (new Date(o.deliveredAt) - new Date(o.shippedAt)) / DAY : null; return v != null && v >= 0 ? v : null; };
/** Días desde la compra hasta la entrega. */
export const leadDays = (o) => { const v = o.deliveredAt ? (new Date(o.deliveredAt) - new Date(o.createdAt)) / DAY : null; return v != null && v >= 0 ? v : null; };

/** Indicadores principales de un conjunto de pedidos. */
export function kpis(orders) {
  const revenue = sum(orders, (o) => o.total);
  const lead = orders.map(leadDays).filter((v) => v != null);
  return { revenue, count: orders.length, ticket: orders.length ? revenue / orders.length : 0, lead: lead.length ? avg(lead) : null, refunded: sum(orders, (o) => o.refunded) };
}

/** Variación porcentual (null si no hay base). */
export const change = (now, prev) => (prev ? ((now - prev) / prev) * 100 : null);

/** Ingresos agrupados por día (≤ 31 días) o por semana. */
export function revenueSeries(orders, from, to) {
  const days = Math.round((to - from) / DAY);
  const step = days <= 31 ? 1 : 7;
  const buckets = [];
  for (let t = from.getTime(); t < to.getTime(); t += step * DAY) buckets.push({ start: new Date(t), value: 0, count: 0 });
  orders.forEach((o) => {
    const i = Math.floor((new Date(o.createdAt) - from) / (step * DAY));
    if (buckets[i]) { buckets[i].value += o.total; buckets[i].count += 1; }
  });
  return { labels: buckets.map((b) => (step === 1 ? dm(b.start) : `Sem. ${dm(b.start)}`)), values: buckets.map((b) => b.value), counts: buckets.map((b) => b.count), step };
}

/** Ingresos por día de la semana (lunes a domingo). */
export function revenueByWeekday(orders) {
  const out = WEEKDAYS.map((label) => ({ label, value: 0, count: 0 }));
  orders.forEach((o) => { const d = (new Date(o.createdAt).getDay() + 6) % 7; out[d].value += o.total; out[d].count += 1; });
  return out;
}

/** Fines de semana frente a días hábiles. */
export function weekendSplit(orders) {
  const weekend = orders.filter((o) => [0, 6].includes(new Date(o.createdAt).getDay()));
  const weekday = orders.filter((o) => ![0, 6].includes(new Date(o.createdAt).getDay()));
  return { weekend: { count: weekend.length, revenue: sum(weekend, (o) => o.total) }, weekday: { count: weekday.length, revenue: sum(weekday, (o) => o.total) } };
}

/** Agrupa y ordena de mayor a menor: key(o) → nombre del grupo; value(o) → número a sumar. */
export function rankBy(list, key, value = () => 1) {
  const map = new Map();
  list.forEach((x) => { const k = key(x); if (k == null) return; map.set(k, (map.get(k) ?? 0) + value(x)); });
  return [...map].map(([label, v]) => ({ label, value: v })).sort((a, b) => b.value - a.value);
}

/** Promedio por grupo: [{ label, value (promedio), count }], de mayor a menor. */
export function averageBy(list, key, value) {
  const map = new Map();
  list.forEach((x) => { const k = key(x); const v = value(x); if (k == null || v == null) return; const e = map.get(k) ?? { s: 0, n: 0 }; e.s += v; e.n += 1; map.set(k, e); });
  return [...map].map(([label, e]) => ({ label, value: e.s / e.n, count: e.n })).sort((a, b) => b.value - a.value);
}

/** Pedidos por estado, en el orden del flujo. */
export const ORDER_FLOW = ['Recibido', 'En preparación', 'Enviado', 'Entregado', 'Anulado'];
export const statusMix = (orders) => ORDER_FLOW.map((label) => ({ label, value: orders.filter((o) => o.status === label).length }));

/** Calificaciones de 5 a 1 estrellas. */
export const ratingDistribution = (reviews) => [5, 4, 3, 2, 1].map((n) => ({ label: `${n} ★`, value: reviews.filter((r) => r.rating === n).length }));

/** Calificación promedio por mes (últimos n meses). */
export function ratingByMonth(reviews, months = 6, now = new Date()) {
  const out = [];
  for (let k = months - 1; k >= 0; k -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - k, 1);
    const list = reviews.filter((r) => { const x = new Date(r.createdAt); return x.getFullYear() === d.getFullYear() && x.getMonth() === d.getMonth(); });
    out.push({ label: `${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`, value: list.length ? avg(list.map((r) => r.rating)) : 0, count: list.length });
  }
  return out;
}

export const fmtNumber = (v, digits = 1) => v.toLocaleString('es-CL', { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const fmtDays = (v) => (v == null ? '—' : `${fmtNumber(v)} días`);
export const fmtPct = (v) => (v == null ? '—' : `${v > 0 ? '+' : ''}${fmtNumber(v)} %`);
