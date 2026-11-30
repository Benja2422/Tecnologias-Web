// Historial de ventas de ejemplo (últimos 6 meses) de las tiendas de la plataforma, para el dashboard y el
// módulo de consultas del administrador. Se genera de forma determinista (siempre los mismos datos).
// Reemplazar por src/services cuando exista el backend.
const HOUR = 3600000;
const DAY = 24 * HOUR;

// Generador pseudoaleatorio con semilla fija (mulberry32)
function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// [tienda, [[producto, precio, tipo, peso kg]]]
const STORES = [
  ['TechStore', [['Notebook Lenovo ThinkPad E14', 649990, 'producto', 2.1], ['Mouse inalámbrico Logitech', 19990, 'producto', 0.2], ['Monitor 27" QHD', 229990, 'producto', 6.5], ['Teclado mecánico RGB', 54990, 'producto', 1.1]]],
  ['ElectroHogar SpA', [['Hervidor Eléctrico 1,7 L', 24990, 'producto', 1.2], ['Aspiradora Robot S5', 159990, 'producto', 3.4], ['Refrigerador No Frost 320 L', 429990, 'producto', 58], ['Microondas 25 L', 79990, 'producto', 12]]],
  ['Muebles del Sur', [['Escritorio de Roble 120 cm', 189990, 'producto', 32], ['Silla ergonómica Pro', 129990, 'producto', 14], ['Repisa flotante', 24990, 'producto', 3]]],
  ['TecnoPlus Ltda.', [['Notebook Lenovo IdeaPad 3', 329990, 'producto', 1.9], ['Monitor 24" Full HD', 119990, 'producto', 4.8], ['Disco SSD 1 TB', 59990, 'producto', 0.1]]],
  ['Libros Austral', [['Saga Fundación (3 tomos)', 38990, 'producto', 1.6], ['Cien años de soledad', 14990, 'producto', 0.6], ['Marcapáginas de cuero', 3990, 'producto', 0.05]]],
  ['CleanPro SpA', [['Limpieza profunda de hogar', 48000, 'servicio', 0], ['Lavado de alfombras', 25000, 'servicio', 0]]],
  ['Lex Asesorías', [['Asesoría legal (1 hora)', 45000, 'servicio', 0], ['Redacción de contrato', 90000, 'servicio', 0]]],
  ['Profe en Casa', [['Clases de matemáticas (pack 4)', 60000, 'servicio', 0], ['Preparación PAES (mensual)', 120000, 'servicio', 0]]],
  ['KineSalud', [['Sesión de kinesiología', 30000, 'servicio', 0]]],
];

