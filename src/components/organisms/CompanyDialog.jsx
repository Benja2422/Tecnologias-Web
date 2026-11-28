import { useState } from 'react';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import FormField from '../molecules/FormField';
import TextInput from '../atoms/TextInput';
import SelectInput from '../atoms/SelectInput';
import PrimaryButton from '../atoms/PrimaryButton';
import SecondaryButton from '../atoms/SecondaryButton';
import { REGION_NAMES, communesOf } from '../../utils/seller';
import { formatDate, formatRut, isAdult, isValidDate, isValidEmail, isValidRut, isValidUrl } from '../../utils/validators';
import { colors } from '../../utils/theme';
import { LIMITS } from '../../utils/limits';
import TooltipIconButton from '../atoms/TooltipIconButton';

const h3 = { fontSize: 13, fontWeight: 700, letterSpacing: '0.03em', textTransform: 'uppercase', color: '#6B7280' };
const two = { display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } };
const full = { gridColumn: '1 / -1' };
const regionOptions = REGION_NAMES.map((r) => ({ id: r, name: r }));
const blank = { name: '', rut: '', giro: '', email: '', website: '', phone: '', description: '', owner: { name: '', run: '', email: '', birthDate: '' }, stores: [] };

/**
 * Registrar (row = null) o editar una empresa con su emprendedor y sus tiendas físicas.
 * takenNames: nombres ya usados (no se pueden repetir). onSave(values).
 */
