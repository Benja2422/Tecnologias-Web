import { Navigate, useLocation } from 'react-router-dom';
import { useSession } from '../hooks/useSession';
import { homeFor } from '../services/session';

/**
 * Protege una ruta: sin sesión lleva al login (y vuelve después); con un rol no permitido, a su página de inicio.
 * roles: roles de la API que pueden entrar (Cliente, Emprendedor, Admin).
 */
export default function RequireRole({ roles, children }) {
  const session = useSession();
  const location = useLocation();
  if (!session) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  if (roles && !roles.includes(session.user.rol)) return <Navigate to={homeFor(session.user.rol)} replace />;
  return children;
}
