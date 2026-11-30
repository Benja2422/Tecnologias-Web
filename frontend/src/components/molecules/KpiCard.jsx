import { Box, Typography } from '@mui/material';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import { colors } from '../../utils/theme';

/**
 * Indicador con su variación frente al período anterior. delta: % (null = sin base);
 * goodWhenUp: false si subir es malo (p. ej. tiempo de entrega). hint: texto bajo el valor.
 */
export default function KpiCard({ label, value, delta = null, goodWhenUp = true, hint }) {
  const up = delta != null && delta > 0;
  const flat = delta == null || Math.abs(delta) < 0.5;
  const good = flat ? null : up === goodWhenUp;
  const tone = good == null ? '#6B7280' : good ? '#15803D' : '#B91C1C';
  const Icon = up ? ArrowUpwardIcon : ArrowDownwardIcon;
  return (
    <Box sx={{ bgcolor: '#fff', border: '1px solid #E5E7EB', borderRadius: 3, px: 2.5, py: 2.25, minWidth: 0 }}>
      <Typography sx={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.03em', textTransform: 'uppercase', color: '#9CA3AF' }}>{label}</Typography>
      <Typography sx={{ mt: 1, fontSize: { xs: 22, md: 26 }, fontWeight: 700, lineHeight: 1.15, color: colors.ink, overflowWrap: 'anywhere' }}>{value}</Typography>
      <Box sx={{ mt: 0.75, display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap', fontSize: 12.5, color: tone }}>
        {!flat && <Icon sx={{ fontSize: 15 }} aria-hidden />}
        <span>{delta == null ? 'Sin datos del período anterior' : flat ? 'Igual que el período anterior' : `${Math.abs(delta).toLocaleString('es-CL', { maximumFractionDigits: 1 })} % vs. período anterior`}</span>
      </Box>
      {hint && <Typography sx={{ mt: 0.25, fontSize: 12, color: '#9CA3AF' }}>{hint}</Typography>}
    </Box>
  );
}
