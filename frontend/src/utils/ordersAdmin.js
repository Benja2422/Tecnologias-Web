// Textos y filtros del panel de pedidos del administrador.

/** Estados del enunciado (iguales a los del panel de emprendedor) + Anulado. */
export const ADMIN_ORDER_STATUSES = ['Recibido', 'En preparación', 'Enviado', 'Entregado'];
export const ORDER_STATUS_TONE = { Recibido: 'blue', 'En preparación': 'orange', Enviado: 'red', Entregado: 'green', Anulado: 'grey' };
export const PERIODS = [{ id: '7', name: 'Últimos 7 días' }, { id: '30', name: 'Últimos 30 días' }, { id: '90', name: 'Últimos 90 días' }, { id: 'todo', name: 'Todo el historial' }];
/** ¿La fecha cae en el período elegido ('7' | '30' | '90' | 'todo')? */
export const inPeriod = (iso, period, now = new Date()) => period === 'todo' || now - new Date(iso) <= Number(period) * 86400000;
