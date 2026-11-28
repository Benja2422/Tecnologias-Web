import { Box, Divider, Tooltip, Typography } from '@mui/material';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import LabelChip from '../atoms/LabelChip';
import TagBadge from '../atoms/TagBadge';
import ActionButton from '../atoms/ActionButton';
import { colors } from '../../utils/theme';
import { streetLine } from '../../utils/format';

/**
 * Tarjeta de una dirección guardada: etiqueta, calle y número (con depto), sector, comuna/provincia, referencia y acciones.
 * deleteBlocked: texto que explica por qué no se puede eliminar (la única dirección); deshabilita el botón.
 */
export default function AddressCard({ address, onEdit, onDelete, deleteBlocked = null }) {
  const { label, sector, reference, commune, province, isPrincipal = false } = address;
  const line = streetLine(address);
  return (
    <Box
      component="article"
      sx={{ p: 3, bgcolor: '#fff', border: '1px solid #DDD', borderRadius: 3, boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, minHeight: 28 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          {label && <LabelChip>{label}</LabelChip>}
          {isPrincipal && <TagBadge label="Principal" />}
        </Box>
        <PlaceOutlinedIcon aria-hidden sx={{ color: colors.muted, fontSize: 24 }} />
      </Box>

      <Typography component="h3" sx={{ mt: 1.5, fontSize: 18, fontWeight: 600, color: '#222', overflowWrap: 'anywhere' }}>
        {line}
      </Typography>
      <Typography sx={{ mt: 0.5, fontSize: 16, color: colors.muted }}>{[sector, commune, province].filter(Boolean).join(', ')}</Typography>
      {reference && <Typography sx={{ mt: 0.5, fontSize: 14, color: colors.muted, fontStyle: 'italic', overflowWrap: 'anywhere' }}>Referencia: {reference}</Typography>}

      <Divider sx={{ my: 2, borderColor: '#EEE' }} />

      <Box sx={{ display: 'flex', gap: 2 }}>
        <ActionButton underline icon={<EditOutlinedIcon />} onClick={onEdit} aria-label={`Editar dirección ${line}`}>
          Editar
        </ActionButton>
        <Tooltip title={deleteBlocked ?? ''} describeChild>
          <span>
            <ActionButton underline danger icon={<DeleteOutlineIcon />} onClick={onDelete} disabled={Boolean(deleteBlocked)} aria-label={`Eliminar dirección ${line}`}>
              Eliminar
            </ActionButton>
          </span>
        </Tooltip>
      </Box>
    </Box>
  );
}
