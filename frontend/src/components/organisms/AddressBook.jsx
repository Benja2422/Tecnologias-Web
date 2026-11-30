import { useState } from 'react';
import { Alert, Box, Button, Typography } from '@mui/material';
import AddressCard from '../molecules/AddressCard';
import AddressDialog from '../molecules/AddressDialog';
import ConfirmDialog from '../molecules/ConfirmDialog';
import { colors } from '../../utils/theme';
import { formatAddress } from '../../utils/format';

/**
 * "Mis direcciones": encabezado + botón Añadir + tarjetas con Editar / Eliminar.
 * addresses: [{ id, label?, isPrincipal, street, number, apartment?, sector?, reference?, regionId, region, provinceId, province, communeId, commune }]
 * Siempre debe quedar al menos una dirección (requerimiento 4): la única no se puede eliminar.
 * onSave(address) y onDelete(address) guardan en la API (async) y devuelven el aviso a mostrar; si lanzan un Error, se muestra su mensaje.
 */
export default function AddressBook({ addresses, onSave, onDelete, onNotice, loading = false, loadError = '' }) {
  const [dialog, setDialog] = useState(null); // null | { address: Address | null }  (null = crear)
  const [toDelete, setToDelete] = useState(null);
  const [error, setError] = useState('');

  const save = async (address) => {
    setError('');
    try {
      await onSave(address);
      onNotice?.(dialog.address ? 'Dirección actualizada' : 'Dirección añadida');
      setDialog(null);
    } catch (err) {
      setError(err.message);
      setDialog(null);
    }
  };

  const confirmDelete = async () => {
    setError('');
    try {
      await onDelete(toDelete);
      onNotice?.('Dirección eliminada');
    } catch (err) {
      setError(err.message);
    }
    setToDelete(null);
  };

  // La principal siempre va primero
  const sorted = [...addresses].sort((a, b) => Number(Boolean(b.isPrincipal)) - Number(Boolean(a.isPrincipal)));
  // La primera dirección que se crea, y la que ya es principal, no se pueden "desmarcar"
  const lockPrincipal = dialog ? (dialog.address ? Boolean(dialog.address.isPrincipal) : addresses.length === 0) : false;

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', mb: 4 }}>
        <Box>
          <Typography component="h1" sx={{ fontSize: { xs: 28, md: 36 }, fontWeight: 600, color: colors.text }}>
            Mis direcciones
          </Typography>
          <Typography sx={{ mt: 1.5, fontSize: 16, color: colors.muted }}>
            Administra tus ubicaciones para despachos más rápidos
          </Typography>
        </Box>
        <Button
          variant="contained"
          disableElevation
          onClick={() => setDialog({ address: null })}
          sx={{ height: 48, px: 2.5, borderRadius: '8px', fontFamily: 'inherit', fontSize: 16, fontWeight: 600 }}
        >
          Añadir dirección
        </Button>
      </Box>

      {(error || loadError) && <Alert severity="error" onClose={error ? () => setError('') : undefined} sx={{ mb: 3 }}>{error || loadError}</Alert>}

      {loading && addresses.length === 0 ? (
        <Typography sx={{ py: 8, textAlign: 'center', color: colors.muted }}>Cargando direcciones…</Typography>
      ) : addresses.length === 0 ? (
        <Box sx={{ py: 8, textAlign: 'center', border: '1px dashed #D9D9D9', borderRadius: 3 }}>
          <Typography sx={{ fontSize: 16, color: colors.muted }}>Aún no tienes direcciones guardadas.</Typography>
        </Box>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 2.5 }}>
          {sorted.map((a) => (
            <li key={a.id}>
              <AddressCard
                address={a}
                onEdit={() => setDialog({ address: a })}
                onDelete={() => setToDelete(a)}
                deleteBlocked={addresses.length === 1 ? 'Debes tener al menos una dirección. Agrega otra antes de eliminar esta.' : null}
              />
            </li>
          ))}
        </Box>
      )}

      {dialog && (
        <AddressDialog
          key={dialog.address?.id ?? 'new'}
          initial={dialog.address}
          showPrincipal
          lockPrincipal={lockPrincipal}
          onSubmit={save}
          onClose={() => setDialog(null)}
        />
      )}

      {toDelete && (
        <ConfirmDialog
          title="Eliminar dirección"
          message={
            toDelete.isPrincipal && addresses.length > 1
              ? `¿Seguro que quieres eliminar "${formatAddress(toDelete)}"? Es tu dirección principal, así que la siguiente de la lista pasará a ser la principal.`
              : `¿Seguro que quieres eliminar "${formatAddress(toDelete)}"? Esta acción no se puede deshacer.`
          }
          confirmLabel="Eliminar"
          onConfirm={confirmDelete}
          onClose={() => setToDelete(null)}
        />
      )}
    </Box>
  );
}
