import { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import TableRowsOutlinedIcon from '@mui/icons-material/TableRowsOutlined';
import BarChartOutlinedIcon from '@mui/icons-material/BarChartOutlined';
import { colors } from '../../../utils/theme';

/**
 * Tarjeta de un gráfico con título, descripción y la opción de ver los mismos datos como tabla.
 * table: { columns: [texto], rows: [[celda]] } (opcional). legend: leyenda bajo el título (opcional).
 */
export default function ChartCard({ title, subtitle, legend, table, children, sx }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Box component="section" aria-label={title} sx={{ bgcolor: '#fff', border: '1px solid #E5E7EB', borderRadius: 3, p: { xs: 2, md: 2.5 }, minWidth: 0, display: 'flex', flexDirection: 'column', ...sx }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5, mb: 2 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h3" sx={{ fontSize: 15, fontWeight: 600, color: colors.ink }}>{title}</Typography>
          {subtitle && <Typography sx={{ mt: 0.25, fontSize: 12.5, color: colors.muted }}>{subtitle}</Typography>}
          {legend && <Box sx={{ mt: 1 }}>{legend}</Box>}
        </Box>
        {table && (
          <Button onClick={() => setAsTable((v) => !v)} startIcon={asTable ? <BarChartOutlinedIcon /> : <TableRowsOutlinedIcon />} aria-pressed={asTable}
            sx={{ flexShrink: 0, height: 28, px: 1, borderRadius: '6px', fontFamily: 'inherit', fontSize: 12, fontWeight: 600, textTransform: 'none', color: colors.muted, '& svg': { fontSize: 16 } }}>
            {asTable ? 'Gráfico' : 'Tabla'}
          </Button>
        )}
      </Box>
      {asTable && table ? (
        <Box sx={{ overflowX: 'auto', maxHeight: 280 }}>
          <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
            <thead><tr>{table.columns.map((c, i) => <Box component="th" key={c} sx={{ textAlign: i ? 'right' : 'left', fontWeight: 600, color: '#4B5563', py: 0.75, px: 1, borderBottom: '1px solid #E5E7EB', position: 'sticky', top: 0, bgcolor: '#fff' }}>{c}</Box>)}</tr></thead>
            <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <Box component="td" key={j} sx={{ textAlign: j ? 'right' : 'left', py: 0.6, px: 1, borderBottom: '1px solid #F3F4F6', color: colors.ink, whiteSpace: 'nowrap' }}>{c}</Box>)}</tr>)}</tbody>
          </Box>
        </Box>
      ) : (
        <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
      )}
    </Box>
  );
}
