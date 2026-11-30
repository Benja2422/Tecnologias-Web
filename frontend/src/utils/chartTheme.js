// Colores y medidas comunes de los gráficos del panel de administración.
// Paleta categórica validada para daltonismo (usar en este orden fijo, nunca rotada ni generada).
export const SERIES = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
export const CHART = {
  grid: '#EEF0F2',
  axis: '#D9DCE1',
  text: '#6B7280',
  ink: '#1F2937',
  surface: '#ffffff',
  font: 'inherit',
};

/** Marcas "bonitas" para un eje que parte en 0: [0, 25, 50, 75, 100]. */
export function niceTicks(max, count = 4) {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}

/** Montos compactos para ejes: 1.250.000 → "$1,3 M", 45.000 → "$45 mil". */
export function compactMoney(v) {
  if (Math.abs(v) >= 1e6) return `$${(v / 1e6).toLocaleString('es-CL', { maximumFractionDigits: 1 })} M`;
  if (Math.abs(v) >= 1e3) return `$${Math.round(v / 1e3).toLocaleString('es-CL')} mil`;
  return `$${v}`;
}
