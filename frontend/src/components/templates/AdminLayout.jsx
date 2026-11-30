import { Alert, Box, LinearProgress, Snackbar } from '@mui/material';
import Header from '../organisms/Header';
import AdminSidebar from '../organisms/AdminSidebar';
import AdminTopBar from '../organisms/AdminTopBar';
import { colors } from '../../utils/theme';
import { useAdmin } from '../../contexts/AdminContext';

/** Layout del panel de administración: header global + menú lateral + barra superior + contenido. */
export default function AdminLayout({ headerProps, crumbs, admin, children }) {
  const { loading, error, clearError } = useAdmin(); // datos de /api/admin/… y errores de sus acciones
  return (
    <Box sx={{ minHeight: '100vh', width: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#fff', textAlign: 'left' }}>
      <Header {...headerProps} />
      <Box sx={{ flex: 1, display: 'flex', flexDirection: { xs: 'column', md: 'row' } }}>
        <AdminSidebar />
        <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <AdminTopBar crumbs={crumbs} admin={admin} />
          {loading && <LinearProgress aria-label="Cargando datos de la plataforma" />}
          <Box component="main" sx={{ flex: 1, bgcolor: colors.surface, px: { xs: 2, md: 4 }, pt: 5, pb: 5 }}>
            {children}
          </Box>
        </Box>
      </Box>
      <Snackbar open={Boolean(error)} autoHideDuration={8000} onClose={clearError} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="error" variant="filled" onClose={clearError}>{error}</Alert>
      </Snackbar>
    </Box>
  );
}
