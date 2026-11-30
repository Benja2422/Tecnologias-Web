import { api } from './api';

/** Mensajes del usuario (MensajeDto, tabla MENSAJE). */
export const listMessages = () => api('/api/mensajes');
export const sendMessage = (to, text) => api('/api/mensajes', { method: 'POST', body: { destinatario: to, contenido: text } });
export const markConversationRead = (rut) => api(`/api/mensajes/${encodeURIComponent(rut)}/leidos`, { method: 'PUT' });
export const getContact = (rut) => api(`/api/mensajes/contactos/${encodeURIComponent(rut)}`);
