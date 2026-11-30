const clp = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });

export const formatPrice = (value) => clp.format(value);

export const getInitials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('');

export const discountPercent = (price, originalPrice) =>
  originalPrice && originalPrice > price ? Math.round((1 - price / originalPrice) * 100) : 0;

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

/** '2026-01-14' → '14 Ene 2026' */
export const formatShortDate = (iso = '') => {
  const [y, m, d] = iso.split('-').map(Number);
  return y && m && d ? `${String(d).padStart(2, '0')} ${MONTHS[m - 1]} ${y}` : '';
};

/** Agrega puntos de miles a un texto de dígitos: '1500000' → '1.500.000'. */
export const formatThousands = (digits = '') => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Primera línea de una dirección: 'Avenida Vitacura 5432, Oficina 801'. */
export const streetLine = (a) => [`${a.street} ${a.number}`.trim(), a.apartment].filter(Boolean).join(', ');

/** Dirección completa en una línea: calle y número, depto, sector, comuna, provincia y región. */
export const formatAddress = (a) =>
  [streetLine(a), a.sector, a.commune, a.province, a.region].filter(Boolean).join(', ');
