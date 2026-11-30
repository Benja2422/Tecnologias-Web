import { useState } from 'react';
import { Box } from '@mui/material';
import ChartTooltip from './ChartTooltip';
import { useElementWidth } from '../../../hooks/useElementWidth';
import { CHART, SERIES, niceTicks } from '../../../utils/chartTheme';

const PAD = { top: 12, right: 12, bottom: 28, left: 56 };

/**
 * Barras verticales (una serie). data: [{ label, value, hint? }]; format(v): texto del valor; axisFormat(v): eje Y.
 * highlight: índice de la barra a destacar (las demás quedan más suaves).
 */
export default function BarChart({ data, format = String, axisFormat = format, height = 220, color = SERIES[0], highlight = null, ariaLabel }) {
  const [ref, width] = useElementWidth();
  const [hover, setHover] = useState(null);
  const ticks = niceTicks(Math.max(0, ...data.map((d) => d.value)));
  const top = ticks.at(-1);
  const w = width - PAD.left - PAD.right;
  const h = height - PAD.top - PAD.bottom;
  const slot = w / Math.max(1, data.length);
  const bw = Math.min(44, slot * 0.62);
  const y = (v) => PAD.top + h - (v / top) * h;
  const r = Math.min(4, bw / 2);

  return (
    <Box ref={ref} sx={{ position: 'relative', width: '100%' }}>
      <svg width={width} height={height} role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)} style={{ display: 'block', fontFamily: 'inherit' }}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? CHART.axis : CHART.grid} strokeWidth="1" />
            <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={CHART.text}>{axisFormat(t)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const cx = PAD.left + slot * i + slot / 2;
          const bh = Math.max(0, y(0) - y(d.value));
          const dim = (highlight != null && highlight !== i) || (hover != null && hover !== i);
          const x0 = cx - bw / 2;
          const y0 = y(d.value);
          // barra con las esquinas superiores redondeadas y la base recta sobre el eje
          const path = bh <= r ? `M${x0},${y(0)} h${bw} v${-bh} h${-bw} Z`
            : `M${x0},${y(0)} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + bw - r} Q${x0 + bw},${y0} ${x0 + bw},${y0 + r} V${y(0)} Z`;
          return (
            <g key={d.label} onMouseEnter={() => setHover(i)}>
              <rect x={cx - slot / 2} y={PAD.top} width={slot} height={h} fill="transparent" />
              <path d={path} fill={color} opacity={dim ? 0.35 : 1} />
              <text x={cx} y={height - 8} textAnchor="middle" fontSize="11" fill={CHART.text}>{slot < d.label.length * 6.2 ? d.label.split(' ')[0] : d.label}</text>
            </g>
          );
        })}
      </svg>
      {hover != null && (
        <ChartTooltip
          x={PAD.left + slot * hover + slot / 2} y={y(data[hover].value) + 4} flip={hover > data.length * 0.6}
          title={data[hover].label} rows={[{ label: data[hover].hint ?? 'Valor', value: format(data[hover].value) }]}
        />
      )}
    </Box>
  );
}
