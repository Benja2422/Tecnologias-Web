import { useCallback, useMemo } from 'react';
import { useAdmin } from '../contexts/AdminContext';
import { createAdminCompany, deleteAdminCompany, reactivateAdminCompany, suspendAdminCompany, updateAdminCompany } from '../services/adminService';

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
 * Empresas de la plataforma (GET /api/admin/empresas) con su emprendedor y sus números:
 * { id (RUT), name, rut, giro, email, website, phone, description, owner: { name, run, email, birthDate }, age, stores,
 *   createdAt, suspended, publications, orders, sales90, rating, reviews, lastSale }
 * Acciones en la base: save (crear o editar EMPRESA), suspend, reactivate, remove.
 */
export function useAdminCompanies() {
  const { data, setData, act } = useAdmin();

  const rows = useMemo(() => {
    const now = new Date();
    return (data.companies ?? []).map((x) => ({ ...x, age: ageFrom(x.owner.birthDate, now) }));
  }, [data.companies]);

  const replace = useCallback((c, oldId) => {
    if (!c) return;
    setData('companies', (list) => ((list ?? []).some((x) => x.id === (oldId ?? c.id))
      ? list.map((x) => (x.id === (oldId ?? c.id) ? c : x))
      : [...(list ?? []), c].sort((a, b) => a.name.localeCompare(b.name, 'es'))));
  }, [setData]);

  /** values: { name, rut, giro, website, owner: { run } } */
  const save = useCallback(async (row, values) => {
    const c = await act(() => (row ? updateAdminCompany(row.apiRut, values) : createAdminCompany(values)), 'companies');
    replace(c, row?.id);
    return c?.id ?? row?.id ?? null;
  }, [act, replace]);

  const suspend = useCallback(async (row, reason, note) => {
    const motivo = [reason, (note ?? '').trim()].filter(Boolean).join(': ').slice(0, 256);
    replace(await act(() => suspendAdminCompany(row.apiRut, motivo), 'companies'));
  }, [act, replace]);
  const reactivate = useCallback(async (row) => replace(await act(() => reactivateAdminCompany(row.apiRut), 'companies')), [act, replace]);
  const remove = useCallback(async (row) => {
    setData('companies', (list) => (list ?? []).filter((x) => x.id !== row.id));
    await act(() => deleteAdminCompany(row.apiRut), 'companies');
  }, [setData, act]);

  return { rows, save, suspend, reactivate, remove };
}
