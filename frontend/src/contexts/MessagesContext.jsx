import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LIMITS } from '../utils/limits';
import { useSession } from '../hooks/useSession';
import { listMessages, markConversationRead, sendMessage as apiSend } from '../services/messageService';

export const MAX_MESSAGE_LENGTH = LIMITS.message;

// Sin proveedor, el contexto responde vacío (así los componentes no fallan en pruebas aisladas)
const MessagesContext = createContext({
  conversations: [], loading: false, error: '', unreadCount: 0, getConversation: () => null,
  sendMessage: async () => null, markRead: () => {}, startConversation: () => null,
});

const initialsOf = (name) => name.split(/\s+/).filter((w) => /^[A-Za-zÁÉÍÓÚÑáéíóúñ0-9]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
const lastAt = (c) => c.messages[c.messages.length - 1]?.at ?? '';

/** Agrupa los mensajes (MensajeDto) por la otra persona. */
function group(list) {
  const map = new Map();
  for (const m of list) {
    const c = map.get(m.otroRut) ?? { id: m.otroRut, name: m.otroNombre, initials: initialsOf(m.otroNombre), role: m.otroRol, unread: false, messages: [] };
    c.messages.push({ id: String(m.id), from: m.mio ? 'me' : 'them', text: m.contenido, at: new Date(m.fechaEnvio).toISOString(), status: m.estado });
    if (!m.mio && m.estado !== 'Leido') c.unread = true;
    map.set(m.otroRut, c);
  }
  return [...map.values()];
}

/**
 * Conversaciones desde la API (/api/mensajes, tabla MENSAJE), agrupadas por contacto (su RUT es el id de la conversación).
 * Cada una: { id, name, initials, role, unread, messages: [{ id, from: 'me' | 'them', text, at }] }, ordenadas por el último mensaje.
 */
export function MessagesProvider({ children }) {
  const session = useSession();
  const me = session?.user.rut ?? null;
  const [data, setData] = useState({ owner: null, list: [], error: '' });
  const [drafts, setDrafts] = useState([]); // conversaciones nuevas, aún sin mensajes

  useEffect(() => {
    if (!me) return undefined;
    let alive = true;
    const load = () => listMessages()
      .then((list) => { if (alive) setData({ owner: me, list, error: '' }); })
      .catch((err) => { if (alive) setData((d) => ({ ...d, owner: me, error: err.message })); });
    load();
    const timer = setInterval(load, 30000); // revisa mensajes nuevos cada 30 s
    return () => { alive = false; clearInterval(timer); };
  }, [me]);

  const mine = me && data.owner === me;
  const conversations = useMemo(() => {
    const real = mine ? group(data.list) : [];
    const pending = drafts.filter((d) => !real.some((c) => c.id === d.id));
    return [...pending, ...real.sort((a, b) => lastAt(b).localeCompare(lastAt(a)))];
  }, [mine, data.list, drafts]);
  const unreadCount = useMemo(() => conversations.filter((c) => c.unread).length, [conversations]);
  const getConversation = useCallback((id) => conversations.find((c) => c.id === id) ?? null, [conversations]);

  /** Envía un mensaje (POST /api/mensajes). Lanza Error con el mensaje de la API (p. ej. cuenta suspendida). */
  const sendMessage = useCallback(async (id, text) => {
    const clean = text.trim().slice(0, MAX_MESSAGE_LENGTH);
    if (!clean) return null;
    const m = await apiSend(id, clean);
    setData((d) => ({ ...d, list: [...d.list, m] }));
    return m;
  }, []);

  const markRead = useCallback((id) => {
    const c = conversations.find((x) => x.id === id);
    if (!c?.unread) return;
    setData((d) => ({ ...d, list: d.list.map((m) => (m.otroRut === id && !m.mio ? { ...m, estado: 'Leido' } : m)) }));
    markConversationRead(id).catch(() => {});
  }, [conversations]);

  /** Abre (o crea, si no existe) la conversación con un contacto { id: RUT, name, role } y devuelve su id. */
  const startConversation = useCallback(({ id, name, role = 'Empresa' }) => {
    setDrafts((prev) => (prev.some((c) => c.id === id) ? prev : [{ id, name, initials: initialsOf(name), role, unread: false, messages: [] }, ...prev]));
    return id;
  }, []);

  const value = useMemo(() => ({
    conversations, loading: Boolean(me) && !mine, error: mine ? data.error : '', unreadCount, getConversation, sendMessage, markRead, startConversation,
  }), [conversations, me, mine, data.error, unreadCount, getConversation, sendMessage, markRead, startConversation]);
  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>;
}

export const useMessages = () => useContext(MessagesContext);