// [comuna, región, peso] (más pedidos en la Región Metropolitana)
const PLACES = [
  ['Santiago', 'Metropolitana de Santiago', 6], ['Providencia', 'Metropolitana de Santiago', 4], ['Maipú', 'Metropolitana de Santiago', 4],
  ['Puente Alto', 'Metropolitana de Santiago', 3], ['La Florida', 'Metropolitana de Santiago', 3], ['Las Condes', 'Metropolitana de Santiago', 3],
  ['Valparaíso', 'Valparaíso', 2], ['Viña del Mar', 'Valparaíso', 3], ['Concepción', 'Biobío', 3], ['Talcahuano', 'Biobío', 1],
  ['Temuco', 'La Araucanía', 2], ['Puerto Montt', 'Los Lagos', 3], ['Osorno', 'Los Lagos', 2], ['Valdivia', 'Los Ríos', 1],
  ['Talca', 'Maule', 1], ['Rancagua', "Libertador General Bernardo O'Higgins", 2], ['La Serena', 'Coquimbo', 2], ['Antofagasta', 'Antofagasta', 2],
];
const STREETS = ['Av. Libertador', 'Los Aromos', 'Avenida Pedro Montt', 'Camino a Melipilla', 'Pasaje Los Olmos', 'Calle Freire', 'Av. Alemania', 'San Martín', 'Camino Real', 'Los Carrera'];
const BUYERS = [
  'Valentina Rojas', 'Tomás Herrera', 'Rodrigo Pizarro', 'Fernanda Muñoz', 'Ignacio Vera', 'Camila Fuentes', 'Matías Contreras', 'Josefa Araya',
  'Benjamín Soto', 'Antonia Vargas', 'Diego Sepúlveda', 'Martina Tapia', 'Vicente Núñez', 'Florencia Morales', 'Joaquín Valenzuela', 'Catalina Silva',
  'Agustín Carrasco', 'Isidora Oyarzún', 'Lucas Fernández', 'Emilia Castro', 'Juan Pérez',
];
// Días de tránsito típicos por empresa (antes del ajuste por distancia)
const CARRIERS = [['Chilexpress', 1.4], ['Starken', 2.4], ['Blue Express', 1.9], ['Correos de Chile', 3.6]];
const FAR = new Set(['Antofagasta', 'Los Lagos', 'La Araucanía', 'Los Ríos', 'Coquimbo']);
const RETURN_REASONS = ['El producto llegó dañado.', 'No corresponde a la descripción.', 'Me equivoqué de modelo.', 'Dejó de funcionar a los pocos días.', 'Llegó incompleto.'];
const CANCEL_REASONS = ['Solicitud del cliente', 'Pago rechazado o sospecha de fraude', 'Sin stock del vendedor'];
const REVIEW_TEXT = {
  5: ['Excelente, llegó antes de lo esperado. Recomendado.', 'Excelente calidad y muy buena atención.', 'Todo perfecto, lo recomiendo.'],
  4: ['Muy buen producto, el despacho se demoró un poco.', 'Buena relación precio-calidad. Recomendado.', 'Conforme con la compra.'],
  3: ['Cumple, pero el embalaje venía deteriorado.', 'Regular, esperaba un poco más.'],
  2: ['La atención fue deficiente y el despacho tardó mucho.', 'No es lo que mostraban las fotos.'],
  1: ['Producto deficiente, dejó de funcionar.', 'Pésima experiencia, nunca respondieron mis mensajes.'],
};

const pick = (r, list) => list[Math.floor(r() * list.length)];
const pickWeighted = (r, list) => {
  const total = list.reduce((s, x) => s + x[2], 0);
  let n = r() * total;
  for (const x of list) { n -= x[2]; if (n <= 0) return x; }
  return list[list.length - 1];
};
const iso = (ms) => new Date(ms).toISOString();

