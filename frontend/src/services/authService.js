import { api } from './api';
import { clearSession, setSession } from './session';

// "DD/MM/AAAA" → "AAAA-MM-DD"
const isoDate = (d) => { const [dd, mm, yyyy] = d.split('/'); return `${yyyy}-${mm}-${dd}`; };
// "+56 9 1234 5678" → "912345678"
const nationalPhone = (p) => String(p).replace(/\D/g, '').slice(-9);

export async function login(rut, contrasena) {
  const res = await api('/api/auth/login', { method: 'POST', body: { rut, contrasena }, auth: false });
  setSession(res);
  return res.usuario;
}

export const logout = () => clearSession();

/** Crea la cuenta e inicia sesión. user: datos del formulario de registro; company: datos de la empresa (opcional). */
export async function register({ user, company }) {
  const address = user.addresses[0];
  const body = {
    rut: user.rut,
    nombre: user.firstName,
    apellido: user.lastName,
    fechaNacimiento: isoDate(user.birthDate),
    correo: user.emails[0],
    telefono: nationalPhone(user.phones[0]),
    contrasena: user.password,
    quiereVender: Boolean(user.wantsToSell),
    direccion: address && {
      calle: address.street, numero: Number(address.number), comunaId: Number(address.communeId),
      depto: address.apartment || null, sector: address.sector || null, referencia: address.reference || null,
      etiqueta: address.label || null, esPrincipal: true,
    },
    empresa: company ? {
      rut: company.rut, nombre: company.businessName, giro: company.businessActivity || null, paginaWeb: company.website || null,
    } : null,
  };
  const res = await api('/api/auth/registro', { method: 'POST', body, auth: false });
  setSession(res);
  return res.usuario;
}
