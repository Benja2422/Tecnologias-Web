// Sesión del usuario (token JWT + datos básicos). Se guarda en localStorage para mantenerla al recargar.
// Las vistas la leen con hooks/useSession (useSyncExternalStore).
const STORAGE_KEY = 'todomart.session';

const read = () => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    if (saved?.token && saved?.user && new Date(saved.expiraEn) > new Date()) return saved;
  } catch { /* sin almacenamiento o datos dañados */ }
  return null;
};

let session = read();
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

export const subscribeSession = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const getSession = () => session;
export const getToken = () => session?.token ?? null;

/** Guarda la respuesta de /api/auth/login o /api/auth/registro: { token, expiraEn, usuario }. */
export function setSession({ token, expiraEn, usuario }) {
  session = { token, expiraEn, user: usuario };
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session)); } catch { /* ignorar */ }
  emit();
}

export function clearSession() {
  if (!session) return;
  session = null;
  try { window.localStorage.removeItem(STORAGE_KEY); } catch { /* ignorar */ }
  emit();
}

/** Rol de la API (Cliente | Emprendedor | Admin) → roles que usa el menú del encabezado. */
const MENU_ROLES = { Emprendedor: ['entrepreneur'], Admin: ['admin'], Cliente: [] };

/** Usuario en el formato que esperan Header / UserMenu: { name, email, roles }. */
export const headerUser = (s) =>
  s ? { name: `${s.user.nombre} ${s.user.apellido}`, email: s.user.rut, roles: MENU_ROLES[s.user.rol] ?? [] } : null;

/** Página de inicio según el rol, después de iniciar sesión. */
export const homeFor = (rol) => (rol === 'Admin' ? '/admin/usuarios' : rol === 'Emprendedor' ? '/emprendedor' : '/');
