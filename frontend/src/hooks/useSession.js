import { useSyncExternalStore } from 'react';
import { getSession, subscribeSession } from '../services/session';

/** Sesión actual ({ token, expiraEn, user: { rut, nombre, apellido, rol } }) o null. */
export const useSession = () => useSyncExternalStore(subscribeSession, getSession, getSession);
