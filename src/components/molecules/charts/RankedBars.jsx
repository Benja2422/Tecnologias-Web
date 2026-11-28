import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CHART, SERIES } from '../../../utils/chartTheme';

/**
 * Ranking en barras horizontales (de mayor a menor). data: [{ label, value, note? }]; format(v): texto del valor.
 * Cada fila muestra el nombre, la barra y el valor; al pasar el mouse se destaca la fila.
 */
export default function RankedBars({ data, format = String, color = SERIES[0], ariaLabel, empty = 'Sin datos en el período.' }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(0, ...data.map((d) => d.value));
  if (!data.length) return <Typography sx={{ py: 4, textAlign: 'center', fontSize: 13, color: CHART.text }}>{empty}</Typography>;
  return (
    <Box role="list" aria-label={ariaLabel} sx={{ display: 'grid', gap: 1 }} onMouseLeave={() => setHover(null)}>
      {data.map((d, i) => (
        <Box role="listitem" key={d.label} onMouseEnter={() => setHover(i)} sx={{ display: 'grid', gridTemplateColumns: 'minmax(90px, 38%) minmax(0, 1fr) auto', alignItems: 'center', gap: 1.25, py: 0.25 }}>
          <Typography sx={{ fontSize: 12.5, color: CHART.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={d.note ? `${d.label} · ${d.note}` : d.label}>{d.label}</Typography>
          <Box sx={{ height: 10, borderRadius: '0 4px 4px 0', bgcolor: CHART.grid, overflow: 'hidden' }}>
            <Box sx={{ height: '100%', width: `${max ? (d.value / max) * 100 : 0}%`, minWidth: d.value ? 3 : 0, bgcolor: color, borderRadius: '0 4px 4px 0', opacity: hover != null && hover !== i ? 0.4 : 1, transition: 'opacity .15s' }} />
          </Box>
          <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: CHART.ink, textAlign: 'right', minWidth: 64, fontVariantNumeric: 'tabular-nums' }}>{format(d.value)}</Typography>
        </Box>
      ))}
    </Box>
  );
}
