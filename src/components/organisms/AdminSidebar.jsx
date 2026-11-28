import { Box, Button, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import PeopleOutlinedIcon from '@mui/icons-material/PeopleOutlined';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import QueryStatsOutlinedIcon from '@mui/icons-material/QueryStatsOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import ReceiptLongOutlinedIcon from '@mui/icons-material/ReceiptLongOutlined';
import RequestQuoteOutlinedIcon from '@mui/icons-material/RequestQuoteOutlined';
import LogoutIcon from '@mui/icons-material/Logout';
import SidebarNav from '../molecules/SidebarNav';
import Wordmark from '../atoms/Wordmark';
import AdminBadge from '../atoms/AdminBadge';
import { colors } from '../../utils/theme';

const ITEMS = [
  { label: 'Dashboard', to: '/admin', icon: <DashboardOutlinedIcon />, exact: true },
  { label: 'Usuarios', to: '/admin/usuarios', icon: <PeopleOutlinedIcon /> },
  { label: 'Empresas', to: '/admin/empresas', icon: <StorefrontOutlinedIcon /> },
  { label: 'Productos y Servicios', to: '/admin/productos', icon: <Inventory2OutlinedIcon /> },
  { label: 'Pedidos y Ventas', to: '/admin/pedidos', icon: <ReceiptLongOutlinedIcon /> },
  { label: 'Cotizaciones', to: '/admin/cotizaciones', icon: <RequestQuoteOutlinedIcon /> },
  { label: 'Categorías', to: '/admin/categorias', icon: <AccountTreeOutlinedIcon /> },
  { label: 'Moderación', to: '/admin/moderacion', icon: <ShieldOutlinedIcon /> },
  { label: 'Consultas', to: '/admin/consultas', icon: <QueryStatsOutlinedIcon /> },
];

export default function AdminSidebar() {
  const navigate = useNavigate();
  const logout = () => {
    // TODO: limpiar la sesión (src/contexts) antes de redirigir
    navigate('/login');
  };

  return (
    <Box
      component="aside"
      sx={{
        width: { xs: '100%', md: 260 }, flexShrink: 0, bgcolor: '#fff', p: 3,
        borderRight: { md: '1px solid #E5E7EB' }, borderBottom: { xs: '1px solid #E5E7EB', md: 'none' },
        display: 'flex', flexDirection: { xs: 'row', md: 'column' }, alignItems: { xs: 'center', md: 'stretch' },
        overflowX: { xs: 'auto', md: 'visible' },
      }}
    >
      <Box sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 1.25, mb: 4.5, mt: 0.5 }}>
        <Wordmark size={24} />
        <AdminBadge />
      </Box>
      <Typography sx={{ display: { xs: 'none', md: 'block' }, mb: 1.5, fontSize: 11, fontWeight: 600, letterSpacing: '0.03em', color: '#9CA3AF' }}>
        MENÚ PRINCIPAL
      </Typography>

      <nav aria-label="Administración"><SidebarNav items={ITEMS} variant="outlined" /></nav>

      <Box sx={{ flex: 1 }} />
      <Button
        onClick={logout}
        startIcon={<LogoutIcon />}
        sx={{
          justifyContent: 'flex-start', px: 2, minHeight: 46, textTransform: 'none', fontFamily: 'inherit',
          fontSize: 15, fontWeight: 500, color: colors.muted, whiteSpace: 'nowrap', ml: { xs: 1, md: 0 },
          '& .MuiButton-startIcon': { mr: 2 },
        }}
      >
        Cerrar Sesión
      </Button>
    </Box>
  );
}
