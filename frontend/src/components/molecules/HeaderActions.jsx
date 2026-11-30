import { Badge, Box, Button } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import ShoppingCartOutlinedIcon from '@mui/icons-material/ShoppingCartOutlined';
import FavoriteButton from '../atoms/FavoriteButton';
import UserMenu from './UserMenu';
import { colors } from '../../utils/theme';
import TooltipIconButton from '../atoms/TooltipIconButton';
import { useSession } from '../../hooks/useSession';
import { headerUser } from '../../services/session';

// El usuario del encabezado sale de la sesión real (el prop `user` de las páginas queda solo como respaldo de diseño)
export default function HeaderActions({ cartCount = 0, onFavorites, onCart, onLogout }) {
  const session = useSession();
  const user = headerUser(session);
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1.5 } }}>
      <FavoriteButton variant="plain" label="Ver favoritos" onClick={onFavorites} />
      <TooltipIconButton onClick={onCart} aria-label={`Carrito, ${cartCount} productos`} sx={{ color: colors.muted }}>
        <Badge
          badgeContent={cartCount}
          color="primary"
          sx={{ '& .MuiBadge-badge': { fontSize: 10, minWidth: 16, height: 16, fontWeight: 700 } }}
        >
          <ShoppingCartOutlinedIcon sx={{ fontSize: 28 }} />
        </Badge>
      </TooltipIconButton>
      {user ? (
        <UserMenu user={user} onLogout={onLogout} />
      ) : (
        <Button component={RouterLink} to="/login" variant="contained" disableElevation sx={{ ml: 1, height: 40, px: 2, borderRadius: '8px', fontFamily: 'inherit', fontWeight: 600, whiteSpace: 'nowrap' }}>
          Iniciar sesión
        </Button>
      )}
    </Box>
  );
}
