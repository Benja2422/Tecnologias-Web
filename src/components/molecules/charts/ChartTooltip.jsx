import { Box } from '@mui/material';
import { CHART } from '../../../utils/chartTheme';

/** Recuadro flotante de un gráfico. x, y: posición (px) dentro del contenedor; flip: se abre hacia la izquierda. */
export default function ChartTooltip({ x, y, flip = false, title, rows }) {
  return (
    <Box
      role="status"
      sx={{
        position: 'absolute', left: x, top: y, transform: `translate(${flip ? 'calc(-100% - 12px)' : '12px'}, -50%)`,
        pointerEvents: 'none', zIndex: 2, minWidth: 140, px: 1.5, py: 1, bgcolor: '#fff', border: '1px solid #E5E7EB',
        borderRadius: '8px', boxShadow: '0 4px 14px rgba(0,0,0,.08)', fontSize: 12.5, color: CHART.ink, whiteSpace: 'nowrap',
      }}
    >
      <Box sx={{ fontWeight: 600, mb: 0.5 }}>{title}</Box>
      {rows.map((r) => (
        <Box key={r.label} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.15 }}>
          {r.color && <Box component="span" sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: r.color, flexShrink: 0 }} />}
          <Box component="span" sx={{ color: CHART.text }}>{r.label}</Box>
          <Box component="span" sx={{ ml: 'auto', pl: 2, fontWeight: 600 }}>{r.value}</Box>
        </Box>
      ))}
    </Box>
  );
}
