// Cambios del administrador sobre las empresas de la plataforma (utils/mockCompanies): datos editados, empresas
// creadas, suspendidas y eliminadas. La empresa del panel de emprendedor usa la clave "panel" (sus datos se editan
// en SellerContext). Se guarda en el navegador hasta que exista el backend.
const STORAGE_KEY = 'todomart.companiesAdmin';
const EMPTY = { overrides: {}, created: [], suspended: {}, deleted: [] };

const load = () => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved.overrides === 'object' && Array.isArray(saved.created)) return { ...EMPTY, ...saved };
  } catch { /* sin almacenamiento o datos dañados */ }
  return EMPTY;
};

let state = load();
const listeners = new Set();
export const subscribeCompaniesAdmin = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const getCompaniesAdminState = () => state;

export function updateCompaniesAdmin(fn) {
  state = fn(state);
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* sin almacenamiento */ }
  listeners.forEach((l) => l());
}

/** Id de una empresa a partir de su nombre ("Muebles del Sur" → "muebles-del-sur"). */
export const companyId = (name) => name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** ¿La tienda (por nombre) está suspendida? Sus publicaciones no se muestran en la tienda. */
export const isSellerSuspended = (name) => {
  if (!name) return false;
  return Boolean(state.suspended[companyId(name)]);
};
export const sellerSuspension = (id) => state.suspended[id] ?? null;
