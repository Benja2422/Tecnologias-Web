// Formato de las celdas del módulo de consultas (pantalla, PDF y CSV).
import { formatPrice } from './format';
import { formatDMY } from './quotations';

const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v);

/** Texto de una celda según el tipo de su columna. */
export function formatCell(value, type) {
  if (value == null || value === '') return '—';
  if (type === 'money') return formatPrice(Math.round(value));
  if (type === 'number') return Number(value).toLocaleString('es-CL');
  if (type === 'decimal') return Number(value).toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (type === 'pct') return `${Number(value).toLocaleString('es-CL', { maximumFractionDigits: 1 })} %`;
  if (type === 'date') return isDate(value) ? formatDMY(value) : String(value);
  return String(value);
}

/** Valor para el CSV: números sin formato y fechas legibles. */
export function csvCell(value, type) {
  if (value == null) return '';
  if (['money', 'number'].includes(type)) return Math.round(value * 100) / 100;
  if (['decimal', 'pct'].includes(type)) return Math.round(value * 10) / 10;
  if (type === 'date') return isDate(value) ? formatDMY(value) : value;
  return value;
}

export const isNumericType = (type) => ['money', 'number', 'decimal', 'pct'].includes(type);
