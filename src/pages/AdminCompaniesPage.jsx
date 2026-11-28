import { useMemo, useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, IconButton, InputAdornment, Snackbar, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import PlayCircleOutlinedIcon from '@mui/icons-material/PlayCircleOutlined';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import AdminLayout from '../components/templates/AdminLayout';
import StatCard from '../components/molecules/StatCard';
import PaginationBar from '../components/molecules/PaginationBar';
import ConfirmDialog from '../components/molecules/ConfirmDialog';
import SellerChip from '../components/atoms/SellerChip';
import TextInput from '../components/atoms/TextInput';
import SelectInput from '../components/atoms/SelectInput';
import PrimaryButton from '../components/atoms/PrimaryButton';
import CompanyDialog from '../components/organisms/CompanyDialog';
import HideContentDialog from '../components/organisms/HideContentDialog';
import { useAdminCompanies } from '../hooks/useAdminCompanies';
import { REGION_NAMES, norm, paginate } from '../utils/seller';
import { downloadCsv } from '../utils/csv';
import { formatPrice } from '../utils/format';
import { mockAdmin } from '../utils/mockUsers';
import { currentUser } from '../utils/mockCatalog';
import { colors } from '../utils/theme';

const PAGE_SIZE = 10;
const CRUMBS = [{ label: 'Panel de Administración', href: '/admin' }, { label: 'Empresas y Emprendedores' }];
const COLUMNS = [
  { label: 'Empresa', width: 230 }, { label: 'Emprendedor', width: 190 }, { label: 'Contacto', width: 200 }, { label: 'Tiendas físicas', width: 170 },
  { label: 'Actividad', width: 150 }, { label: 'Estado', width: 120 }, { label: 'Acciones', width: 110, align: 'right' },
];
const SUSPEND_REASONS = ['Datos de la empresa inválidos o falsos', 'Reclamos reiterados de clientes', 'Incumplimiento de despachos', 'Venta de productos prohibidos', 'Solicitud del emprendedor', 'Otro motivo'].map((r) => ({ id: r, name: r }));
const searchSx = { '& .MuiOutlinedInput-root': { height: 40 }, '& .MuiOutlinedInput-input': { py: 0, fontSize: 14 } };
const filterSx = {
  '& .MuiOutlinedInput-root': { height: 40 },
  '& .MuiOutlinedInput-input.MuiSelect-select': { display: 'block', height: 40, lineHeight: '40px', minHeight: 0, py: 0, pl: 1.75, pr: '36px !important', boxSizing: 'border-box', fontSize: 14 },
};
const action = { width: 32, height: 32, borderRadius: '8px', color: '#6B7280', '&:hover': { bgcolor: '#F3F4F6', color: colors.ink }, '& svg': { fontSize: 18 } };
const small = { fontSize: 12, color: '#9CA3AF', lineHeight: 1.4 };
const statusOf = (r) => (r.suspended ? 'Suspendida' : r.orders || r.publications ? 'Activa' : 'Sin actividad');
const TONE = { Activa: 'green', Suspendida: 'red', 'Sin actividad': 'grey' };

/** Empresas y emprendedores de la plataforma: registrar, editar (con sus tiendas físicas), suspender y eliminar. */
export default function AdminCompaniesPage() {
  const { rows, save, suspend, reactivate, remove } = useAdminCompanies();
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('');
  const [status, setStatus] = useState('');
  const [web, setWeb] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // { row }
  const [suspending, setSuspending] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [toast, setToast] = useState('');

  const stats = {
    active: rows.filter((r) => statusOf(r) === 'Activa').length,
    suspended: rows.filter((r) => r.suspended).length,
    stores: rows.reduce((s, r) => s + r.stores.length, 0),
    online: rows.filter((r) => !r.stores.length).length,
    noWeb: rows.filter((r) => !r.website).length,
  };
  const regions = useMemo(() => REGION_NAMES.filter((rg) => rows.some((r) => r.stores.some((s) => s.region === rg))), [rows]);

  const term = norm(query.trim());
  const filtered = rows.filter((r) => (!status || statusOf(r) === status)
    && (!region || (region === '__online__' ? !r.stores.length : r.stores.some((s) => s.region === region)))
    && (!web || (web === 'con' ? r.website : !r.website))
    && (!term || norm(`${r.name} ${r.rut} ${r.giro} ${r.owner.name} ${r.owner.run} ${r.email}`).includes(term)));
  const view = paginate(filtered, page, PAGE_SIZE);
  const reset = (fn) => (e) => { fn(e.target.value); setPage(1); };

  const onSave = (values) => {
    // TODO: guardar vía src/services
    console.log(`[Admin/Empresas] ${editing.row ? 'Actualizar' : 'Registrar'} empresa:`, values);
    save(editing.row, values);
    setToast(editing.row ? 'Empresa actualizada' : `Empresa "${values.name}" registrada`);
    setEditing(null);
  };
  const onSuspend = (reason, note) => {
    console.log('[Admin/Empresas] Suspender:', { id: suspending.id, reason, note });
    suspend(suspending, reason, note);
    setToast(`"${suspending.name}" quedó suspendida: sus publicaciones no se muestran en la tienda.`);
    setSuspending(null);
  };
  const onReactivate = (r) => { console.log('[Admin/Empresas] Reactivar:', { id: r.id }); reactivate(r); setToast(`"${r.name}" fue reactivada.`); };
  const onRemove = () => { console.log('[Admin/Empresas] Eliminar:', { id: removing.id }); remove(removing); setToast(`"${removing.name}" fue eliminada.`); setRemoving(null); };

  const exportCsv = () => downloadCsv('empresas-todomart.csv', filtered, [
    { header: 'Empresa', value: (r) => r.name }, { header: 'RUT', value: (r) => r.rut }, { header: 'Giro', value: (r) => r.giro },
    { header: 'Correo', value: (r) => r.email }, { header: 'Sitio web', value: (r) => r.website ?? '' }, { header: 'Emprendedor', value: (r) => r.owner.name },
    { header: 'RUN', value: (r) => r.owner.run }, { header: 'Edad', value: (r) => r.age ?? '' }, { header: 'Tiendas físicas', value: (r) => r.stores.map((s) => `${s.street} ${s.number}, ${s.commune}`).join('; ') },
    { header: 'Publicaciones', value: (r) => r.publications }, { header: 'Ventas 90 días', value: (r) => r.sales90 }, { header: 'Estado', value: (r) => statusOf(r) },
  ]);

  return (
    <AdminLayout headerProps={{ user: currentUser }} crumbs={CRUMBS} admin={mockAdmin}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, mb: 4 }}>
        <Box>
          <Typography component="h1" sx={{ fontSize: { xs: 26, md: 32 }, fontWeight: 700, color: colors.ink }}>Empresas y Emprendedores</Typography>
          <Typography sx={{ mt: 0.5, fontSize: 14, color: colors.muted }}>Tiendas registradas en la plataforma, sus responsables y sus tiendas físicas.</Typography>
        </Box>
        <PrimaryButton fullWidth={false} onClick={() => setEditing({ row: null })} sx={{ height: 40, px: 2.5, py: 0, fontSize: 14, borderRadius: '6px' }}>Registrar empresa</PrimaryButton>
      </Box>

      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr) minmax(0, 1fr)', md: 'repeat(3, minmax(0, 1fr))', lg: 'repeat(5, minmax(0, 1fr))' } }}>
        <StatCard label="Empresas activas" value={stats.active} />
        <StatCard label="Suspendidas" value={stats.suspended} color={colors.primary} />
        <StatCard label="Tiendas físicas" value={stats.stores} color="#4B5563" />
        <StatCard label="Solo en línea" value={stats.online} color="#4B5563" />
        <StatCard label="Sin sitio web" value={stats.noWeb} color="#4B5563" />
      </Box>

      <Box component="section" aria-labelledby="companies-title" sx={{ mt: 3, bgcolor: '#fff', border: '1px solid #E5E7EB', borderRadius: 3, overflow: 'hidden' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, px: 2.5, pt: 2.5, pb: 2 }}>
          <Typography id="companies-title" component="h2" sx={{ fontSize: 17, fontWeight: 600, color: colors.ink }}>Listado de empresas</Typography>
          <Button onClick={exportCsv} startIcon={<FileDownloadOutlinedIcon />} variant="outlined" sx={{ height: 30, px: 1.5, borderRadius: '6px', borderColor: '#D1D5DB', color: colors.ink, textTransform: 'none', fontFamily: 'inherit', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', '& svg': { fontSize: 16 } }}>Exportar CSV</Button>
        </Box>
        <Box sx={{ display: 'grid', gap: 1.25, px: 2.5, pb: 2, borderBottom: '1px solid #E5E7EB', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'minmax(0, 1.3fr) repeat(3, minmax(0, 1fr))' } }}>
          <TextInput value={query} onChange={reset(setQuery)} placeholder="Buscar empresa, RUT o persona..." inputProps={{ 'aria-label': 'Buscar empresa' }}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 20, color: '#9CA3AF' }} /></InputAdornment> }} sx={searchSx} />
          <SelectInput options={[{ id: '', name: 'Todas las regiones' }, { id: '__online__', name: 'Solo en línea (sin tienda física)' }, ...regions.map((r) => ({ id: r, name: r }))]} value={region} onChange={reset(setRegion)} ariaLabel="Filtrar por región de la tienda física" sx={filterSx} />
          <SelectInput options={[{ id: '', name: 'Todos los estados' }, ...['Activa', 'Suspendida', 'Sin actividad'].map((s) => ({ id: s, name: s }))]} value={status} onChange={reset(setStatus)} ariaLabel="Filtrar por estado" sx={filterSx} />
          <SelectInput options={[{ id: '', name: 'Con y sin sitio web' }, { id: 'con', name: 'Con sitio web' }, { id: 'sin', name: 'Sin sitio web' }]} value={web} onChange={reset(setWeb)} ariaLabel="Filtrar por sitio web" sx={filterSx} />
        </Box>

        <TableContainer>
          <Table sx={{ minWidth: 1120 }} aria-label="Listado de empresas">
            <TableHead>
              <TableRow sx={{ bgcolor: '#F9FAFB' }}>
                {COLUMNS.map((c) => <TableCell key={c.label} align={c.align} sx={{ width: c.width, py: 1.5, fontSize: 12, fontWeight: 600, letterSpacing: '0.03em', textTransform: 'uppercase', color: '#4B5563', borderBottom: '1px solid #E5E7EB' }}>{c.label}</TableCell>)}
              </TableRow>
            </TableHead>
            <TableBody>
              {view.rows.length === 0 && <TableRow><TableCell colSpan={COLUMNS.length} sx={{ py: 6, textAlign: 'center', color: colors.muted }}>No hay empresas con esos filtros.</TableCell></TableRow>}
              {view.rows.map((r) => {
                const cell = { py: 1.5, fontSize: 14, color: colors.ink, borderBottom: '1px solid #F0F1F3', verticalAlign: 'top' };
                const st = statusOf(r);
                return (
                  <TableRow key={r.id} hover>
                    <TableCell sx={cell}>
                      <Typography sx={{ fontSize: 14, fontWeight: 600 }}>{r.name}{r.source === 'panel' && <Box component="span" sx={{ ml: 0.75, px: 0.75, py: 0.1, borderRadius: '4px', bgcolor: '#EFF6FF', color: '#1D4ED8', fontSize: 11, fontWeight: 600 }}>Panel</Box>}</Typography>
                      <Typography sx={small}>{r.rut}</Typography>
                      <Typography sx={small}>{r.giro}</Typography>
                    </TableCell>
                    <TableCell sx={cell}>
                      <Typography sx={{ fontSize: 14 }}>{r.owner.name}</Typography>
                      <Typography sx={small}>{r.owner.run}{r.age != null ? ` · ${r.age} años` : ''}</Typography>
                    </TableCell>
                    <TableCell sx={cell}>
                      <Typography sx={{ fontSize: 13.5, overflowWrap: 'anywhere' }}>{r.email}</Typography>
                      <Typography sx={{ ...small, color: r.website ? '#9CA3AF' : '#B45309' }}>{r.website ?? 'Sin sitio web'}</Typography>
                    </TableCell>
                    <TableCell sx={cell}>
                      {r.stores.length ? (
                        <>
                          <Typography sx={{ fontSize: 13.5 }}>{r.stores.length === 1 ? '1 tienda' : `${r.stores.length} tiendas`}</Typography>
                          {r.stores.slice(0, 2).map((s) => <Typography key={s.id} sx={small}>{s.street} {s.number}, {s.commune}</Typography>)}
                        </>
                      ) : <Typography sx={{ fontSize: 13.5, color: colors.muted }}>Sin tienda física</Typography>}
                    </TableCell>
                    <TableCell sx={cell}>
                      <Typography sx={{ fontSize: 13.5 }}>{r.publications} {r.publications === 1 ? 'publicación' : 'publicaciones'}</Typography>
                      <Typography sx={small}>{formatPrice(r.sales90)} en 90 días</Typography>
                      <Typography sx={small}>{r.rating == null ? 'Sin calificaciones' : `${r.rating.toLocaleString('es-CL', { maximumFractionDigits: 1 })} ★ (${r.reviews})`}</Typography>
                    </TableCell>
                    <TableCell sx={cell}>
                      <Box component="span" title={r.suspended ? `${r.suspended.reason}${r.suspended.note ? ` — ${r.suspended.note}` : ''}` : undefined}><SellerChip label={st} tone={TONE[st]} dot /></Box>
                      {r.suspended && <Typography sx={{ ...small, mt: 0.5, color: '#6B7280' }}>{r.suspended.reason}</Typography>}
                    </TableCell>
                    <TableCell sx={cell} align="right">
                      <Box sx={{ display: 'inline-flex', gap: 0.25 }}>
                        <Tooltip title="Editar"><IconButton onClick={() => setEditing({ row: r })} aria-label={`Editar ${r.name}`} sx={action}><EditOutlinedIcon /></IconButton></Tooltip>
                        {r.suspended
                          ? <Tooltip title="Reactivar"><IconButton onClick={() => onReactivate(r)} aria-label={`Reactivar ${r.name}`} sx={{ ...action, color: '#15803D' }}><PlayCircleOutlinedIcon /></IconButton></Tooltip>
                          : <Tooltip title="Suspender"><IconButton onClick={() => setSuspending(r)} aria-label={`Suspender ${r.name}`} sx={action}><BlockOutlinedIcon /></IconButton></Tooltip>}
                        {r.source !== 'panel' && <Tooltip title="Eliminar"><IconButton onClick={() => setRemoving(r)} aria-label={`Eliminar ${r.name}`} sx={{ ...action, '&:hover': { bgcolor: '#FEF2F2', color: colors.primary } }}><DeleteOutlinedIcon /></IconButton></Tooltip>}
                      </Box>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
        <PaginationBar page={view.page} pageSize={PAGE_SIZE} total={view.total} onChange={setPage} summary={`Mostrando ${view.from}-${view.to} de ${view.total} empresas`} sx={{ px: 2.5, borderTop: '1px solid #E5E7EB' }} />
      </Box>

      {editing && <CompanyDialog key={editing.row?.id ?? 'new'} row={editing.row} takenNames={rows.map((r) => r.name)} onSave={onSave} onClose={() => setEditing(null)} />}

      {suspending && (
        <HideContentDialog
          title={`Suspender ${suspending.name}`}
          subtitle="Sus publicaciones dejan de mostrarse en la tienda hasta que la reactives. Sus ventas anteriores se conservan."
          preview={`${suspending.name} · ${suspending.rut} · ${suspending.owner.name}`}
          reasons={SUSPEND_REASONS}
          confirmLabel="Suspender"
          onConfirm={onSuspend}
          onClose={() => setSuspending(null)}
        />
      )}

      {removing && (removing.orders || removing.publications ? (
        <Dialog open onClose={() => setRemoving(null)} maxWidth="xs" fullWidth aria-labelledby="co-blocked">
          <DialogTitle id="co-blocked" sx={{ fontWeight: 600 }}>No se puede eliminar</DialogTitle>
          <DialogContent>
            <DialogContentText sx={{ fontFamily: 'inherit' }}>
              "{removing.name}" tiene {removing.orders} {removing.orders === 1 ? 'venta' : 'ventas'} y {removing.publications} {removing.publications === 1 ? 'publicación' : 'publicaciones'}. Para no romper el historial de transacciones, suspéndela en vez de eliminarla.
            </DialogContentText>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={() => setRemoving(null)} variant="contained" disableElevation autoFocus>Entendido</Button></DialogActions>
        </Dialog>
      ) : (
        <ConfirmDialog title={`Eliminar ${removing.name}`} message={`Se eliminará la empresa, su emprendedor responsable y sus ${removing.stores.length} tiendas físicas. No tiene ventas ni publicaciones.`} confirmLabel="Eliminar" onConfirm={onRemove} onClose={() => setRemoving(null)} />
      ))}

      <Snackbar open={Boolean(toast)} autoHideDuration={3500} onClose={() => setToast('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" variant="filled" onClose={() => setToast('')} sx={{ width: '100%' }}>{toast}</Alert>
      </Snackbar>
    </AdminLayout>
  );
}
