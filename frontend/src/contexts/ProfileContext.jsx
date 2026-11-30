import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSession } from '../hooks/useSession';
import { getProfile } from '../services/profileService';

const ProfileContext = createContext({ profile: null, phone: '', fullName: '', setProfile: () => {}, reload: async () => {} });

/** Perfil del usuario autenticado desde /api/perfil (nombre, RUT, correos y teléfonos). */
export function ProfileProvider({ children }) {
  const session = useSession();
  const run = session?.user.rut ?? null;
  const [data, setData] = useState({ run: null, profile: null });

  const reload = useCallback(async () => {
    if (!run) return;
    try { setData({ run, profile: await getProfile() }); } catch { /* sin perfil: se usan los datos de la sesión */ }
  }, [run]);

  useEffect(() => {
    if (!run) return undefined;
    let alive = true;
    getProfile().then((profile) => { if (alive) setData({ run, profile }); }).catch(() => { /* se usan los datos de la sesión */ });
    return () => { alive = false; };
  }, [run]);

  const setProfile = useCallback((profile) => setData({ run, profile }), [run]);

  const value = useMemo(() => {
    const profile = data.run === run ? data.profile : null;
    const principalPhone = profile?.phones.find((p) => p.isPrincipal) ?? profile?.phones[0];
    return {
      profile,
      fullName: profile?.fullName ?? (session ? `${session.user.nombre} ${session.user.apellido}` : ''),
      phone: principalPhone?.value ?? '',
      setProfile,
      reload,
    };
  }, [data, run, session, setProfile, reload]);
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export const useProfile = () => useContext(ProfileContext);
