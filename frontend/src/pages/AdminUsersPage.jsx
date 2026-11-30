import { useCallback, useEffect, useState } from 'react';
import { Alert, Box, InputAdornment, MenuItem, Snackbar, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import AdminLayout from '../components/templates/AdminLayout';
import UserStats from '../components/organisms/UserStats';
import UsersTable from '../components/organisms/UsersTable';
import UserFormDialog from '../components/organisms/UserFormDialog';
import ConfirmDialog from '../components/molecules/ConfirmDialog';
import PrimaryButton from '../components/atoms/PrimaryButton';
import TextInput from '../components/atoms/TextInput';
import { colors } from '../utils/theme';
import { downloadCsv } from '../utils/csv';
import { mockAdmin } from '../utils/mockUsers';
import { USER_TYPES, createUser, deleteUser as removeUser, listUsers, updateUser, userStats } from '../services/userService';

const PAGE_SIZE = 10;
const CRUMBS = [{ label: 'Panel de Administración', href: '/admin' }, { label: 'Usuarios' }];

const CSV_COLUMNS = [
  { header: 'Nombre', value: (u) => `${u.firstName} ${u.lastName}` },
  { header: 'RUT', value: (u) => u.rut },
  { header: 'Correo electrónico', value: (u) => u.email },
  { header: 'Tipo de cuenta', value: (u) => u.accountType },
  { header: 'Estado', value: (u) => u.status },
];

const filterSx = { '& .MuiOutlinedInput-root': { height: 40, borderRadius: '6px', bgcolor: '#fff' }, '& .MuiOutlinedInput-input, & .MuiSelect-select': { py: 0, fontSize: 14 } };

/** CRUD de usuarios del administrador contra /api/usuarios (paginado y filtrado en el servidor). */
export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState({ total: 0, activeClients: 0, entrepreneurs: 0, suspended: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [loadError, setLoadError] = useState('');
  const [dialog, setDialog] = useState(null); // null | { user: User | null }  (null = crear)
  const [deleting, setDeleting] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [toast, setToast] = useState('');

  const load = useCallback(async () => {
    try {
      const [list, numbers] = await Promise.all([
        listUsers({ page, pageSize: PAGE_SIZE, search: search.trim(), type, status }),
        userStats(),
      ]);
      setUsers(list.users);
      setTotal(list.total);
      setStats(numbers);
      setLoadError('');
    } catch (err) {
      setLoadError(err.message);
    }
  }, [page, search, type, status]);

  // Espera un momento mientras se escribe en el buscador
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  // Envío del modal (crear o actualizar). Si lanza un Error, el modal muestra el mensaje de la API.
  const submitUser = async (values) => {
    const target = dialog.user;
    if (target) {
      await updateUser(target.id, values);
      setToast('Usuario actualizado');
    } else {
      await createUser(values);
      setPage(1);
      setToast('Usuario creado');
    }
    setDialog(null);
    await load();
  };

  const deleteUser = async () => {
    try {
      await removeUser(deleting.id);
      setToast('Usuario eliminado');
      setDeleting(null);
      await load();
    } catch (err) {
      setDeleteError(err.message);
      setDeleting(null);
    }
  };

  const exportCsv = () => downloadCsv('usuarios-todomart.csv', users, CSV_COLUMNS);
  const changeFilter = (setter) => (e) => { setter(e.target.value); setPage(1); };

  return (
    <AdminLayout crumbs={CRUMBS} admin={mockAdmin}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, mb: 4 }}>
        <Typography component="h1" sx={{ fontSize: { xs: 26, md: 32 }, fontWeight: 700, color: colors.ink }}>
          Gestión de Usuarios
        </Typography>
        <PrimaryButton
          fullWidth={false}
          onClick={() => setDialog({ user: null })}
          sx={{ height: 40, px: 2.5, py: 0, fontSize: 14, borderRadius: '6px' }}
        >
          Crear usuario
        </PrimaryButton>
      </Box>

      <UserStats stats={stats} />

      {loadError && <Alert severity="error" sx={{ mt: 3 }}>{loadError}</Alert>}
      {deleteError && <Alert severity="error" onClose={() => setDeleteError('')} sx={{ mt: 3 }}>{deleteError}</Alert>}

      <Box sx={{ mt: 3, display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
        <Box sx={{ flex: '1 1 280px' }}>
          <TextInput
            value={search}
            onChange={changeFilter(setSearch)}
            placeholder="Buscar por nombre, RUT o correo"
            inputProps={{ 'aria-label': 'Buscar usuario' }}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 20, color: '#9CA3AF' }} /></InputAdornment> }}
            sx={filterSx}
          />
        </Box>
        <Box sx={{ width: { xs: '100%', sm: 200 } }}>
          <TextInput select value={type} onChange={changeFilter(setType)} inputProps={{ 'aria-label': 'Tipo de cuenta' }} SelectProps={{ displayEmpty: true }} sx={filterSx}>
            <MenuItem value="">Todos los tipos</MenuItem>
            {USER_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
          </TextInput>
        </Box>
        <Box sx={{ width: { xs: '100%', sm: 180 } }}>
          <TextInput select value={status} onChange={changeFilter(setStatus)} inputProps={{ 'aria-label': 'Estado' }} SelectProps={{ displayEmpty: true }} sx={filterSx}>
            <MenuItem value="">Todos los estados</MenuItem>
            <MenuItem value="Activo">Activo</MenuItem>
            <MenuItem value="Suspendido">Suspendido</MenuItem>
          </TextInput>
        </Box>
      </Box>

      <UsersTable
        users={users}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        onEdit={(user) => setDialog({ user })}
        onDelete={setDeleting}
        onExport={exportCsv}
      />

      {dialog && <UserFormDialog key={dialog.user?.id ?? 'new'} user={dialog.user} onSave={submitUser} onClose={() => setDialog(null)} />}

      {deleting && (
        <ConfirmDialog
          title="Eliminar usuario"
          message={`¿Seguro que quieres eliminar a ${deleting.firstName} ${deleting.lastName}? Solo se pueden eliminar cuentas sin pedidos ni publicaciones; si tiene, suspéndela. Esta acción no se puede deshacer.`}
          confirmLabel="Eliminar"
          onConfirm={deleteUser}
          onClose={() => setDeleting(null)}
        />
      )}

      <Snackbar open={Boolean(toast)} autoHideDuration={3000} onClose={() => setToast('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" variant="filled" onClose={() => setToast('')} sx={{ width: '100%' }}>{toast}</Alert>
      </Snackbar>
    </AdminLayout>
  );
}
