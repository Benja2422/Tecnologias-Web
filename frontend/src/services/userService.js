import { api, query } from './api';

const TYPE_TO_ROLE = { Cliente: 'Cliente', Emprendedor: 'Emprendedor', Administrador: 'Admin' };
const ROLE_TO_TYPE = { Cliente: 'Cliente', Emprendedor: 'Emprendedor', Admin: 'Administrador' };
export const USER_TYPES = Object.keys(TYPE_TO_ROLE);

// "1990-05-20" ↔ "20/05/1990"
const toDisplayDate = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const toIsoDate = (d) => d.split('/').reverse().join('-');
const formatRun = (run) => {
  const [body, dv] = run.split('-');
  return `${Number(body).toLocaleString('es-CL')}-${dv}`;
};

/** UsuarioDto de la API → usuario de la tabla del administrador. */
export const fromApi = (u) => ({
  id: u.rut,
  rut: formatRun(u.rut),
  firstName: u.nombre,
  lastName: u.apellido,
  email: u.correo ?? '',
  accountType: ROLE_TO_TYPE[u.rol] ?? u.rol,
  status: u.estado,
  suspensionReason: u.motivoSuspension ?? '',
  birthDate: toDisplayDate(u.fechaNacimiento),
  registeredAt: u.fechaRegistro,
});

export async function listUsers({ page = 1, pageSize = 10, search, type, status } = {}) {
  const res = await api(`/api/usuarios${query({ pagina: page, tamano: pageSize, buscar: search, rol: TYPE_TO_ROLE[type], estado: status })}`);
  return { users: res.items.map(fromApi), total: res.total };
}

/** Cifras de las tarjetas: total, clientes activos, emprendedores activos y suspendidos. */
export async function userStats() {
  const count = async (params) => (await api(`/api/usuarios${query({ tamano: 1, ...params })}`)).total;
  const [total, activeClients, entrepreneurs, suspended] = await Promise.all([
    count({}), count({ rol: 'Cliente', estado: 'Activo' }), count({ rol: 'Emprendedor', estado: 'Activo' }), count({ estado: 'Suspendido' }),
  ]);
  return { total, activeClients, entrepreneurs, suspended };
}

export const createUser = async (v) => fromApi(await api('/api/usuarios', {
  method: 'POST',
  body: {
    rut: v.rut, nombre: v.firstName, apellido: v.lastName, fechaNacimiento: toIsoDate(v.birthDate),
    rol: TYPE_TO_ROLE[v.accountType], correo: v.email, contrasena: v.password,
  },
}));

export const updateUser = async (id, v) => fromApi(await api(`/api/usuarios/${encodeURIComponent(id)}`, {
  method: 'PUT',
  body: {
    nombre: v.firstName, apellido: v.lastName, rol: TYPE_TO_ROLE[v.accountType],
    estado: v.status, motivoSuspension: v.status === 'Suspendido' ? v.suspensionReason : null,
  },
}));

export const deleteUser = (id) => api(`/api/usuarios/${encodeURIComponent(id)}`, { method: 'DELETE' });
