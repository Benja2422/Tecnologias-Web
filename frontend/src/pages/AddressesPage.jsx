import { useState } from 'react';
import { Alert, Snackbar } from '@mui/material';
import AccountLayout from '../components/templates/AccountLayout';
import AddressBook from '../components/organisms/AddressBook';
import { useAddresses } from '../contexts/AddressesContext';

/** "Mis direcciones": CRUD del cliente contra /api/direcciones. */
export default function AddressesPage() {
  const { addresses, loading, error, saveAddress, deleteAddress } = useAddresses();
  const [toast, setToast] = useState('');

  return (
    <AccountLayout>
      <AddressBook
        addresses={addresses}
        loading={loading}
        loadError={error}
        onSave={saveAddress}
        onDelete={(address) => deleteAddress(address.id)}
        onNotice={setToast}
      />

      <Snackbar open={Boolean(toast)} autoHideDuration={3000} onClose={() => setToast('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" variant="filled" onClose={() => setToast('')} sx={{ width: '100%' }}>{toast}</Alert>
      </Snackbar>
    </AccountLayout>
  );
}
