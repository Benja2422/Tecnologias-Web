import { useMemo, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { Box, Button, ButtonBase, InputAdornment, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined';
import AdminLayout from '../components/templates/AdminLayout';
import PaginationBar from '../components/molecules/PaginationBar';
import FormField from '../components/molecules/FormField';
import TextInput from '../components/atoms/TextInput';
import SelectInput from '../components/atoms/SelectInput';
import QueryResultTable from '../components/organisms/QueryResultTable';
import { useAdminData } from '../hooks/useAdminData';
import { QUERIES, QUERY_GROUPS, defaultParams, queryUrl, readQueryUrl } from '../utils/analyticQueries';
import { csvCell } from '../utils/queryFormat';
import { downloadCsv } from '../utils/csv';
import { norm, paginate } from '../utils/seller';
import { mockAdmin } from '../utils/mockUsers';
import { currentUser } from '../utils/mockCatalog';
import { colors } from '../utils/theme';

const PAGE_SIZE = 15;
const CRUMBS = [{ label: 'Panel de Administración', href: '/admin' }, { label: 'Consultas' }];
const fieldSx = {
  '& .MuiOutlinedInput-root': { height: 42 }, '& .MuiOutlinedInput-input': { py: 0, fontSize: 14 },
  '& .MuiOutlinedInput-input.MuiSelect-select': { display: 'block', height: 42, lineHeight: '42px', minHeight: 0, py: 0, pl: 1.75, pr: '36px !important', boxSizing: 'border-box', fontSize: 14 },
};
const btn = { height: 40, px: 2, borderRadius: '6px', fontFamily: 'inherit', fontSize: 14, fontWeight: 600, textTransform: 'none', whiteSpace: 'nowrap' };

/**
 * Módulo analítico de consultas: ejecuta los requerimientos analíticos del enunciado con parámetros dinámicos
 * (rangos de fechas, coincidencia de texto, agrupación por transportista, validaciones nulas) y exporta el
 * resultado a CSV o PDF.
 */
export default function AdminQueriesPage() {
  const data = useAdminData();
  const [search, setSearch] = useSearchParams();
  const { query, params } = useMemo(() => readQueryUrl(search, data), [search, data]);
  const [draft, setDraft] = useState(params);
  const [draftFor, setDraftFor] = useState(query.id);
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);

  // Al cambiar de consulta, el formulario parte con sus parámetros (patrón "ajustar estado al cambiar una prop")
  if (draftFor !== query.id) { setDraftFor(query.id); setDraft(params); setPage(1); }

  const result = useMemo(() => {
    try { return query.run(data, params); } catch (err) { console.error('[Admin/Consultas]', err); return { columns: [], rows: [], summary: 'No se pudo ejecutar la consulta con esos parámetros.' }; }
  }, [query, data, params]);
  const view = paginate(result.rows, page, PAGE_SIZE);

  const select = (q) => setSearch(new URLSearchParams({ q: q.id }));
  const run = (e) => {
    e?.preventDefault();
    console.log(`[Admin/Consultas] Ejecutar ${query.id}:`, draft);
    setSearch(new URLSearchParams(queryUrl('', query, draft).slice(1)));
    setPage(1);
  };
  const reset = () => { const p = defaultParams(query, data); setDraft(p); setSearch(new URLSearchParams(queryUrl('', query, p).slice(1))); setPage(1); };
  const exportCsv = () => downloadCsv(`consulta-${query.id}.csv`, result.rows, result.columns.map((c) => ({ header: c.label, value: (r) => csvCell(r[c.id], c.type) })));

  const term = norm(filter.trim());
  const visible = QUERIES.filter((q) => !term || norm(`${q.id} ${q.title} ${q.statement}`).includes(term));

  return (
    <AdminLayout headerProps={{ user: currentUser }} crumbs={CRUMBS} admin={mockAdmin}>
      <Box sx={{ mb: 3 }}>
        <Typography component="h1" sx={{ fontSize: { xs: 26, md: 32 }, fontWeight: 700, color: colors.ink }}>Módulo de consultas</Typography>
        <Typography sx={{ mt: 0.5, fontSize: 14, color: colors.muted }}>Ejecuta los requerimientos analíticos del proyecto con parámetros dinámicos y exporta el resultado.</Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 2.5, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: '320px minmax(0, 1fr)' } }}>
        <Box component="nav" aria-label="Consultas disponibles" sx={{ bgcolor: '#fff', border: '1px solid #E5E7EB', borderRadius: 3, overflow: 'hidden', position: { lg: 'sticky' }, top: { lg: 16 } }}>
          <Box sx={{ p: 2, borderBottom: '1px solid #E5E7EB' }}>
            <TextInput value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={`Buscar entre ${QUERIES.length} consultas...`} inputProps={{ 'aria-label': 'Buscar consulta' }}
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 20, color: '#9CA3AF' }} /></InputAdornment> }} sx={fieldSx} />
          </Box>
          <Box sx={{ maxHeight: { xs: 300, lg: 'calc(100vh - 220px)' }, overflowY: 'auto', py: 1 }}>
            {QUERY_GROUPS.map((g, gi) => {
              const items = visible.filter((q) => q.group === gi);
              if (!items.length) return null;
              return (
                <Box key={g} sx={{ mb: 1 }}>
                  <Typography sx={{ px: 2, pt: 1, pb: 0.5, fontSize: 11, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: '#9CA3AF' }}>{g}</Typography>
                  {items.map((q) => {
                    const active = q.id === query.id;
                    return (
                      <ButtonBase key={q.id} onClick={() => select(q)} aria-current={active ? 'page' : undefined}
                        sx={{ width: '100%', display: 'flex', alignItems: 'flex-start', justifyContent: 'flex-start', gap: 1.25, textAlign: 'left', px: 2, py: 1, borderLeft: `3px solid ${active ? colors.primary : 'transparent'}`, bgcolor: active ? '#FEF2F2' : 'transparent', '&:hover': { bgcolor: active ? '#FEF2F2' : '#F9FAFB' } }}>
                        <Box component="span" sx={{ flexShrink: 0, mt: 0.1, px: 0.75, borderRadius: '4px', bgcolor: active ? colors.primary : '#F3F4F6', color: active ? '#fff' : '#4B5563', fontSize: 11, fontWeight: 700, lineHeight: '18px' }}>{q.id}</Box>
                        <Typography component="span" sx={{ fontSize: 13.5, lineHeight: 1.35, color: colors.ink, fontWeight: active ? 600 : 400 }}>{q.title}</Typography>
                      </ButtonBase>
                    );
                  })}
                </Box>
              );
            })}
            {!visible.length && <Typography sx={{ px: 2, py: 3, fontSize: 13, color: colors.muted }}>Ninguna consulta coincide.</Typography>}
          </Box>
        </Box>

        <Box sx={{ minWidth: 0, display: 'grid', gap: 2.5 }}>
          <Box component="form" onSubmit={run} aria-labelledby="query-title" sx={{ bgcolor: '#fff', border: '1px solid #E5E7EB', borderRadius: 3, p: { xs: 2, md: 3 } }}>
            <Typography sx={{ fontSize: 12, fontWeight: 700, color: colors.primary }}>{QUERY_GROUPS[query.group]} · {query.id}</Typography>
            <Typography id="query-title" component="h2" sx={{ mt: 0.5, fontSize: 20, fontWeight: 600, color: colors.ink }}>{query.title}</Typography>
            <Typography sx={{ mt: 1, pl: 1.5, borderLeft: '3px solid #E5E7EB', fontSize: 13.5, color: '#4B5563', fontStyle: 'italic' }}>{query.statement}</Typography>

            {query.params.length > 0 ? (
              <Box sx={{ mt: 2.5, display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(4, minmax(0, 1fr))' } }}>
                {query.params.map((x) => (
                  <FormField key={x.id} label={x.label} htmlFor={`qp-${x.id}`}>
                    {x.type === 'select' ? (
                      <SelectInput id={`qp-${x.id}`} options={x.options(data)} value={draft[x.id] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [x.id]: e.target.value }))} ariaLabel={x.label} sx={fieldSx} />
                    ) : (
                      <TextInput id={`qp-${x.id}`} type={x.type === 'date' ? 'date' : 'text'} value={draft[x.id] ?? ''} placeholder={x.placeholder}
                        inputProps={x.type === 'number' ? { inputMode: 'decimal' } : undefined}
                        onChange={(e) => setDraft((d) => ({ ...d, [x.id]: x.type === 'number' ? e.target.value.replace(/[^\d.]/g, '') : e.target.value }))} sx={fieldSx} />
                    )}
                  </FormField>
                ))}
              </Box>
            ) : (
              <Typography sx={{ mt: 2, fontSize: 13.5, color: colors.muted }}>Esta consulta no necesita parámetros.</Typography>
            )}

            <Box sx={{ mt: 2.5, display: 'flex', flexWrap: 'wrap', gap: 1.25 }}>
              <Button type="submit" startIcon={<PlayArrowIcon />} variant="contained" disableElevation sx={{ ...btn, bgcolor: colors.primary, '&:hover': { bgcolor: colors.primaryDark } }}>Ejecutar consulta</Button>
              {query.params.length > 0 && <Button onClick={reset} variant="outlined" sx={{ ...btn, color: colors.ink, borderColor: '#D1D5DB' }}>Restablecer</Button>}
            </Box>
          </Box>

          <Box component="section" aria-labelledby="result-title" sx={{ bgcolor: '#fff', border: '1px solid #E5E7EB', borderRadius: 3, overflow: 'hidden' }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, px: { xs: 2, md: 3 }, py: 2 }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography id="result-title" component="h2" sx={{ fontSize: 16, fontWeight: 600, color: colors.ink }}>Resultado · {result.rows.filter((r) => !r._total).length.toLocaleString('es-CL')} {result.rows.filter((r) => !r._total).length === 1 ? 'fila' : 'filas'}</Typography>
                {result.summary && <Typography role="status" sx={{ mt: 0.25, fontSize: 13, color: colors.muted }}>{result.summary}</Typography>}
              </Box>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button onClick={exportCsv} disabled={!result.rows.length} startIcon={<FileDownloadOutlinedIcon />} variant="outlined" sx={{ ...btn, height: 34, fontSize: 13, color: colors.ink, borderColor: '#D1D5DB' }}>CSV</Button>
                <Button component={RouterLink} to={queryUrl('/admin/consultas/reporte', query, params)} startIcon={<PictureAsPdfOutlinedIcon />} variant="outlined" sx={{ ...btn, height: 34, fontSize: 13, color: colors.ink, borderColor: '#D1D5DB' }}>PDF</Button>
              </Box>
            </Box>
            <QueryResultTable columns={result.columns} rows={view.rows} ariaLabel={`Resultado de ${query.title}`} />
            {result.rows.length > PAGE_SIZE && <PaginationBar page={view.page} pageSize={PAGE_SIZE} total={view.total} onChange={setPage} summary={`Mostrando ${view.from}-${view.to} de ${view.total} filas`} sx={{ px: { xs: 2, md: 3 }, borderTop: '1px solid #E5E7EB' }} />}
          </Box>
        </Box>
      </Box>
    </AdminLayout>
  );
}
