import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import DocumentLayout from '../components/templates/DocumentLayout';
import Logo from '../components/atoms/Logo';
import QueryResultTable from '../components/organisms/QueryResultTable';
import { useAdminData } from '../hooks/useAdminData';
import { QUERY_GROUPS, queryUrl, readQueryUrl } from '../utils/analyticQueries';
import { formatCell } from '../utils/queryFormat';
import { colors } from '../utils/theme';

/** Versión imprimible (PDF) del resultado de una consulta del módulo analítico, con los parámetros usados. */
export default function AdminQueryReportPage() {
  const data = useAdminData();
  const [search] = useSearchParams();
  const { query, params } = useMemo(() => readQueryUrl(search, data), [search, data]);
  const result = useMemo(() => query.run(data, params), [query, data, params]);
  const now = new Date();
  const shown = (x) => {
    const v = params[x.id];
    if (x.type === 'select') return x.options(data).find((o) => o.id === v)?.name ?? v;
    if (x.type === 'date') return formatCell(v, 'date');
    return v === '' ? '(vacío)' : v;
  };

  return (
    <DocumentLayout backTo={queryUrl('/admin/consultas', query, params)} fileName={`Consulta-${query.id}-${now.toISOString().slice(0, 10)}`} label={`Reporte de la consulta ${query.id}`} wide>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, pb: 3, borderBottom: '1px solid #E5E7EB' }}>
        <Logo size={24} />
        <Box sx={{ textAlign: 'right', maxWidth: 560 }}>
          <Typography sx={{ fontSize: 12, fontWeight: 700, color: colors.primary }}>{QUERY_GROUPS[query.group]} · {query.id}</Typography>
          <Typography component="h1" sx={{ fontSize: { xs: 20, md: 24 }, fontWeight: 600, color: colors.text }}>{query.title}</Typography>
          <Typography sx={{ mt: 0.5, fontSize: 13, color: colors.muted }}>Generado el {now.toLocaleString('es-CL', { dateStyle: 'short', timeStyle: 'short' })}</Typography>
        </Box>
      </Box>
      <Typography sx={{ mt: 3, fontSize: 13.5, color: '#4B5563', fontStyle: 'italic' }}>{query.statement}</Typography>
      {query.params.length > 0 && (
        <Box sx={{ mt: 2, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {query.params.map((x) => (
            <Box key={x.id} sx={{ px: 1.25, py: 0.5, border: '1px solid #E5E7EB', borderRadius: '6px', fontSize: 12.5, color: colors.text }}><b>{x.label}:</b> {shown(x)}</Box>
          ))}
        </Box>
      )}
      {result.summary && <Typography sx={{ mt: 2, fontSize: 14, color: colors.text }}>{result.summary}</Typography>}
      <Box sx={{ mt: 2.5, overflowX: 'auto' }}>
        <QueryResultTable columns={result.columns} rows={result.rows} dense ariaLabel={query.title} minWidth={0} />
      </Box>
      <Typography sx={{ mt: 4, pt: 2, borderTop: '1px solid #EEE', fontSize: 12, color: colors.muted }}>
        {result.rows.filter((r) => !r._total).length} filas · Montos en pesos chilenos con IVA incluido · TodoMart, panel de administración.
      </Typography>
    </DocumentLayout>
  );
}
