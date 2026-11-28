// Módulo analítico de consultas del administrador: requerimientos de la sección 2.2.3 del enunciado que se pueden
// responder con los datos de la plataforma. Cada consulta declara sus parámetros dinámicos y una función run(data, p)
// que devuelve { columns, rows, summary }. data: ver hooks/useAdminData (+ sellers).
// Tipos de columna: text | money | number | date | pct | decimal. Las filas con `_total: true` se muestran destacadas.
import { avg, rankBy, sum, transitDays } from './adminAnalytics';
import { CRITICAL_STOCK, norm } from './seller';
import { IVA_RATE } from './cart';

const DAY = 86400000;
const HOUR = 3600000;
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

// ---------- Parámetros reutilizables ----------
const ymd = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const FROM = (days = 90) => ({ id: 'from', type: 'date', label: 'Desde', default: () => ymd(Date.now() - days * DAY) });
const TO = { id: 'to', type: 'date', label: 'Hasta', default: () => ymd(Date.now()) };
const OP = { id: 'op', type: 'select', label: 'Coincidencia', default: () => 'contiene', options: () => [{ id: 'contiene', name: 'Contiene' }, { id: 'empieza', name: 'Empieza con' }, { id: 'termina', name: 'Termina con' }, { id: 'igual', name: 'Es igual a' }] };
const TEXT = (label, def = '', placeholder = '') => ({ id: 'text', type: 'text', label, default: () => def, placeholder });
const NUM = (id, label, def) => ({ id, type: 'number', label, default: () => String(def) });
const SELLER = (all = true) => ({ id: 'seller', type: 'select', label: 'Vendedor', default: (d) => (all ? '' : d.sellers[0] ?? ''), options: (d) => [...(all ? [{ id: '', name: 'Todos los vendedores' }] : []), ...d.sellers.map((s) => ({ id: s, name: s }))] });
const MONTH = { id: 'month', type: 'select', label: 'Mes', default: () => ymd(new Date()).slice(0, 7), options: () => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); const v = ymd(d).slice(0, 7); return { id: v, name: `${MONTHS[d.getMonth()]} ${d.getFullYear()}` }; }) };

// ---------- Utilidades ----------
const inRange = (iso, p) => { const t = new Date(iso).getTime(); return t >= new Date(`${p.from}T00:00:00`).getTime() && t < new Date(`${p.to}T00:00:00`).getTime() + DAY; };
const inMonth = (iso, month) => ymd(iso).slice(0, 7) === month;
/** Coincidencia de texto sin distinguir mayúsculas ni tildes (operadores LIKE '%x%', 'x%', '%x', '='). */
export function matchText(value, query, op = 'contiene') {
  const v = norm(value ?? '').trim();
  const q = norm(query ?? '').trim();
  if (!q) return true;
  if (op === 'empieza') return v.startsWith(q);
  if (op === 'termina') return v.endsWith(q);
  if (op === 'igual') return v === q;
  return v.includes(q);
}
const terms = (text) => text.split(',').map((t) => t.trim()).filter(Boolean);
const valid = (orders) => orders.filter((o) => !o.cancelled);
const lines = (orders, kind) => orders.flatMap((o) => o.items.filter((i) => !kind || (kind === 'servicio' ? i.kind === 'servicio' : i.kind !== 'servicio')).map((i) => ({ ...i, order: o })));
const col = (id, label, type = 'text') => ({ id, label, type });
const plural = (n, one, many) => `${n.toLocaleString('es-CL')} ${n === 1 ? one : many}`;

/** Clientes que compraron/contrataron un artículo (consultas 1 a 4). */
function buyersOf(data, p, kind) {
  const found = lines(valid(data.orders).filter((o) => inRange(o.createdAt, p)), kind).filter((l) => matchText(l.name, p.text, p.op));
  const map = new Map();
  found.forEach((l) => {
    const e = map.get(l.order.buyer) ?? { buyer: l.order.buyer, orders: new Set(), units: 0, amount: 0, last: l.order.createdAt, items: new Set() };
    e.orders.add(l.order.id); e.units += l.quantity; e.amount += l.unitPrice * l.quantity; e.items.add(l.name);
    if (l.order.createdAt > e.last) e.last = l.order.createdAt;
    map.set(l.order.buyer, e);
  });
  const rows = [...map.values()].map((e) => ({ buyer: e.buyer, items: [...e.items].join(', '), orders: e.orders.size, units: e.units, amount: e.amount, last: e.last })).sort((a, b) => b.amount - a.amount);
  return {
    columns: [col('buyer', 'Cliente'), col('items', kind === 'servicio' ? 'Servicio' : 'Producto'), col('orders', 'Compras', 'number'), col('units', kind === 'servicio' ? 'Contrataciones' : 'Unidades', 'number'), col('amount', 'Monto', 'money'), col('last', 'Última compra', 'date')],
    rows,
    summary: `${plural(rows.length, 'cliente distinto', 'clientes distintos')} ${kind === 'servicio' ? 'contrataron' : 'compraron'} ${p.text ? `"${p.text}"` : 'algún artículo'} en el período.`,
  };
}

