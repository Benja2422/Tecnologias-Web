import { useState } from 'react';
import { Box } from '@mui/material';
import ChartTooltip from './ChartTooltip';
import { useElementWidth } from '../../../hooks/useElementWidth';
import { CHART, SERIES, niceTicks } from '../../../utils/chartTheme';

const PAD = { top: 12, right: 16, bottom: 28, left: 64 };

/**
 * Gráfico de líneas (evolución en el tiempo) con cruz y recuadro al pasar el mouse.
 * labels: etiquetas del eje X; series: [{ id, name, values: [número] }] (color por orden fijo de la paleta).
 * format(v): texto del valor; axisFormat(v): texto del eje Y; height en px; yMax: tope fijo del eje (p. ej. 5 estrellas).
 */
export default function LineChart({ labels, series, format = String, axisFormat = format, height = 240, yMax, ariaLabel }) {
  const [ref, width] = useElementWidth();
  const [hover, setHover] = useState(null);
  const n = labels.length;
  const ticks = yMax ? niceTicks(yMax, 5) : niceTicks(Math.max(0, ...series.flatMap((s) => s.values)));
  const top = ticks.at(-1);
  const w = width - PAD.left - PAD.right;
  const h = height - PAD.top - PAD.bottom;
  const x = (i) => PAD.left + (n <= 1 ? w / 2 : (i / (n - 1)) * w);
  const y = (v) => PAD.top + h - (v / top) * h;
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / 70)))); // etiquetas del eje X sin chocar
  const single = series.length === 1;

  const onMove = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left;
    const i = Math.round(((px - PAD.left) / Math.max(1, w)) * (n - 1));
    setHover(i >= 0 && i < n ? i : null);
  };

  return (
    <Box ref={ref} sx={{ position: 'relative', width: '100%' }}>
      <svg width={width} height={height} role="img" aria-label={ariaLabel} onMouseMove={onMove} onMouseLeave={() => setHover(null)} style={{ display: 'block', fontFamily: 'inherit' }}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke={t === 0 ? CHART.axis : CHART.grid} strokeWidth="1" />
            <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={CHART.text}>{axisFormat(t)}</text>
          </g>
        ))}
        {labels.map((l, i) => (i % every === 0 || i === n - 1) && (
          <text key={l + i} x={x(i)} y={height - 8} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} fontSize="11" fill={CHART.text}>{l}</text>
        ))}
        {series.map((s, k) => {
          const color = SERIES[k % SERIES.length];
          const d = s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
          return (
            <g key={s.id}>
              {single && n > 1 && <path d={`${d} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={color} opacity="0.08" />}
              <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            </g>
          );
        })}
        {hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + h} stroke={CHART.axis} strokeWidth="1" />
            {series.map((s, k) => <circle key={s.id} cx={x(hover)} cy={y(s.values[hover])} r="4.5" fill={SERIES[k % SERIES.length]} stroke="#fff" strokeWidth="2" />)}
          </g>
        )}
      </svg>
      {hover != null && (
        <ChartTooltip
          x={x(hover)} y={PAD.top + h / 2} flip={x(hover) > width * 0.65} title={labels[hover]}
          rows={series.map((s, k) => ({ label: s.name, value: format(s.values[hover]), color: single ? null : SERIES[k % SERIES.length] }))}
        />
      )}
    </Box>
  );
}