export default function CompanyDialog({ row = null, takenNames = [], onSave, onClose }) {
  const isCreate = !row;
  const [v, setV] = useState(() => (row ? { ...blank, ...row, website: row.website ?? '', owner: { ...blank.owner, ...row.owner }, stores: row.stores ?? [] } : blank));
  const [errors, setErrors] = useState({});

  const set = (k, fn = (x) => x) => (e) => { const val = fn(e.target.value); setV((x) => ({ ...x, [k]: val })); setErrors((x) => ({ ...x, [k]: undefined })); };
  const setOwner = (k, fn = (x) => x) => (e) => { const val = fn(e.target.value); setV((x) => ({ ...x, owner: { ...x.owner, [k]: val } })); setErrors((x) => ({ ...x, [`owner.${k}`]: undefined })); };
  const setStore = (i, patch) => { setV((x) => ({ ...x, stores: x.stores.map((s, j) => (j === i ? { ...s, ...patch } : s)) })); setErrors((x) => ({ ...x, stores: undefined })); };
  const addStore = () => setV((x) => ({ ...x, stores: [...x.stores, { id: `tienda-${Date.now().toString(36)}`, name: '', street: '', number: '', region: '', commune: '' }] }));

  const submit = (e) => {
    e.preventDefault();
    const name = v.name.trim().replace(/\s+/g, ' ');
    const err = {};
    if (isCreate) {
      if (name.length < 2) err.name = 'Ingresa el nombre de la empresa.';
      else if (takenNames.some((t) => t.toLowerCase() === name.toLowerCase())) err.name = 'Ya existe una empresa con ese nombre.';
    }
    if (!isValidRut(v.rut)) err.rut = 'Ingresa un RUT válido.';
    if (v.giro.trim().length < 3) err.giro = 'Indica el giro comercial.';
    if (!isValidEmail(v.email)) err.email = 'Ingresa un correo válido.';
    if (v.website.trim() && !isValidUrl(v.website)) err.website = 'Ingresa una dirección web válida o déjalo vacío.';
    if (v.owner.name.trim().length < 3) err['owner.name'] = 'Ingresa el nombre del emprendedor.';
    if (!isValidRut(v.owner.run)) err['owner.run'] = 'Ingresa un RUN válido.';
    if (!isValidEmail(v.owner.email)) err['owner.email'] = 'Ingresa un correo válido.';
    if (!isValidDate(v.owner.birthDate)) err['owner.birthDate'] = 'Usa el formato dd/mm/aaaa.';
    else if (!isAdult(v.owner.birthDate)) err['owner.birthDate'] = 'El emprendedor debe ser mayor de edad.';
    if (v.stores.some((s) => !s.street.trim() || !s.number.trim() || !s.region || !s.commune)) err.stores = 'Completa calle, número, región y comuna de cada tienda, o quítala.';
    setErrors(err);
    if (Object.keys(err).length) return;
    onSave({
      name, rut: formatRut(v.rut), giro: v.giro.trim(), email: v.email.trim(), website: v.website.trim() || null, phone: v.phone.trim(), description: v.description.trim(),
      owner: { name: v.owner.name.trim(), run: formatRut(v.owner.run), email: v.owner.email.trim(), birthDate: v.owner.birthDate },
      stores: v.stores.map((s) => ({ ...s, name: s.name.trim(), street: s.street.trim(), number: s.number.trim() })),
    });
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md" scroll="paper" sx={{ '& .MuiPaper-root': { borderRadius: 3 } }} aria-labelledby="company-title">
      <Box component="form" onSubmit={submit} noValidate sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <DialogTitle sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', pb: 1 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography id="company-title" component="span" sx={{ display: 'block', fontSize: 20, fontWeight: 600, color: colors.ink }}>{isCreate ? 'Registrar empresa' : row.name}</Typography>
            <Typography component="span" sx={{ display: 'block', fontSize: 13, color: colors.muted }}>{isCreate ? 'Datos de la empresa, del emprendedor responsable y sus tiendas físicas.' : 'Editar empresa y emprendedor'}</Typography>
          </Box>
          <TooltipIconButton aria-label="Cerrar" onClick={onClose} sx={{ mt: -0.5, mr: -1 }}><CloseIcon /></TooltipIconButton>
        </DialogTitle>

        <DialogContent dividers sx={{ borderColor: '#EEF0F2', display: 'grid', gap: 3 }}>
          {row?.source === 'panel' && <Alert severity="info">Es la empresa del panel de emprendedor: verá estos cambios en su perfil.</Alert>}
          <Box component="section" aria-label="Datos de la empresa" sx={two}>
            <Typography sx={{ ...h3, ...full }}>Empresa</Typography>
            <Box sx={full}>
              <FormField label="Nombre de la empresa" htmlFor="co-name" error={errors.name} hint={isCreate ? 'Identifica a la tienda en ventas y publicaciones; no se puede cambiar después.' : undefined}>
                <TextInput id="co-name" value={v.name} disabled={!isCreate} onChange={set('name', (x) => x.slice(0, LIMITS.companyName))} placeholder="Ej. Panadería La Espiga" error={Boolean(errors.name)} />
              </FormField>
            </Box>
            <FormField label="RUT" htmlFor="co-rut" error={errors.rut}><TextInput id="co-rut" value={v.rut} onChange={set('rut', formatRut)} placeholder="76.123.456-0" error={Boolean(errors.rut)} /></FormField>
            <FormField label="Giro comercial" htmlFor="co-giro" error={errors.giro}><TextInput id="co-giro" value={v.giro} onChange={set('giro', (x) => x.slice(0, LIMITS.companyActivity))} placeholder="Ej. Panadería y pastelería" error={Boolean(errors.giro)} /></FormField>
            <FormField label="Correo de contacto" htmlFor="co-email" error={errors.email}><TextInput id="co-email" type="email" value={v.email} onChange={set('email')} error={Boolean(errors.email)} /></FormField>
            <FormField label="Teléfono" htmlFor="co-phone" optional><TextInput id="co-phone" value={v.phone} onChange={set('phone', (x) => x.slice(0, 20))} placeholder="9 1234 5678" /></FormField>
            <Box sx={full}>
              <FormField label="Sitio web" htmlFor="co-web" optional error={errors.website} hint="Déjalo vacío si la empresa no tiene página web."><TextInput id="co-web" value={v.website} onChange={set('website', (x) => x.slice(0, LIMITS.website))} placeholder="www.empresa.cl" error={Boolean(errors.website)} /></FormField>
            </Box>
          </Box>

          <Box component="section" aria-label="Emprendedor responsable" sx={two}>
            <Typography sx={{ ...h3, ...full }}>Emprendedor responsable</Typography>
            <FormField label="Nombre completo" htmlFor="co-owner" error={errors['owner.name']}><TextInput id="co-owner" value={v.owner.name} onChange={setOwner('name', (x) => x.slice(0, 80))} error={Boolean(errors['owner.name'])} /></FormField>
            <FormField label="RUN" htmlFor="co-run" error={errors['owner.run']}><TextInput id="co-run" value={v.owner.run} onChange={setOwner('run', formatRut)} placeholder="12.345.678-5" error={Boolean(errors['owner.run'])} /></FormField>
            <FormField label="Correo" htmlFor="co-owner-email" error={errors['owner.email']}><TextInput id="co-owner-email" type="email" value={v.owner.email} onChange={setOwner('email')} error={Boolean(errors['owner.email'])} /></FormField>
            <FormField label="Fecha de nacimiento" htmlFor="co-birth" error={errors['owner.birthDate']}><TextInput id="co-birth" value={v.owner.birthDate} onChange={setOwner('birthDate', formatDate)} placeholder="dd/mm/aaaa" inputProps={{ inputMode: 'numeric' }} error={Boolean(errors['owner.birthDate'])} /></FormField>
          </Box>

          <Box component="section" aria-label="Tiendas físicas" sx={{ display: 'grid', gap: 1.5 }}>
            <Typography sx={h3}>Tiendas físicas</Typography>
            {errors.stores && <Alert severity="error">{errors.stores}</Alert>}
            {v.stores.length === 0 && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 2, border: '1px dashed #D1D5DB', borderRadius: '8px', color: colors.muted }}>
                <StorefrontOutlinedIcon /><Typography sx={{ fontSize: 14 }}><b>Sin tienda física.</b> La empresa vende solo en línea.</Typography>
              </Box>
            )}
            {v.stores.map((s, i) => (
              <Box key={s.id} component="fieldset" sx={{ m: 0, p: 2, border: '1px solid #E5E7EB', borderRadius: '8px', display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1.2fr) minmax(0, 1.4fr) 110px' } }}>
                <Box component="legend" sx={{ px: 0.5, fontSize: 13, fontWeight: 600, color: colors.ink }}>Tienda {i + 1}</Box>
                <TextInput value={s.name} onChange={(e) => setStore(i, { name: e.target.value.slice(0, LIMITS.addressLabel) })} placeholder="Nombre del local (opcional)" inputProps={{ 'aria-label': `Nombre del local ${i + 1}` }} />
                <TextInput value={s.street} onChange={(e) => setStore(i, { street: e.target.value.slice(0, LIMITS.street) })} placeholder="Calle" inputProps={{ 'aria-label': `Calle de la tienda ${i + 1}` }} />
                <TextInput value={s.number} onChange={(e) => setStore(i, { number: e.target.value.replace(/\D/g, '').slice(0, LIMITS.streetNumber) })} placeholder="Número" inputProps={{ inputMode: 'numeric', 'aria-label': `Número de la tienda ${i + 1}` }} />
                <SelectInput options={regionOptions} value={s.region} onChange={(e) => setStore(i, { region: e.target.value, commune: '' })} placeholder="Región" ariaLabel={`Región de la tienda ${i + 1}`} />
                <SelectInput options={communesOf(s.region).map((n) => ({ id: n, name: n }))} value={s.commune} onChange={(e) => setStore(i, { commune: e.target.value })} placeholder="Comuna" ariaLabel={`Comuna de la tienda ${i + 1}`} disabled={!s.region} />
                <Button onClick={() => setV((x) => ({ ...x, stores: x.stores.filter((_, j) => j !== i) }))} startIcon={<DeleteOutlinedIcon />} aria-label={`Quitar tienda ${i + 1}`}
                  sx={{ alignSelf: 'center', justifySelf: 'start', height: 40, px: 1.5, fontFamily: 'inherit', textTransform: 'none', fontWeight: 600, color: colors.primary }}>Quitar</Button>
              </Box>
            ))}
            <Button onClick={addStore} startIcon={<AddIcon />} variant="outlined" sx={{ justifySelf: 'start', height: 38, px: 2, borderRadius: '6px', fontFamily: 'inherit', fontSize: 14, fontWeight: 600, textTransform: 'none', color: colors.primary, borderColor: '#F1C4C4' }}>
              {v.stores.length ? 'Agregar otra tienda' : 'Agregar tienda física'}
            </Button>
          </Box>
        </DialogContent>

        <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
          <SecondaryButton onClick={onClose} sx={{ height: 44 }}>Cancelar</SecondaryButton>
          <PrimaryButton type="submit" fullWidth={false} sx={{ height: 44, px: 3, py: 0, fontSize: 15 }}>{isCreate ? 'Registrar empresa' : 'Guardar cambios'}</PrimaryButton>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
