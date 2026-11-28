import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, ButtonBase, Typography } from '@mui/material';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import AdminLayout from '../components/templates/AdminLayout';
import KpiCard from '../components/molecules/KpiCard';
import SegmentedToggle from '../components/molecules/SegmentedToggle';
import ChartCard from '../components/molecules/charts/ChartCard';
import LineChart from '../components/molecules/charts/LineChart';
import BarChart from '../components/molecules/charts/BarChart';
import RankedBars from '../components/molecules/charts/RankedBars';
import SegmentedBar from '../components/molecules/charts/SegmentedBar';
import { useAdminData } from '../hooks/useAdminData';
import { OVERDUE_HOURS } from '../hooks/useModerationFeed';
import {
  averageBy, avg, change, fmtDays, fmtNumber, kpis, leadDays, ordersIn, periodRange, rankBy, ratingByMonth, ratingDistribution,
  revenueByWeekday, revenueSeries, statusMix, sum, transitDays, weekendSplit, within,
} from '../utils/adminAnalytics';
import { CHART, SERIES, compactMoney } from '../utils/chartTheme';
import { CRITICAL_STOCK } from '../utils/seller';
import { formatPrice } from '../utils/format';
import { mockAdmin } from '../utils/mockUsers';
import { currentUser } from '../utils/mockCatalog';
import { colors } from '../utils/theme';

const CRUMBS = [{ label: 'Panel de Administración', href: '/admin' }, { label: 'Dashboard' }];
const PERIODS = [{ id: 7, label: '7 días' }, { id: 30, label: '30 días' }, { id: 90, label: '90 días' }, { id: 180, label: '6 meses' }];
const grid = { display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(2, minmax(0, 1fr))' } };
const wide = { gridColumn: { lg: '1 / -1' } };
const money = (v) => formatPrice(Math.round(v));
const HOUR = 3600000;

function Section({ id, title, subtitle, children }) {
  return (
    <Box component="section" aria-labelledby={id} sx={{ mt: 4 }}>
      <Typography id={id} component="h2" sx={{ fontSize: 19, fontWeight: 700, color: colors.ink }}>{title}</Typography>
      <Typography sx={{ mt: 0.25, mb: 2, fontSize: 13.5, color: colors.muted }}>{subtitle}</Typography>
      <Box sx={grid}>{children}</Box>
    </Box>
  );
}

const Legend = ({ items }) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
    {items.map((name, i) => (
      <Box key={name} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontSize: 12.5, color: CHART.text }}>
        <Box component="span" sx={{ width: 14, height: 2, bgcolor: SERIES[i], borderRadius: 1 }} />{name}
      </Box>
    ))}
  </Box>
);

/**
 * Panel de control estadístico del administrador: análisis comercial (ingresos y temporalidad), operativo
 * (distribución, tiempos de entrega y concentración logística) y de calidad (satisfacción, alertas y atención).
 */
