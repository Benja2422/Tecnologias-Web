import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useSeller } from '../contexts/SellerContext';
import { useAdminData } from './useAdminData';
import { companyId, getCompaniesAdminState, subscribeCompaniesAdmin, updateCompaniesAdmin } from '../utils/companiesAdmin';
import { platformCompanies } from '../utils/mockCompanies';
import { SELLER } from '../utils/seller';

const DAY = 86400000;
const stamp = (reason, note) => ({ reason, note: (note ?? '').trim(), at: new Date().toISOString() });

/** Edad en años desde "dd/mm/aaaa" (null si no hay fecha). */
export function ageFrom(birthDate, now = new Date()) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(birthDate ?? '');
  if (!m) return null;
  const [, d, mo, y] = m.map(Number);
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < mo || (now.getMonth() + 1 === mo && now.getDate() < d)) age -= 1;
  return age;
}

/**
 * Empresas y emprendedores de la plataforma para el administrador:
 * { id, source: 'panel' | 'plataforma' | 'creada', name, rut, giro, email, website, phone, description,
 *   owner: { name, run, email, birthDate }, age, stores, createdAt, suspended, publications, orders, sales90, rating, reviews, lastSale }
 * Acciones: save (crear o editar), suspend, reactivate, remove.
 */
export function useAdminCompanies() {
  const state = useSyncExternalStore(subscribeCompaniesAdmin, getCompaniesAdminState, getCompaniesAdminState);
  const { profile, saveProfile } = useSeller();
  const { orders, catalog, reviews } = useAdminData();

  const rows = useMemo(() => {
    const now = new Date();
    const c = profile?.company ?? {};
    const o = profile?.owner ?? {};
    const panel = {
      id: 'panel', source: 'panel', name: c.name || SELLER.name, rut: c.rut ?? '', giro: c.giro ?? 'Ferretería e insumos eléctricos', email: c.email ?? '',
      website: c.website || null, phone: c.phones?.[0] ?? '', description: c.description ?? '',
      owner: { name: o.name ?? '', run: o.run ?? '', email: o.email ?? '', birthDate: o.birthDate ?? '14/08/1980' }, stores: c.stores ?? [], createdAt: '2024-08-01T12:00:00.000Z',
    };
    const base = [
      panel,
      ...platformCompanies.map((x) => ({ ...x, source: 'plataforma', ...state.overrides[x.id] })),
      ...state.created.map((x) => ({ ...x, source: 'creada', ...state.overrides[x.id] })),
    ].filter((x) => !state.deleted.includes(x.id));

    return base.map((x) => {
      const own = orders.filter((r) => r.seller === x.name && !r.cancelled);
      const rev = reviews.filter((r) => r.seller === x.name);
      return {
        ...x,
        age: ageFrom(x.owner.birthDate, now),
        suspended: state.suspended[x.id] ?? null,
        publications: catalog.filter((r) => r.seller === x.name && !r.removed).length,
        orders: own.length,
        sales90: own.filter((r) => now - new Date(r.createdAt) <= 90 * DAY).reduce((s, r) => s + r.total, 0),
        lastSale: own.map((r) => r.createdAt).sort().at(-1) ?? null,
        rating: rev.length ? rev.reduce((s, r) => s + r.rating, 0) / rev.length : null,
        reviews: rev.length,
      };
    }).sort((a, b) => (a.source === 'panel' ? -1 : b.source === 'panel' ? 1 : a.name.localeCompare(b.name, 'es')));
  }, [state, profile, orders, catalog, reviews]);

  /** values: { name, rut, giro, email, website, phone, description, owner: { name, run, email, birthDate }, stores } */
  const save = useCallback((row, values) => {
    if (!row) {
      const id = companyId(values.name);
      updateCompaniesAdmin((s) => ({ ...s, created: [...s.created, { ...values, id, createdAt: new Date().toISOString() }], deleted: s.deleted.filter((d) => d !== id) }));
      return id;
    }
    if (row.source === 'panel') {
      const [, ...otherPhones] = profile.company.phones ?? [];
      saveProfile({
        ...profile,
        company: { ...profile.company, rut: values.rut, giro: values.giro, email: values.email, website: values.website ?? '', phones: [values.phone, ...otherPhones].filter(Boolean), description: values.description, stores: values.stores },
        owner: { ...profile.owner, name: values.owner.name, run: values.owner.run, email: values.owner.email, birthDate: values.owner.birthDate },
      });
    } else {
      const { name: _name, ...rest } = values; // el nombre identifica a la tienda en ventas y publicaciones: no cambia
      void _name;
      updateCompaniesAdmin((s) => ({ ...s, overrides: { ...s.overrides, [row.id]: { ...s.overrides[row.id], ...rest } } }));
    }
    return row.id;
  }, [profile, saveProfile]);

  const suspend = useCallback((row, reason, note) => updateCompaniesAdmin((s) => ({ ...s, suspended: { ...s.suspended, [row.id]: stamp(reason, note) } })), []);
  const reactivate = useCallback((row) => updateCompaniesAdmin((s) => { const suspended = { ...s.suspended }; delete suspended[row.id]; return { ...s, suspended }; }), []);
  /** Solo para empresas sin ventas ni publicaciones (lo valida la página). */
  const remove = useCallback((row) => updateCompaniesAdmin((s) => ({
    ...s, created: s.created.filter((c) => c.id !== row.id), deleted: row.source === 'plataforma' ? [...s.deleted, row.id] : s.deleted,
  })), []);

  return { rows, save, suspend, reactivate, remove };
}