export const QUERY_GROUPS = [
  'Consolidación temporal y volumetría',
  'Georreferenciación y logística',
  'Fidelización, valoraciones y desempeño',
  'Inventario, cotizaciones y retornos',
  'Validación de patrones y vistas de negocio',
];

export const QUERIES = [
  // ---------- Consolidación temporal ----------
  {
    id: 'T1', group: 0, title: 'Clientes que compraron un producto en un período',
    statement: 'Determinar cuántos clientes y cuáles han comprado un producto X en un período determinado.',
    params: [TEXT('Producto', 'notebook', 'Ej. Monitor'), OP, FROM(180), TO],
    run: (d, p) => buyersOf(d, p, 'producto'),
  },
  {
    id: 'T2', group: 0, title: 'Clientes que contrataron un servicio en un período',
    statement: 'Determinar cuántos clientes y cuáles han contratado un servicio X en un período determinado.',
    params: [TEXT('Servicio', 'limpieza', 'Ej. Asesoría'), OP, FROM(180), TO],
    run: (d, p) => buyersOf(d, p, 'servicio'),
  },
  {
    id: 'T3', group: 0, title: 'Compras del mes por cliente (descuento por frecuencia)',
    statement: 'Mostrar el total de compras y el total pagado del mes por cliente, e indicar los que compraron más de N veces para asignarles un descuento.',
    params: [MONTH, NUM('min', 'Más de (compras)', 1)],
    run: (d, p) => {
      const list = valid(d.orders).filter((o) => inMonth(o.createdAt, p.month));
      const min = Number(p.min) || 0;
      const rows = rankBy(list, (o) => o.buyer).map((r) => {
        const own = list.filter((o) => o.buyer === r.label);
        return { buyer: r.label, count: r.value, paid: sum(own, (o) => o.total), discount: r.value > min ? 'Sí' : 'No' };
      });
      return {
        columns: [col('buyer', 'Cliente'), col('count', 'Compras', 'number'), col('paid', 'Total pagado', 'money'), col('discount', 'Asignar descuento')],
        rows, summary: `${plural(rows.filter((r) => r.discount === 'Sí').length, 'cliente supera', 'clientes superan')} las ${min} compras en el mes.`,
      };
    },
  },
  {
    id: 'T4', group: 0, title: 'Ventas del mes por artículo y por vendedor',
    statement: 'Total de ventas del mes por artículo y por vendedor, totalizando al vendedor.',
    params: [MONTH, SELLER()],
    run: (d, p) => {
      const list = lines(valid(d.orders).filter((o) => inMonth(o.createdAt, p.month) && (!p.seller || o.seller === p.seller)));
      const rows = [];
      rankBy(list, (l) => l.order.seller, (l) => l.unitPrice * l.quantity).forEach((s) => {
        const own = list.filter((l) => l.order.seller === s.label);
        rankBy(own, (l) => l.name, (l) => l.unitPrice * l.quantity).forEach((a) => rows.push({ seller: s.label, item: a.label, units: sum(own.filter((l) => l.name === a.label), (l) => l.quantity), total: a.value }));
        rows.push({ seller: s.label, item: 'Total del vendedor', units: sum(own, (l) => l.quantity), total: s.value, _total: true });
      });
      return { columns: [col('seller', 'Vendedor'), col('item', 'Artículo'), col('units', 'Unidades', 'number'), col('total', 'Total vendido', 'money')], rows, summary: `Total del mes: ${sum(rows.filter((r) => r._total), (r) => r.total).toLocaleString('es-CL', { style: 'currency', currency: 'CLP' })}.` };
    },
  },
  {
    id: 'T5', group: 0, title: 'Fines de semana frente a días hábiles',
    statement: 'Consolidar el volumen de ventas generadas durante los fines de semana frente a la demanda de los días hábiles.',
    params: [FROM(90), TO],
    run: (d, p) => {
      const list = valid(d.orders).filter((o) => inRange(o.createdAt, p));
      const total = sum(list, (o) => o.total);
      const rows = [['Fin de semana (sáb. y dom.)', (x) => [0, 6].includes(x)], ['Días hábiles (lun. a vie.)', (x) => ![0, 6].includes(x)]].map(([label, test]) => {
        const own = list.filter((o) => test(new Date(o.createdAt).getDay()));
        const amount = sum(own, (o) => o.total);
        return { label, orders: own.length, amount, ticket: own.length ? amount / own.length : 0, share: total ? (amount / total) * 100 : 0 };
      });
      return { columns: [col('label', 'Tipo de día'), col('orders', 'Pedidos', 'number'), col('amount', 'Ventas', 'money'), col('ticket', 'Ticket promedio', 'money'), col('share', '% de las ventas', 'pct')], rows };
    },
  },
  {
    id: 'T6', group: 0, title: 'Variación de ingresos mes actual vs. anterior',
    statement: 'Calcular la variación porcentual de los ingresos totales de la plataforma entre el mes en curso y el mes anterior.',
    params: [],
    run: (d) => {
      const now = new Date();
      const cur = ymd(now).slice(0, 7);
      const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prev = ymd(prevDate).slice(0, 7);
      const a = sum(valid(d.orders).filter((o) => inMonth(o.createdAt, prev)), (o) => o.total);
      const b = sum(valid(d.orders).filter((o) => inMonth(o.createdAt, cur)), (o) => o.total);
      return {
        columns: [col('label', 'Mes'), col('amount', 'Ingresos', 'money'), col('change', 'Variación', 'pct')],
        rows: [{ label: `${MONTHS[prevDate.getMonth()]} ${prevDate.getFullYear()} (anterior)`, amount: a, change: null }, { label: `${MONTHS[now.getMonth()]} ${now.getFullYear()} (en curso)`, amount: b, change: a ? ((b - a) / a) * 100 : null }],
        summary: a ? `Los ingresos ${b >= a ? 'subieron' : 'bajaron'} un ${Math.abs(((b - a) / a) * 100).toLocaleString('es-CL', { maximumFractionDigits: 1 })} % (el mes en curso aún no termina).` : 'No hay ingresos en el mes anterior.',
      };
    },
  },
  {
    id: 'T7', group: 0, title: 'Ventas con descuento en el último trimestre',
    statement: 'Seleccionar las ventas procesadas durante el último trimestre que incluyeron algún descuento sobre el valor bruto.',
    params: [FROM(90), TO],
    run: (d, p) => {
      const rows = valid(d.orders).filter((o) => inRange(o.createdAt, p) && o.discount > 0)
        .map((o) => ({ id: o.id, date: o.createdAt, buyer: o.buyer, seller: o.seller, gross: o.total + o.discount, discount: o.discount, total: o.total }));
      return { columns: [col('id', 'Pedido'), col('date', 'Fecha', 'date'), col('buyer', 'Cliente'), col('seller', 'Tienda'), col('gross', 'Valor bruto', 'money'), col('discount', 'Descuento', 'money'), col('total', 'Total cobrado', 'money')], rows, summary: `Descuentos otorgados: ${sum(rows, (r) => r.discount).toLocaleString('es-CL', { style: 'currency', currency: 'CLP' })}.` };
    },
  },
  // ---------- Logística ----------
  {
    id: 'L1', group: 1, title: 'Comunas donde se despachó un producto o se realizó un servicio',
    statement: 'Listar las ciudades donde se ha despachado un determinado producto X o realizado un servicio X.',
    params: [{ id: 'kind', type: 'select', label: 'Tipo', default: () => 'producto', options: () => [{ id: 'producto', name: 'Producto despachado' }, { id: 'servicio', name: 'Servicio realizado' }] }, TEXT('Artículo', '', 'Ej. Notebook'), OP],
    run: (d, p) => {
      const found = lines(valid(d.orders), p.kind).filter((l) => l.order.commune && matchText(l.name, p.text, p.op));
      const rows = rankBy(found, (l) => `${l.order.commune}|${l.order.region}`).map((r) => { const [commune, region] = r.label.split('|'); return { commune, region, count: r.value }; });
      return { columns: [col('commune', 'Comuna'), col('region', 'Región'), col('count', 'Pedidos', 'number')], rows, summary: `${plural(rows.length, 'comuna', 'comunas')}.` };
    },
  },
  {
    id: 'L2', group: 1, title: 'Productos por vendedor con despacho pendiente',
    statement: 'Listar los productos por cada vendedor que tienen despacho pendiente.',
    params: [SELLER()],
    run: (d, p) => {
      const now = Date.now();
      const rows = lines(valid(d.orders).filter((o) => ['Recibido', 'En preparación'].includes(o.status) && (!p.seller || o.seller === p.seller)), 'producto')
        .map((l) => ({ seller: l.order.seller, id: l.order.id, item: l.name, units: l.quantity, status: l.order.status, hours: (now - new Date(l.order.createdAt)) / HOUR }))
        .sort((a, b) => a.seller.localeCompare(b.seller, 'es') || b.hours - a.hours);
      return { columns: [col('seller', 'Vendedor'), col('id', 'Pedido'), col('item', 'Producto'), col('units', 'Unidades', 'number'), col('status', 'Estado'), col('hours', 'Horas esperando', 'decimal')], rows };
    },
  },
  {
    id: 'L3', group: 1, title: 'Tiempo promedio de tránsito por empresa de transporte',
    statement: 'Determinar el tiempo promedio de tránsito (llegada real menos salida), agrupado por empresa de transporte.',
    params: [FROM(180), TO],
    run: (d, p) => {
      const list = valid(d.orders).filter((o) => inRange(o.createdAt, p) && transitDays(o) != null && o.carrier);
      const rows = rankBy(list, (o) => o.carrier).map((r) => {
        const t = list.filter((o) => o.carrier === r.label).map(transitDays);
        return { carrier: r.label, count: r.value, avg: avg(t), min: Math.min(...t), max: Math.max(...t) };
      }).sort((a, b) => a.avg - b.avg);
      return { columns: [col('carrier', 'Empresa de transporte'), col('count', 'Envíos', 'number'), col('avg', 'Días promedio', 'decimal'), col('min', 'Mínimo', 'decimal'), col('max', 'Máximo', 'decimal')], rows };
    },
  },
  {
    id: 'L4', group: 1, title: 'Regiones con más envíos sobre cierto peso',
    statement: 'Identificar las regiones que concentran el mayor volumen de envíos cuyo peso sea superior a N kilogramos.',
    params: [NUM('kg', 'Peso mayor a (kg)', 10), FROM(180), TO],
    run: (d, p) => {
      const kg = Number(p.kg) || 0;
      const list = valid(d.orders).filter((o) => inRange(o.createdAt, p) && o.region).map((o) => ({ ...o, weight: sum(o.items, (i) => (i.weightKg ?? 0) * i.quantity) })).filter((o) => o.weight > kg);
      const rows = rankBy(list, (o) => o.region).map((r) => ({ region: r.label, count: r.value, weight: sum(list.filter((o) => o.region === r.label), (o) => o.weight) }));
      return { columns: [col('region', 'Región'), col('count', 'Envíos', 'number'), col('weight', 'Peso total (kg)', 'decimal')], rows, summary: 'Solo se consideran los pedidos con peso informado.' };
    },
  },
  {
    id: 'L5', group: 1, title: 'Direcciones de despacho que comienzan con ciertos términos',
    statement: 'Identificar las direcciones de despacho cuya calle comience explícitamente con "Avenida" o "Camino".',
    params: [TEXT('Términos (separados por coma)', 'Avenida, Av., Camino')],
    run: (d, p) => {
      const list = terms(p.text);
      const rows = d.orders.filter((o) => o.address && list.some((t) => matchText(o.address, t, 'empieza')))
        .map((o) => ({ id: o.id, buyer: o.buyer, address: o.address.split(',')[0], commune: o.commune ?? '—', region: o.region ?? '—' }));
      return { columns: [col('id', 'Pedido'), col('buyer', 'Cliente'), col('address', 'Calle'), col('commune', 'Comuna'), col('region', 'Región')], rows };
    },
  },
  // ---------- Fidelización y valoraciones ----------
  {
    id: 'F1', group: 2, title: 'Producto más vendido por cada vendedor',
    statement: 'Determinar cuál es el producto que más se vende (y el servicio que más se contrata) por cada vendedor.',
    params: [{ id: 'kind', type: 'select', label: 'Tipo', default: () => 'producto', options: () => [{ id: 'producto', name: 'Productos' }, { id: 'servicio', name: 'Servicios' }] }, FROM(180), TO],
    run: (d, p) => {
      const list = lines(valid(d.orders).filter((o) => inRange(o.createdAt, p)), p.kind);
      const rows = [...new Set(list.map((l) => l.order.seller))].map((seller) => {
        const own = list.filter((l) => l.order.seller === seller);
        const top = rankBy(own, (l) => l.name, (l) => l.quantity)[0];
        return { seller, item: top.label, units: top.value, amount: sum(own.filter((l) => l.name === top.label), (l) => l.unitPrice * l.quantity) };
      }).sort((a, b) => b.units - a.units);
      return { columns: [col('seller', 'Vendedor'), col('item', p.kind === 'servicio' ? 'Servicio más contratado' : 'Producto más vendido'), col('units', 'Unidades', 'number'), col('amount', 'Ingresos', 'money')], rows };
    },
  },
  {
    id: 'F2', group: 2, title: 'Preguntas sin responder por producto',
    statement: 'Calcular la cantidad de consultas sin responder de un producto (respuesta nula).',
    params: [TEXT('Producto (opcional)', '', 'Todos'), OP],
    run: (d, p) => {
      const now = Date.now();
      const list = d.questions.filter((q) => !q.answer && matchText(q.product, p.text, p.op));
      const rows = rankBy(list, (q) => `${q.product}|${q.seller}`).map((r) => {
        const [product, seller] = r.label.split('|');
        const own = list.filter((q) => q.product === product && q.seller === seller);
        return { product, seller, count: r.value, oldest: Math.max(...own.map((q) => (now - new Date(q.askedAt)) / HOUR)) };
      });
      return { columns: [col('product', 'Producto'), col('seller', 'Tienda'), col('count', 'Sin responder', 'number'), col('oldest', 'Más antigua (horas)', 'decimal')], rows, summary: `${plural(list.length, 'pregunta', 'preguntas')} sin respuesta.` };
    },
  },
  {
    id: 'F3', group: 2, title: 'Productos de un vendedor con buena calificación',
    statement: 'Listar los productos de un vendedor X que tienen calificación de 4 o más.',
    params: [{ ...SELLER(false), default: (d) => rankBy(d.reviews, (r) => r.seller)[0]?.label ?? d.sellers[0] ?? '' }, NUM('min', 'Calificación mínima', 4)],
    run: (d, p) => {
      const list = d.reviews.filter((r) => r.seller === p.seller);
      const rows = rankBy(list, (r) => r.target).map((r) => { const own = list.filter((x) => x.target === r.label); return { item: r.label, avg: avg(own.map((x) => x.rating)), count: own.length }; })
        .filter((r) => r.avg >= Number(p.min)).sort((a, b) => b.avg - a.avg);
      return { columns: [col('item', 'Producto o servicio'), col('avg', 'Promedio', 'decimal'), col('count', 'Reseñas', 'number')], rows };
    },
  },
  {
    id: 'F5', group: 2, title: 'Emprendedores con calificación promedio baja',
    statement: 'Listar los emprendedores que posean calificaciones en promedio menores a 3.',
    params: [NUM('max', 'Promedio menor a', 3), NUM('minCount', 'Mínimo de reseñas', 1)],
    run: (d, p) => {
      const rows = d.sellers.map((s) => { const own = d.reviews.filter((r) => r.seller === s); return { seller: s, avg: own.length ? avg(own.map((r) => r.rating)) : null, count: own.length }; })
        .filter((r) => r.avg != null && r.count >= Number(p.minCount) && r.avg < Number(p.max)).sort((a, b) => a.avg - b.avg);
      return { columns: [col('seller', 'Emprendedor / tienda'), col('avg', 'Promedio', 'decimal'), col('count', 'Reseñas', 'number')], rows, summary: rows.length ? `${plural(rows.length, 'tienda', 'tiendas')} bajo ${p.max}.` : `Ninguna tienda tiene un promedio menor a ${p.max}.` };
    },
  },
  {
    id: 'F6', group: 2, title: 'Emprendedores sin calificaciones en el último semestre',
    statement: 'Identificar a los emprendedores que no han recibido ninguna calificación durante el último semestre (validación nula).',
    params: [NUM('days', 'Días sin calificaciones', 180)],
    run: (d, p) => {
      const limit = Date.now() - Number(p.days) * DAY;
      const rows = d.sellers.map((s) => {
        const own = d.reviews.filter((r) => r.seller === s).map((r) => r.createdAt).sort();
        return { seller: s, last: own.at(-1) ?? null };
      }).filter((r) => !r.last || new Date(r.last).getTime() < limit).map((r) => ({ ...r, last: r.last ?? 'Nunca' }));
      return { columns: [col('seller', 'Emprendedor / tienda'), col('last', 'Última calificación', 'date')], rows };
    },
  },
  {
    id: 'F7', group: 2, title: 'Reseñas con palabras clave',
    statement: 'Extraer las reseñas que contengan palabras como "excelente", "recomendado" o "deficiente" (operador LIKE).',
    params: [TEXT('Palabras (separadas por coma)', 'excelente, recomendado, deficiente'), FROM(180), TO],
    run: (d, p) => {
      const words = terms(p.text);
      const rows = d.reviews.filter((r) => inRange(r.createdAt, p)).map((r) => ({ ...r, word: words.find((w) => matchText(r.comment, w)) })).filter((r) => r.word)
        .map((r) => ({ date: r.createdAt, seller: r.seller, target: r.target, rating: r.rating, word: r.word, comment: r.comment }));
      return { columns: [col('date', 'Fecha', 'date'), col('seller', 'Tienda'), col('target', 'Producto'), col('rating', 'Estrellas', 'number'), col('word', 'Palabra'), col('comment', 'Comentario')], rows };
    },
  },
  {
    id: 'F9', group: 2, title: 'Tiempo de respuesta a preguntas por emprendedor',
    statement: 'Calcular el tiempo de respuesta promedio que toma un emprendedor en contestar las preguntas públicas.',
    params: [],
    run: (d) => {
      const answered = d.questions.filter((q) => q.answer?.at);
      const rows = rankBy(answered, (q) => q.seller).map((r) => {
        const own = answered.filter((q) => q.seller === r.label).map((q) => (new Date(q.answer.at) - new Date(q.askedAt)) / HOUR);
        return { seller: r.label, count: r.value, avg: avg(own), pending: d.questions.filter((q) => q.seller === r.label && !q.answer).length };
      }).sort((a, b) => a.avg - b.avg);
      return { columns: [col('seller', 'Emprendedor / tienda'), col('count', 'Respondidas', 'number'), col('avg', 'Horas promedio', 'decimal'), col('pending', 'Sin responder', 'number')], rows };
    },
  },
  {
    id: 'F10', group: 2, title: 'Conversaciones sin réplica del vendedor',
    statement: 'Listar las interacciones de mensajería entre cliente y vendedor que superen el umbral de 48 horas sin una réplica.',
    params: [NUM('hours', 'Horas sin réplica', 48)],
    run: (d, p) => {
      const now = Date.now();
      const rows = d.conversations.filter((c) => c.waitingSince && (now - new Date(c.waitingSince)) / HOUR > Number(p.hours))
        .map((c) => ({ client: c.client, seller: c.seller, since: c.waitingSince, hours: (now - new Date(c.waitingSince)) / HOUR, last: c.messages.at(-1)?.text ?? '' }))
        .sort((a, b) => b.hours - a.hours);
      return { columns: [col('client', 'Cliente'), col('seller', 'Vendedor'), col('since', 'Esperando desde', 'date'), col('hours', 'Horas', 'decimal'), col('last', 'Último mensaje')], rows };
    },
  },
  // ---------- Inventario y retornos ----------
  {
    id: 'R1', group: 3, title: 'Productos con devoluciones por cliente y motivo',
    statement: 'Listar los productos que han tenido devoluciones por cliente e indicar el motivo.',
    params: [FROM(180), TO],
    run: (d, p) => {
      const rows = d.orders.flatMap((o) => o.returns.map((r) => ({ ...r, o }))).filter((r) => inRange(r.at, p))
        .map((r) => ({ date: r.at, buyer: r.o.buyer, product: r.product, seller: r.o.seller, reason: r.reason, status: r.status, amount: r.amount }))
        .sort((a, b) => b.date.localeCompare(a.date));
      return { columns: [col('date', 'Fecha', 'date'), col('buyer', 'Cliente'), col('product', 'Producto'), col('seller', 'Tienda'), col('reason', 'Motivo'), col('status', 'Estado'), col('amount', 'Monto', 'money')], rows };
    },
  },
  {
    id: 'R2', group: 3, title: 'Productos con ofertas vigentes',
    statement: 'Listar los productos que poseen ofertas vigentes e indicar el precio original y el actual.',
    params: [SELLER()],
    run: (d, p) => {
      const rows = d.catalog.filter((r) => r.originalPrice && r.originalPrice > r.price && r.status !== 'Dado de baja' && (!p.seller || r.seller === p.seller))
        .map((r) => ({ name: r.name, seller: r.seller, original: r.originalPrice, price: r.price, off: ((r.originalPrice - r.price) / r.originalPrice) * 100 }))
        .sort((a, b) => b.off - a.off);
      return { columns: [col('name', 'Producto'), col('seller', 'Tienda'), col('original', 'Precio original', 'money'), col('price', 'Precio actual', 'money'), col('off', 'Descuento', 'pct')], rows };
    },
  },
  {
    id: 'R3', group: 3, title: 'Capital reintegrado en el año',
    statement: 'Cuantificar el volumen total de capital reintegrado por devoluciones y reembolsos durante el año fiscal en curso.',
    params: [{ id: 'year', type: 'select', label: 'Año', default: () => String(new Date().getFullYear()), options: () => [0, 1].map((k) => { const y = String(new Date().getFullYear() - k); return { id: y, name: y }; }) }],
    run: (d, p) => {
      const list = d.orders.flatMap((o) => o.returns).filter((r) => r.status === 'Aceptada' && String(new Date(r.at).getFullYear()) === p.year);
      const rows = MONTHS.map((m, i) => { const own = list.filter((r) => new Date(r.at).getMonth() === i); return { month: m, count: own.length, amount: sum(own, (r) => r.amount) }; }).filter((r) => r.count);
      rows.push({ month: `Total ${p.year}`, count: list.length, amount: sum(list, (r) => r.amount), _total: true });
      return { columns: [col('month', 'Mes'), col('count', 'Devoluciones aprobadas', 'number'), col('amount', 'Capital reintegrado', 'money')], rows };
    },
  },
  {
    id: 'R5', group: 3, title: 'Tasa de devoluciones por emprendedor',
    statement: 'Calcular la tasa porcentual de devoluciones de cada emprendedor, contrastando sus ventas exitosas con las devoluciones aprobadas.',
    params: [FROM(180), TO],
    run: (d, p) => {
      const list = valid(d.orders).filter((o) => inRange(o.createdAt, p));
      const rows = rankBy(list, (o) => o.seller).map((r) => {
        const own = list.filter((o) => o.seller === r.label);
        const ret = own.flatMap((o) => o.returns).filter((x) => x.status === 'Aceptada').length;
        return { seller: r.label, sales: own.length, returns: ret, rate: own.length ? (ret / own.length) * 100 : 0 };
      }).sort((a, b) => b.rate - a.rate);
      return { columns: [col('seller', 'Emprendedor / tienda'), col('sales', 'Ventas', 'number'), col('returns', 'Devoluciones aprobadas', 'number'), col('rate', 'Tasa', 'pct')], rows };
    },
  },
  {
    id: 'R6', group: 3, title: 'Inventario crítico',
    statement: 'Vista de alerta que expone el inventario crítico: productos físicos cuyo stock desciende de las diez unidades.',
    params: [NUM('max', 'Stock menor a', CRITICAL_STOCK), SELLER()],
    run: (d, p) => {
      const rows = d.catalog.filter((r) => r.kind === 'producto' && !r.removed && r.stock != null && r.stock < Number(p.max) && (!p.seller || r.seller === p.seller))
        .map((r) => ({ name: r.name, sku: r.sku, seller: r.seller, stock: r.stock, status: r.status })).sort((a, b) => a.stock - b.stock);
      return { columns: [col('name', 'Producto'), col('sku', 'SKU / ID'), col('seller', 'Tienda'), col('stock', 'Stock', 'number'), col('status', 'Estado')], rows };
    },
  },
  {
    id: 'R7', group: 3, title: 'Ventas canceladas pagadas con transferencia',
    statement: 'Identificar las ventas canceladas cuyo medio de pago original era una transferencia electrónica.',
    params: [],
    run: (d) => {
      const rows = d.orders.filter((o) => o.cancelled && o.payment?.method === 'transferencia')
        .map((o) => ({ id: o.id, date: o.createdAt, buyer: o.buyer, seller: o.seller, code: o.payment.code ?? '—', reason: o.cancelled.reason, total: o.total }));
      return { columns: [col('id', 'Pedido'), col('date', 'Fecha', 'date'), col('buyer', 'Cliente'), col('seller', 'Tienda'), col('code', 'Código de transferencia'), col('reason', 'Motivo'), col('total', 'Monto', 'money')], rows };
    },
  },
  // ---------- Patrones y vistas ----------
  {
    id: 'V1', group: 4, title: 'Factura fiscal del cliente',
    statement: 'Vista que consolida la factura del cliente: valor neto, IVA, descuentos y recargo por envío.',
    params: [TEXT('Cliente', 'Juan Pérez'), OP, FROM(180), TO],
    run: (d, p) => {
      const rows = valid(d.orders).filter((o) => inRange(o.createdAt, p) && matchText(o.buyer, p.text, p.op)).map((o) => {
        const neto = Math.floor(o.total / (1 + IVA_RATE));
        return { id: o.id, date: o.createdAt, buyer: o.buyer, neto, iva: o.total - neto, discount: o.discount ?? 0, shipping: o.shippingCost, total: o.total };
      });
      return { columns: [col('id', 'Pedido'), col('date', 'Fecha', 'date'), col('buyer', 'Cliente'), col('neto', 'Neto', 'money'), col('iva', 'IVA 19 %', 'money'), col('discount', 'Descuento', 'money'), col('shipping', 'Envío', 'money'), col('total', 'Total', 'money')], rows };
    },
  },
  {
    id: 'V2', group: 4, title: 'Medios de pago por marca',
    statement: 'Extraer los medios de pago registrados bajo marcas como "Visa" o "MasterCard" (todas), empleando filtrado de cadenas.',
    params: [TEXT('Marcas (separadas por coma)', 'Visa, Mastercard, American Express, Redcompra')],
    run: (d, p) => {
      const brands = terms(p.text);
      const list = valid(d.orders).filter((o) => o.payment?.brand && brands.some((b) => matchText(o.payment.brand, b, 'igual')));
      const rows = rankBy(list, (o) => o.payment.brand).map((r) => ({ brand: r.label, count: r.value, amount: sum(list.filter((o) => o.payment.brand === r.label), (o) => o.total) }));
      return { columns: [col('brand', 'Marca'), col('count', 'Pagos', 'number'), col('amount', 'Monto', 'money')], rows, summary: 'Los pagos sin marca registrada no se incluyen.' };
    },
  },
  {
    id: 'V3', group: 4, title: 'Emprendedores por rango de facturación trimestral',
    statement: 'Vista de rendimiento que categoriza a los emprendedores en rangos según su facturación trimestral bruta acumulada.',
    params: [NUM('high', 'Alta desde ($)', 3000000), NUM('mid', 'Media desde ($)', 1000000)],
    run: (d, p) => {
      const from = Date.now() - 90 * DAY;
      const list = valid(d.orders).filter((o) => new Date(o.createdAt).getTime() >= from);
      const rows = rankBy(list, (o) => o.seller, (o) => o.total).map((r) => ({ seller: r.label, amount: r.value, range: r.value >= Number(p.high) ? 'Alta' : r.value >= Number(p.mid) ? 'Media' : 'Baja' }));
      return { columns: [col('seller', 'Emprendedor / tienda'), col('amount', 'Facturación últimos 90 días', 'money'), col('range', 'Rango')], rows };
    },
  },
  {
    id: 'V4', group: 4, title: 'Valor histórico de cada cliente (LTV)',
    statement: 'Reportar el valor histórico consolidado (Life-Time Value) de cada cliente con todo su volumen de transacciones.',
    params: [TEXT('Cliente (opcional)', ''), OP],
    run: (d, p) => {
      const list = valid(d.orders).filter((o) => matchText(o.buyer, p.text, p.op));
      const rows = rankBy(list, (o) => o.buyer, (o) => o.total).map((r) => {
        const own = list.filter((o) => o.buyer === r.label).map((o) => o.createdAt).sort();
        return { buyer: r.label, count: own.length, ltv: r.value, ticket: r.value / own.length, first: own[0], last: own.at(-1) };
      });
      return { columns: [col('buyer', 'Cliente'), col('count', 'Pedidos', 'number'), col('ltv', 'Valor histórico', 'money'), col('ticket', 'Ticket promedio', 'money'), col('first', 'Primera compra', 'date'), col('last', 'Última compra', 'date')], rows };
    },
  },
  {
    id: 'V5', group: 4, title: 'Utilidad proyectada por comisión',
    statement: 'Consolidar las utilidades operativas proyectadas de la plataforma con una comisión del 5 % sobre el valor bruto de cada venta.',
    params: [NUM('rate', 'Comisión (%)', 5), FROM(90), TO],
    run: (d, p) => {
      const rate = Number(p.rate) / 100;
      const list = valid(d.orders).filter((o) => inRange(o.createdAt, p));
      const rows = rankBy(list, (o) => o.seller, (o) => o.total).map((r) => ({ seller: r.label, gross: r.value, fee: Math.round(r.value * rate) }));
      rows.push({ seller: 'Total plataforma', gross: sum(rows, (r) => r.gross), fee: sum(rows, (r) => r.fee), _total: true });
      return { columns: [col('seller', 'Emprendedor / tienda'), col('gross', 'Ventas brutas', 'money'), col('fee', `Comisión ${p.rate} %`, 'money')], rows };
    },
  },
];

/** Valores por defecto de los parámetros de una consulta. */
export const defaultParams = (query, data) => Object.fromEntries(query.params.map((x) => [x.id, x.default(data)]));

/** URL de una consulta con sus parámetros: /admin/consultas?q=T1&p.text=foco&p.from=… */
export const queryUrl = (base, query, params) =>
  `${base}?${new URLSearchParams({ q: query.id, ...Object.fromEntries(Object.entries(params).map(([k, v]) => [`p.${k}`, v ?? ''])) })}`;

/** Consulta y parámetros desde la URL (los que faltan toman su valor por defecto). */
export function readQueryUrl(search, data) {
  const query = QUERIES.find((q) => q.id === search.get('q')) ?? QUERIES[0];
  const params = defaultParams(query, data);
  query.params.forEach((x) => { const v = search.get(`p.${x.id}`); if (v != null) params[x.id] = v; });
  return { query, params };
}
