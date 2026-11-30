import { clearSession, getToken } from './session';

/**
 * Cliente HTTP de la API REST de TodoMart (ASP.NET Core).
 * La URL base se configura en frontend/.env con VITE_API_URL (ej. http://192.168.4.24:5000).
 */
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(status, message, errors = null) {
    super(message);
    this.status = status;
    this.errors = errors; // { campo: [mensajes] } cuando la API rechaza la validación
  }
}

/** Hace la solicitud con el token de la sesión y devuelve el JSON. Lanza ApiError con el mensaje de la API. */
export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor. Revisa que la API esté encendida.');
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && auth && token) clearSession(); // token vencido o inválido
    const fieldError = data?.errores ? Object.values(data.errores).flat()[0] : null;
    throw new ApiError(res.status, fieldError || data?.mensaje || `Error ${res.status}`, data?.errores ?? null);
  }
  return data;
}

/** Arma "?a=1&b=2" omitiendo los valores vacíos. */
export const query = (params) => {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  const s = q.toString();
  return s ? `?${s}` : '';
};
