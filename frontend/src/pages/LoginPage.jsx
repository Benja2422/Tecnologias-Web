import { useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/templates/AuthLayout';
import LoginForm from '../components/organisms/LoginForm';
import { login } from '../services/authService';
import { homeFor } from '../services/session';

export default function LoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  // POST /api/auth/login. Si falla, el Error lleva el mensaje de la API y LoginForm lo muestra.
  const handleSubmit = async ({ rut, password }) => {
    const user = await login(rut, password);
    const next = params.get('next');
    navigate(next && next.startsWith('/') ? next : homeFor(user.rol), { replace: true });
  };

  return (
    <AuthLayout
      title="Iniciar sesión"
      subtitle="Ingresa tus datos para acceder a tu cuenta"
      topSpacing={12}
    >
      <LoginForm onSubmit={handleSubmit} />
    </AuthLayout>
  );
}