function generate() {
  const r = rng(20261109);
  const now = Date.now();
  const orders = [];
  const reviews = [];
  let num = 7000;
  // ~1,4 pedidos por día durante 180 días, con más demanda los fines de semana y en las últimas semanas
  for (let day = 180; day >= 1; day -= 1) {
    const date = new Date(now - day * DAY);
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    const trend = 1 + (180 - day) / 260;
    const count = Math.floor(r() * (weekend ? 2.6 : 1.8) * trend);
    for (let k = 0; k < count; k += 1) {
      num += 1;
      const createdMs = now - day * DAY + Math.floor((8 + r() * 13) * HOUR);
      const [seller, products] = pick(r, STORES);
      const lines = [];
      const n = 1 + Math.floor(r() * (products.length > 2 ? 2.4 : 1.4));
      for (let j = 0; j < n; j += 1) {
        const [name, price, kind, weight] = pick(r, products);
        if (lines.some((l) => l.name === name)) continue;
        lines.push({ name, quantity: kind === 'servicio' ? 1 : 1 + Math.floor(r() * (price < 30000 ? 4 : 1.6)), unitPrice: price, kind, weightKg: weight });
      }
      const [commune, region] = pickWeighted(r, PLACES);
      const service = lines.every((l) => l.kind === 'servicio');
      const [carrier, base] = pick(r, CARRIERS);
      const transitDays = service ? 0 : Math.max(1, Math.round((base + (FAR.has(region) ? 1.6 : 0) + r() * 1.5) * 10) / 10);
      const age = (now - createdMs) / DAY;
      const timeline = { confirmado: iso(createdMs) };
      const prepMs = createdMs + (4 + r() * 20) * HOUR;
      const shipMs = prepMs + (6 + r() * 30) * HOUR;
      const deliverMs = shipMs + transitDays * DAY;
      if (prepMs < now) timeline.preparando = iso(prepMs);
      if (shipMs < now) timeline.enviado = iso(shipMs);
      if (deliverMs < now && age > 2) timeline.entregado = iso(service ? shipMs : deliverMs);
      const cancelled = r() < 0.04 ? { reason: pick(r, CANCEL_REASONS), note: '', at: iso(createdMs + 6 * HOUR) } : null;
      const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
      const discount = r() < 0.15 ? Math.round((subtotal * (r() < 0.5 ? 0.05 : 0.1)) / 10) * 10 : 0;
      const card = r() < 0.72;
      const id = `TM-${num}`;
      const order = {
        id, createdAt: iso(createdMs), buyer: pick(r, BUYERS), seller,
        items: lines.map((l) => (discount ? { ...l, unitPrice: Math.round((l.unitPrice * (1 - discount / subtotal)) / 10) * 10, listPrice: l.unitPrice } : l)),
        discount,
        shippingName: service ? null : 'Despacho estándar', shippingCost: service ? 0 : subtotal > 150000 ? 0 : 3990 + Math.floor(r() * 3) * 1000,
        address: `${pick(r, STREETS)} ${100 + Math.floor(r() * 2900)}, ${commune}, ${region}`, commune, region,
        payment: card ? { method: 'tarjeta', brand: pick(r, ['Visa', 'Mastercard', 'Visa', 'American Express', 'Redcompra']), last4: String(1000 + Math.floor(r() * 9000)) } : { method: 'transferencia', code: `TRF-${date.getFullYear()}-${String(num).padStart(5, '0')}` },
        timeline: cancelled ? { confirmado: timeline.confirmado } : timeline,
        carrier: service || !timeline.enviado || cancelled ? null : carrier,
        tracking: service || !timeline.enviado || cancelled ? null : `${carrier.slice(0, 2).toUpperCase()}${Math.floor(10000000 + r() * 89999999)}`,
        returns: [], cancelled,
      };
      if (!cancelled && timeline.entregado && !service && r() < 0.12) {
        const l = pick(r, lines);
        order.returns.push({ id: `DEV-${num}`, product: l.name, reason: pick(r, RETURN_REASONS), status: r() < 0.8 ? 'Aceptada' : 'Rechazada', amount: l.unitPrice * l.quantity, at: iso(deliverMs + 3 * DAY) });
      }
      orders.push(order);
      if (!cancelled && timeline.entregado && r() < 0.45) {
        const slow = transitDays > 4;
        const roll = r();
        const rating = order.returns.length ? (roll < 0.6 ? 1 : 2) : slow ? (roll < 0.4 ? 3 : roll < 0.7 ? 4 : 2) : roll < 0.55 ? 5 : roll < 0.85 ? 4 : roll < 0.95 ? 3 : 2;
        const reviewMs = Math.min(now - HOUR, new Date(timeline.entregado).getTime() + (1 + r() * 5) * DAY);
        reviews.push({ id: `RES-${num}`, createdAt: iso(reviewMs), buyer: order.buyer, seller, target: lines[0].name, rating, comment: pick(r, REVIEW_TEXT[rating]), orderId: id });
      }
    }
  }
  return { orders: orders.reverse(), reviews: reviews.reverse() };
}

const generated = generate();
/** Pedidos históricos generados (más reciente primero). */
export const historyOrders = generated.orders;
/** Reseñas de esos pedidos. */
export const historyReviews = generated.reviews;
