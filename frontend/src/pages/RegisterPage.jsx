import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '@mui/material';
import { register as registerAccount } from '../services/authService';
import { homeFor } from '../services/session';
import AuthLayout from '../components/templates/AuthLayout';
import RegistrationForm from '../components/organisms/RegistrationForm';
import CompanyRegistrationForm from '../components/organisms/CompanyRegistrationForm';

const STEP = { USER: 'user', COMPANY: 'company' };

export default function RegisterPage() {
  const [step, setStep] = useState(STEP.USER);
  const [userData, setUserData] = useState(null);
  const [companyDraft, setCompanyDraft] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  // POST /api/auth/registro: crea la cuenta (y la empresa, si vende) e inicia sesión
  const register = async (payload) => {
    setError('');
    try {
      const user = await registerAccount(payload);
      navigate(homeFor(user.rol), { replace: true });
    } catch (err) {
      setError(err.message);
      window.scrollTo({ top: 0 });
    }
  };

  // Paso 1: si quiere vender pasa a datos de empresa; si no, termina el registro
  const handleUserSubmit = async (data) => {
    setUserData(data);
    setError('');
    if (data.wantsToSell) {
      setStep(STEP.COMPANY);
      window.scrollTo({ top: 0 });
    } else {
      await register({ user: data });
    }
  };

  // Volver al paso 1 sin perder lo escrito en la empresa
  const handleBack = (draft) => {
    setCompanyDraft(draft);
    setStep(STEP.USER);
    window.scrollTo({ top: 0 });
  };

  if (step === STEP.COMPANY) {
    return (
      <AuthLayout
        title="Registro de Empresa"
        subtitle="Completa los datos de tu empresa para crear tu cuenta"
        topSpacing={6}
      >
        {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}
        <CompanyRegistrationForm
          initialValues={companyDraft}
          onBack={handleBack}
          onSubmit={(company) => register({ user: userData, company })}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Registro de Usuario" subtitle="Completa tus datos para crear tu cuenta">
      {error && <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>}
      <RegistrationForm
        // confirmPassword no viaja en el payload; se repone al volver desde el paso 2
        initialValues={userData && { ...userData, confirmPassword: userData.password }}
        onSubmit={handleUserSubmit}
      />
    </AuthLayout>
  );
}
