import { api } from './api';
import { regions } from '../utils/chileDivisions';

// Región y provincia de una comuna (los IDs son los de la base de datos)
const located = new Map();
regions.forEach((r) => r.provinces.forEach((p) => p.communes.forEach((c) => located.set(c.id, { region: r, province: p, commune: c }))));

/** DireccionDto de la API → dirección del frontend. */
export function fromApi(d) {
  const loc = located.get(d.comunaId);
  return {
    id: d.id,
    label: d.etiqueta ?? '',
    isPrincipal: d.esPrincipal,
    street: d.calle,
    number: String(d.numero),
    apartment: d.depto ?? '',
    sector: d.sector ?? '',
    reference: d.referencia ?? '',
    communeId: d.comunaId,
    commune: d.comuna,
    provinceId: loc?.province.id ?? '',
    province: loc?.province.name ?? '',
    regionId: loc?.region.id ?? '',
    region: d.region,
  };
}

const toApi = (a) => ({
  calle: a.street.trim(),
  numero: Number(a.number),
  comunaId: Number(a.communeId),
  depto: a.apartment || null,
  sector: a.sector || null,
  referencia: a.reference || null,
  etiqueta: a.label || null,
  esPrincipal: Boolean(a.isPrincipal),
});

/** Las direcciones guardadas tienen id numérico (el de la base); las nuevas, uno temporal del formulario. */
export const isSaved = (a) => typeof a.id === 'number';

export const listAddresses = async () => (await api('/api/direcciones')).map(fromApi);
export const createAddress = async (a) => fromApi(await api('/api/direcciones', { method: 'POST', body: toApi(a) }));
export const updateAddress = async (a) => fromApi(await api(`/api/direcciones/${a.id}`, { method: 'PUT', body: toApi(a) }));
export const deleteAddress = (id) => api(`/api/direcciones/${id}`, { method: 'DELETE' });