export default function AdminDashboardPage() {
  const { orders, catalog, questions, conversations, reviews, quotations } = useAdminData();
  const [days, setDays] = useState(30);

  const d = useMemo(() => {
    const now = new Date();
    const { from, to, prevFrom, prevTo } = periodRange(days, now);
    const cur = ordersIn(orders, from, to);
    const prev = ordersIn(orders, prevFrom, prevTo);
    const k = kpis(cur);
    const kp = kpis(prev);
    const revCur = revenueSeries(cur, from, to);
    const revPrev = revenueSeries(prev, prevFrom, prevTo);
    const revs = reviews.filter((r) => within(r.createdAt, from, to));
    const revsPrev = reviews.filter((r) => within(r.createdAt, prevFrom, prevTo));
    const all = orders.filter((o) => within(o.createdAt, from, to)); // incluye anulados (para el estado)
    const shipped = cur.filter((o) => transitDays(o) != null);
    const lead = cur.map(leadDays).filter((v) => v != null);
    const stale = orders.filter((o) => !o.cancelled && ['Recibido', 'En preparación'].includes(o.status) && now - new Date(o.createdAt) > OVERDUE_HOURS * HOUR);
    const units = cur.flatMap((o) => o.items.filter((i) => i.kind !== 'servicio').map((i) => ({ name: i.name, q: i.quantity })));
    const returnsApproved = cur.flatMap((o) => o.returns.filter((x) => x.status === 'Aceptada'));
    const sellerRatings = averageBy(reviews.filter((r) => within(r.createdAt, new Date(now.getTime() - 180 * 86400000), to)), (r) => r.seller, (r) => r.rating)
      .filter((s) => s.count >= 2).sort((a, b) => a.value - b.value);
    const critical = catalog.filter((r) => r.kind === 'producto' && !r.removed && r.stock != null && r.stock < CRITICAL_STOCK);
    const lateQuestions = questions.filter((q) => q.status === 'Alerta');
    const lateChats = conversations.filter((c) => c.status === 'Alerta');
    const expiring = quotations.filter((q) => (q.status === 'Solicitada' || q.status === 'Respondida') && q.daysLeft <= 3);
    const answered = questions.filter((q) => q.answer?.at);
    const responseHours = answered.length ? avg(answered.map((q) => (new Date(q.answer.at) - new Date(q.askedAt)) / HOUR)) : null;
    const rating = revs.length ? avg(revs.map((r) => r.rating)) : null;
    const ratingPrev = revsPrev.length ? avg(revsPrev.map((r) => r.rating)) : null;
    return {
      k, kp, revCur, revPrev, rating, ratingPrev, revsCount: revs.length,
      weekday: revenueByWeekday(cur), split: weekendSplit(cur),
      bySeller: rankBy(cur, (o) => o.seller, (o) => o.total).slice(0, 8),
      topProducts: rankBy(units, (u) => u.name, (u) => u.q).slice(0, 6),
      status: statusMix(all),
      carriers: averageBy(shipped, (o) => o.carrier, transitDays).sort((a, b) => a.value - b.value),
      regions: rankBy(cur.filter((o) => o.region && o.items.some((i) => i.kind !== 'servicio')), (o) => o.region).slice(0, 8),
      onTime: lead.length ? (lead.filter((v) => v <= 5).length / lead.length) * 100 : null,
      stale, heavy: cur.filter((o) => sum(o.items, (i) => (i.weightKg ?? 0) * i.quantity) > 10).length,
      dist: ratingDistribution(revs), monthly: ratingByMonth(reviews, 6, now), sellerRatings,
      critical, lateQuestions, lateChats, expiring, responseHours,
      returnRate: cur.length ? (returnsApproved.length / cur.length) * 100 : 0, refunded: sum(returnsApproved, (x) => x.amount),
    };
  }, [orders, catalog, questions, conversations, reviews, quotations, days]);

  const alerts = [
    { n: d.lateQuestions.length, text: ['pregunta pública', 'preguntas públicas', `con más de ${OVERDUE_HOURS} h sin respuesta`], to: '/admin/moderacion' },
    { n: d.lateChats.length, text: ['conversación', 'conversaciones', `con más de ${OVERDUE_HOURS} h sin réplica del vendedor`], to: '/admin/moderacion' },
    { n: d.stale.length, text: ['pedido', 'pedidos', `sin despachar hace más de ${OVERDUE_HOURS} h`], to: '/admin/pedidos' },
    { n: d.critical.length, text: ['publicación', 'publicaciones', `con stock crítico (menos de ${CRITICAL_STOCK} unidades)`], to: '/admin/productos' },
    { n: d.sellerRatings.filter((s) => s.value < 3).length, text: ['tienda', 'tiendas', 'con calificación promedio menor a 3'], to: '/admin/consultas?q=F5' },
    { n: d.expiring.length, text: ['cotización que vence', 'cotizaciones que vencen', 'en 3 días o menos'], to: '/admin/cotizaciones' },
  ];

  return (
    <AdminLayout headerProps={{ user: currentUser }} crumbs={CRUMBS} admin={mockAdmin}>
      <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography component="h1" sx={{ fontSize: { xs: 26, md: 32 }, fontWeight: 700, color: colors.ink }}>Dashboard</Typography>
          <Typography sx={{ mt: 0.5, fontSize: 14, color: colors.muted }}>Indicadores de toda la plataforma. Las variaciones comparan con el período anterior de igual duración.</Typography>
        </Box>
        <Box sx={{ width: { xs: '100%', sm: 380 } }}>
          <SegmentedToggle label="Período" options={PERIODS} value={days} onChange={setDays} />
        </Box>
      </Box>

      <Box sx={{ mt: 3, display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(5, minmax(0, 1fr))' } }}>
        <KpiCard label="Ingresos" value={money(d.k.revenue)} delta={change(d.k.revenue, d.kp.revenue)} />
        <KpiCard label="Pedidos" value={d.k.count.toLocaleString('es-CL')} delta={change(d.k.count, d.kp.count)} />
        <KpiCard label="Ticket promedio" value={money(d.k.ticket)} delta={change(d.k.ticket, d.kp.ticket)} />
        <KpiCard label="Tiempo de entrega" value={fmtDays(d.k.lead)} delta={d.k.lead != null && d.kp.lead ? change(d.k.lead, d.kp.lead) : null} goodWhenUp={false} hint="Desde la compra hasta la entrega" />
        <KpiCard label="Calificación" value={d.rating == null ? 'Sin reseñas' : `${fmtNumber(d.rating)} de 5`} delta={d.rating != null && d.ratingPrev ? change(d.rating, d.ratingPrev) : null} hint={`${d.revsCount} reseñas en el período`} />
      </Box>

      <Section id="dash-comercial" title="Análisis comercial" subtitle="Evolución de los ingresos y comportamiento de las ventas según temporalidad.">
        <ChartCard
          sx={wide}
          title={d.revCur.step === 1 ? 'Ingresos por día' : 'Ingresos por semana'}
          subtitle={`${money(d.k.revenue)} en el período · ${money(d.kp.revenue)} en el anterior`}
          legend={<Legend items={['Período actual', 'Período anterior']} />}
          table={{ columns: ['Fecha', 'Período actual', 'Período anterior'], rows: d.revCur.labels.map((l, i) => [l, money(d.revCur.values[i]), money(d.revPrev.values[i] ?? 0)]) }}
        >
          <LineChart
            labels={d.revCur.labels}
            series={[{ id: 'cur', name: 'Período actual', values: d.revCur.values }, { id: 'prev', name: 'Período anterior', values: d.revCur.values.map((_, i) => d.revPrev.values[i] ?? 0) }]}
            format={money} axisFormat={compactMoney} height={260} ariaLabel="Ingresos del período actual y del anterior"
          />
        </ChartCard>
        <ChartCard
          title="Ventas por día de la semana"
          subtitle={`Fines de semana: ${money(d.split.weekend.revenue)} (${d.split.weekend.count} pedidos) · Días hábiles: ${money(d.split.weekday.revenue)} (${d.split.weekday.count})`}
          table={{ columns: ['Día', 'Ingresos', 'Pedidos'], rows: d.weekday.map((w) => [w.label, money(w.value), w.count]) }}
        >
          <BarChart data={d.weekday.map((w) => ({ ...w, hint: `${w.count} pedidos` }))} format={money} axisFormat={compactMoney} ariaLabel="Ingresos por día de la semana" />
        </ChartCard>
        <ChartCard title="Ingresos por tienda" subtitle="Las 8 tiendas que más vendieron en el período" table={{ columns: ['Tienda', 'Ingresos'], rows: d.bySeller.map((s) => [s.label, money(s.value)]) }}>
          <RankedBars data={d.bySeller} format={compactMoney} ariaLabel="Ingresos por tienda" />
        </ChartCard>
        <ChartCard title="Productos más vendidos" subtitle="Unidades vendidas en el período" table={{ columns: ['Producto', 'Unidades'], rows: d.topProducts.map((p) => [p.label, p.value]) }}>
          <RankedBars data={d.topProducts} format={(v) => `${v} u.`} color={SERIES[0]} ariaLabel="Productos más vendidos" />
        </ChartCard>
        <ChartCard title="Devoluciones" subtitle="Devoluciones aprobadas sobre los pedidos del período">
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2, pt: 1 }}>
            <Box><Typography sx={{ fontSize: 30, fontWeight: 700, color: colors.ink }}>{fmtNumber(d.returnRate)} %</Typography><Typography sx={{ fontSize: 12.5, color: colors.muted }}>Tasa de devolución</Typography></Box>
            <Box><Typography sx={{ fontSize: 30, fontWeight: 700, color: colors.ink }}>{money(d.refunded)}</Typography><Typography sx={{ fontSize: 12.5, color: colors.muted }}>Capital reintegrado</Typography></Box>
          </Box>
        </ChartCard>
      </Section>

      <Section id="dash-operativo" title="Análisis operativo" subtitle="Eficiencia en la distribución, tiempos de entrega y concentración logística.">
        <ChartCard title="Pedidos por estado" subtitle={`${sum(d.status, (s) => s.value)} pedidos creados en el período`} table={{ columns: ['Estado', 'Pedidos'], rows: d.status.map((s) => [s.label, s.value]) }}>
          <SegmentedBar data={d.status} format={(v) => String(v)} ariaLabel="Pedidos por estado" />
          <Box sx={{ mt: 2.5, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1.5 }}>
            <Box><Typography sx={{ fontSize: 22, fontWeight: 700, color: d.stale.length ? colors.primary : colors.ink }}>{d.stale.length}</Typography><Typography sx={{ fontSize: 12, color: colors.muted }}>Sin despachar +{OVERDUE_HOURS} h</Typography></Box>
            <Box><Typography sx={{ fontSize: 22, fontWeight: 700, color: colors.ink }}>{d.onTime == null ? '—' : `${Math.round(d.onTime)} %`}</Typography><Typography sx={{ fontSize: 12, color: colors.muted }}>Entregados en 5 días o menos</Typography></Box>
            <Box><Typography sx={{ fontSize: 22, fontWeight: 700, color: colors.ink }}>{d.heavy}</Typography><Typography sx={{ fontSize: 12, color: colors.muted }}>Envíos de más de 10 kg</Typography></Box>
          </Box>
        </ChartCard>
        <ChartCard title="Tiempo de tránsito por transportista" subtitle="Promedio de días entre la salida y la llegada (menos es mejor)" table={{ columns: ['Empresa', 'Días promedio', 'Envíos'], rows: d.carriers.map((c) => [c.label, fmtNumber(c.value), c.count]) }}>
          <BarChart data={d.carriers.map((c) => ({ label: c.label, value: Math.round(c.value * 10) / 10, hint: `${c.count} envíos` }))} format={(v) => `${fmtNumber(v)} días`} axisFormat={(v) => `${fmtNumber(v, 0)} d`} ariaLabel="Días de tránsito por empresa de transporte" />
        </ChartCard>
        <ChartCard sx={wide} title="Concentración de envíos por región" subtitle="Pedidos con despacho en el período (las 8 regiones con más envíos)" table={{ columns: ['Región', 'Envíos'], rows: d.regions.map((r) => [r.label, r.value]) }}>
          <RankedBars data={d.regions} format={(v) => `${v} envíos`} ariaLabel="Envíos por región" />
        </ChartCard>
      </Section>

      <Section id="dash-calidad" title="Análisis de calidad" subtitle="Niveles de satisfacción, alertas de desempeño y atención al usuario.">
        <ChartCard title="Distribución de calificaciones" subtitle={`${d.revsCount} reseñas en el período`} table={{ columns: ['Estrellas', 'Reseñas'], rows: d.dist.map((x) => [x.label, x.value]) }}>
          <BarChart data={d.dist.map((x) => ({ ...x, hint: 'Reseñas' }))} format={(v) => String(v)} ariaLabel="Distribución de calificaciones" />
        </ChartCard>
        <ChartCard title="Calificación promedio por mes" subtitle="Últimos 6 meses" table={{ columns: ['Mes', 'Promedio', 'Reseñas'], rows: d.monthly.map((m) => [m.label, m.count ? fmtNumber(m.value) : '—', m.count]) }}>
          <LineChart labels={d.monthly.map((m) => m.label)} series={[{ id: 'r', name: 'Promedio', values: d.monthly.map((m) => Math.round(m.value * 100) / 100) }]} format={(v) => `${fmtNumber(v)} de 5`} axisFormat={(v) => fmtNumber(v, 0)} height={220} yMax={5} ariaLabel="Calificación promedio por mes" />
        </ChartCard>
        <ChartCard title="Tiendas con menor calificación" subtitle="Promedio de los últimos 6 meses (mínimo 2 reseñas)" table={{ columns: ['Tienda', 'Promedio', 'Reseñas'], rows: d.sellerRatings.map((s) => [s.label, fmtNumber(s.value), s.count]) }}>
          <RankedBars data={d.sellerRatings.slice(0, 6).map((s) => ({ label: s.label, value: Math.round(s.value * 10) / 10, note: `${s.count} reseñas` }))} format={(v) => `${fmtNumber(v)} ★`} color={SERIES[1]} ariaLabel="Tiendas con menor calificación" />
        </ChartCard>
        <ChartCard title="Alertas de desempeño y atención" subtitle={d.responseHours == null ? 'Sin preguntas respondidas aún' : `Tiempo promedio de respuesta a preguntas: ${fmtNumber(d.responseHours)} h`}>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.75 }}>
            {alerts.map((a) => (
              <Box component="li" key={a.text[1]}>
                <ButtonBase component={RouterLink} to={a.to} sx={{ width: '100%', justifyContent: 'flex-start', gap: 1.25, px: 1.25, py: 1, borderRadius: '8px', textAlign: 'left', bgcolor: a.n ? '#FEF6F6' : '#F6FBF7', '&:hover': { bgcolor: a.n ? '#FDECEC' : '#EEF8F1' } }}>
                  {a.n ? <WarningAmberOutlinedIcon sx={{ fontSize: 20, color: colors.primary }} /> : <CheckCircleOutlinedIcon sx={{ fontSize: 20, color: '#15803D' }} />}
                  <Typography sx={{ fontSize: 13.5, color: colors.ink }}><b>{a.n}</b> {a.n === 1 ? a.text[0] : a.text[1]} {a.text[2]}</Typography>
                  <ChevronRightIcon sx={{ ml: 'auto', fontSize: 18, color: '#9CA3AF' }} />
                </ButtonBase>
              </Box>
            ))}
          </Box>
        </ChartCard>
      </Section>
    </AdminLayout>
  );
}
