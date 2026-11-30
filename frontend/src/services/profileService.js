import { api } from './api';
import { normalizePhone } from '../utils/validators';

/** PerfilDto → perfil de la app: { rut, firstName, lastName, fullName, emails, phones } (contactos { id, value, isPrincipal }). */
export function toProfile(p) {
  const body = p.rut.split('-')[0];
  return {
    rut: `${Number(body).toLocaleString('es-CL')}-${p.rut.split('-')[1]}`,
    run: p.rut,
    firstName: p.nombre,
    lastName: p.apellido,
    fullName: `${p.nombre} ${p.apellido}`,
    role: p.rol,
    emails: p.correos.map((c) => ({ id: c.valor, value: c.valor, isPrincipal: c.esPrincipal })),
    phones: p.telefonos.map((t) => ({ id: t.valor, value: normalizePhone(t.valor), isPrincipal: t.esPrincipal })),
  };
}

const digits9 = (v) => String(v).replace(/\D/g, '').slice(-9);
const call = async (path, options) => toProfile(await api(path, options));

export const getProfile = () => call('/api/perfil');

/** "Nombre Apellido": la última palabra es el apellido. */
export function updateName(fullName) {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length < 2) throw new Error('Ingresa tu nombre y apellido');
  return call('/api/perfil', { method: 'PUT', body: { nombre: parts.slice(0, -1).join(' '), apellido: parts.at(-1) } });
}

export const changePassword = (actual, nueva) => api('/api/perfil/contrasena', { method: 'PUT', body: { actual, nueva } });

const ENDPOINT = {
  emails: { base: '/api/perfil/correos', body: (v, p) => ({ correo: v, esPrincipal: p }), key: (v) => encodeURIComponent(v) },
  phones: { base: '/api/perfil/telefonos', body: (v, p) => ({ telefono: digits9(v), esPrincipal: p }), key: (v) => digits9(v) },
};

/**
 * Lleva la lista de correos o teléfonos de `current` a `next` con las llamadas necesarias
 * (agregar, marcar principal, eliminar). kind: 'emails' | 'phones'. Devuelve el perfil final.
 */
export async function syncContacts(kind, current, next) {
  const e = ENDPOINT[kind];
  const key = (i) => (kind === 'phones' ? digits9(i.value) : i.value.toLowerCase());
  const before = new Map(current.map((i) => [key(i), i]));
  const after = new Map(next.map((i) => [key(i), i]));
  let profile = null;

  for (const [k, item] of after) {
    if (!before.has(k)) profile = await call(e.base, { method: 'POST', body: e.body(item.value, item.isPrincipal) });
  }
  const principal = next.find((i) => i.isPrincipal);
  const oldPrincipal = current.find((i) => i.isPrincipal);
  if (principal && before.has(key(principal)) && (!oldPrincipal || key(oldPrincipal) !== key(principal))) {
    profile = await call(`${e.base}/${e.key(principal.value)}/principal`, { method: 'PUT' });
  }
  for (const [k, item] of before) {
    if (!after.has(k)) profile = await call(`${e.base}/${e.key(item.value)}`, { method: 'DELETE' });
  }
  return profile;
}
