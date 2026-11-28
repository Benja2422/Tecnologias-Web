import { useState } from 'react';
import { Box, Typography } from '@mui/material';
import { CHART, SERIES } from '../../../utils/chartTheme';

/**
 * Parte de un todo en una barra segmentada (máx. ~6 partes) con su leyenda.
 * data: [{ label, value }] en orden fijo (el color sigue a la categoría, no a su tamaño).
 */
export default function SegmentedBar({ data, format = String, ariaLabel }) {
  const [hover, setHover] = useState(null);
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <Box>
      <Box role="img" aria-label={ariaLabel} sx={{ display: 'flex', gap: '2px', height: 28, borderRadius: '6px', overflow: 'hidden', bgcolor: CHART.grid }} onMouseLeave={() => setHover(null)}>
        {data.map((d, i) => d.value > 0 && (
          <Box key={d.label} onMouseEnter={() => setHover(i)} title={`${d.label}: ${format(d.value)}`}
            sx={{ flex: `${d.value} 0 0`, bgcolor: SERIES[i % SERIES.length], opacity: hover != null && hover !== i ? 0.4 : 1, transition: 'opacity .15s' }} />
        ))}
      </Box>
      <Box sx={{ mt: 1.5, display: 'grid', gap: 0.75, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }}>
        {data.map((d, i) => (
          <Box key={d.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: 12.5, color: CHART.ink, opacity: hover != null && hover !== i ? 0.55 : 1 }}>
            <Box component="span" sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: SERIES[i % SERIES.length], flexShrink: 0 }} />
            <Typography component="span" sx={{ fontSize: 12.5, color: CHART.text }}>{d.label}</Typography>
            <Typography component="span" sx={{ ml: 'auto', fontSize: 12.5, fontWeight: 600 }}>{format(d.value)}{total ? <Box component="span" sx={{ fontWeight: 400, color: CHART.text }}> · {Math.round((d.value / total) * 100)} %</Box> : null}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
