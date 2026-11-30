import { useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Radio, RadioGroup, TextField, Typography,
} from '@mui/material';
import { formatPrice } from '../../utils/format';
import { formatShortDate } from '../../utils/dates';
import { colors } from '../../utils/theme';

const REASON_MAX = 256;

/**
 * Formulario "Iniciar nuevo reclamo": pedido, tipo (devolución o reembolso) y productos con cantidad y motivo.
 * orders: pedidos del cliente; initialOrderId: pedido preseleccionado. onSubmit({ orderId, type, items }) debe devolver
 * una promesa; si la base rechaza el reclamo (orden no completada, más unidades que las compradas…) se muestra el mensaje.
 */
export default function ClaimFormDialog({ orders, initialOrderId = '', onSubmit, onClose }) {
  const eligible = orders.filter((o) => o.status !== 'cancelado');
  const [orderId, setOrderId] = useState(eligible.some((o) => o.id === initialOrderId) ? initialOrderId : eligible[0]?.id ?? '');
  const [type, setType] = useState('D');
  const [lines, setLines] = useState({}); // itemId → { checked, quantity, reason }
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const order = eligible.find((o) => o.id === orderId) ?? null;
  const pick = (id) => { setOrderId(id); setLines({}); setError(''); };
  const line = (it) => lines[it.itemId] ?? { checked: false, quantity: 1, reason: '' };
  const setLine = (it, patch) => setLines((l) => ({ ...l, [it.itemId]: { ...line(it), ...patch } }));

  const chosen = order ? order.items.filter((it) => line(it).checked) : [];
  const valid = chosen.length > 0 && chosen.every((it) => line(it).reason.trim() && line(it).quantity >= 1 && line(it).quantity <= it.quantity);

  const submit = async (e) => {
    e.preventDefault();
    if (!valid) { setError('Elige al menos un producto e indica la cantidad y el motivo de cada uno.'); return; }
    setSending(true);
    try {
      await onSubmit({ orderId, type, items: chosen.map((it) => ({ itemId: it.itemId, quantity: Number(line(it).quantity), reason: line(it).reason.trim() })) });
    } catch (err) {
      setError(err.message);
      setSending(false);
    }
  };

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth slotProps={{ paper: { component: 'form', onSubmit: submit, noValidate: true, sx: { borderRadius: 3 } } }}>
      <DialogTitle sx={{ fontWeight: 600 }}>Iniciar nuevo reclamo</DialogTitle>
      <DialogContent dividers>
        {eligible.length === 0 ? (
          <Typography sx={{ color: colors.muted }}>No tienes pedidos sobre los que puedas reclamar.</Typography>
        ) : (
          <>
            <TextField select fullWidth label="Pedido" value={orderId} onChange={(e) => pick(e.target.value)} size="small">
              {eligible.map((o) => (
                <MenuItem key={o.id} value={o.id}>#{o.id} · {formatShortDate(o.createdAt)} · {o.seller.name} · {formatPrice(o.totals.total)}</MenuItem>
              ))}
            </TextField>

            <Typography sx={{ mt: 2.5, fontSize: 14, fontWeight: 600 }}>¿Qué necesitas?</Typography>
            <RadioGroup row value={type} onChange={(e) => setType(e.target.value)}>
              <FormControlLabel value="D" control={<Radio size="small" />} label="Devolver el producto" />
              <FormControlLabel value="R" control={<Radio size="small" />} label="Solo reembolso" />
            </RadioGroup>

            <Typography sx={{ mt: 1.5, fontSize: 14, fontWeight: 600 }}>Productos</Typography>
            <Box sx={{ mt: 1, display: 'grid', gap: 1.5 }}>
              {order?.items.map((it) => {
                const l = line(it);
                return (
                  <Box key={it.itemId} sx={{ p: 1.5, border: `1px solid ${l.checked ? colors.primary : '#E5E7EB'}`, borderRadius: 2 }}>
                    <FormControlLabel
                      control={<Checkbox size="small" checked={l.checked} onChange={(e) => setLine(it, { checked: e.target.checked })} />}
                      label={<Typography sx={{ fontSize: 14 }}>{it.quantity} × {it.name}{it.detail ? ` (${it.detail})` : ''}</Typography>}
                    />
                    {l.checked && (
                      <Box sx={{ mt: 1, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '110px 1fr' }, gap: 1.5 }}>
                        <TextField
                          type="number" size="small" label="Cantidad" value={l.quantity}
                          onChange={(e) => setLine(it, { quantity: Math.max(1, Math.min(it.quantity, Number(e.target.value) || 1)) })}
                          slotProps={{ htmlInput: { min: 1, max: it.quantity } }}
                        />
                        <TextField
                          size="small" label="Motivo" value={l.reason} required
                          onChange={(e) => setLine(it, { reason: e.target.value.slice(0, REASON_MAX) })}
                          placeholder="Ej.: llegó dañado, no coincide con la descripción…"
                        />
                      </Box>
                    )}
                  </Box>
                );
              })}
            </Box>
          </>
        )}
        {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose} sx={{ color: colors.muted }}>Cancelar</Button>
        <Button type="submit" variant="contained" disableElevation disabled={sending || eligible.length === 0}>Enviar reclamo</Button>
      </DialogActions>
    </Dialog>
  );
}
