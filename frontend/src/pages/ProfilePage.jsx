import { useState } from 'react';
import { Alert, Snackbar, Typography } from '@mui/material';
import MailOutlineIcon from '@mui/icons-material/MailOutlined';
import PhoneOutlinedIcon from '@mui/icons-material/PhoneOutlined';
import AccountLayout from '../components/templates/AccountLayout';
import PersonalInfoSection from '../components/organisms/PersonalInfoSection';
import ContactListSection from '../components/organisms/ContactListSection';
import SecuritySection from '../components/organisms/SecuritySection';
import { colors } from '../utils/theme';
import { isValidEmail, isValidChileanPhone, normalizePhone, formatNationalPhone, stripCountryCode } from '../utils/validators';
import { useProfile } from '../contexts/ProfileContext';
import { changePassword, syncContacts, updateName } from '../services/profileService';

/** "Mi perfil" contra /api/perfil: nombre, correos, teléfonos y contraseña (bcrypt). */
export default function ProfilePage() {
  const { profile, setProfile } = useProfile();
  const [toast, setToast] = useState({ text: '', severity: 'success' });
  const notify = (text, severity = 'success') => setToast({ text, severity });

  const saveContacts = (kind, label) => async (next) => {
    try {
      const updated = await syncContacts(kind, profile[kind], next);
      if (updated) setProfile(updated);
      notify(`${label} actualizados`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <AccountLayout>
      <Typography component="h1" sx={{ fontSize: { xs: 28, md: 36 }, fontWeight: 600, color: colors.text }}>
        Mi perfil
      </Typography>
      <Typography sx={{ mt: 1.5, mb: 5, fontSize: 16, color: colors.muted }}>
        Edita tu información personal
      </Typography>

      {!profile ? (
        <Typography sx={{ color: colors.muted }}>Cargando…</Typography>
      ) : (
        <>
          <PersonalInfoSection
            key={profile.fullName}
            fullName={profile.fullName}
            rut={profile.rut}
            onSave={async ({ fullName }) => {
              setProfile(await updateName(fullName)); // si falla, la sección muestra el mensaje
              notify('Datos actualizados');
            }}
          />

          <ContactListSection
            title="Correos"
            icon={<MailOutlineIcon />}
            rowIcon={<MailOutlineIcon sx={{ fontSize: 18 }} />}
            items={profile.emails}
            onChange={saveContacts('emails', 'Correos')}
            addLabel="Agregar correo"
            valueLabel="Correo electrónico"
            placeholder="nuevo.correo@ejemplo.cl"
            validate={isValidEmail}
            errorMessage="Ingresa un correo válido"
            inputProps={{ type: 'email' }}
          />

          <ContactListSection
            title="Teléfonos"
            icon={<PhoneOutlinedIcon />}
            rowIcon={<PhoneOutlinedIcon sx={{ fontSize: 18 }} />}
            items={profile.phones}
            onChange={saveContacts('phones', 'Teléfonos')}
            addLabel="Agregar teléfono"
            valueLabel="Teléfono"
            placeholder="9 1234 5678"
            prefix="+56"
            formatDraft={formatNationalPhone}
            toDraft={stripCountryCode}
            validate={isValidChileanPhone}
            normalize={(v) => (v.trim() ? normalizePhone(v) : '')}
            errorMessage="Ingresa un número chileno válido: 9 1234 5678"
            inputProps={{ type: 'tel' }}
          />

          <SecuritySection
            onSubmit={async ({ currentPassword, newPassword }) => {
              await changePassword(currentPassword, newPassword); // si falla, se muestra en el campo
              notify('Contraseña actualizada');
            }}
          />
        </>
      )}

      <Snackbar open={Boolean(toast.text)} autoHideDuration={3500} onClose={() => setToast({ text: '' })} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={toast.severity ?? 'success'} variant="filled" onClose={() => setToast({ text: '' })} sx={{ width: '100%' }}>{toast.text}</Alert>
      </Snackbar>
    </AccountLayout>
  );
}
