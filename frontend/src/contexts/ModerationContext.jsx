import { useCallback, useMemo, useState } from 'react';
import { useAdmin } from './AdminContext';
import { deleteContent, setHidden } from '../services/adminService';
import { sendMessage } from '../services/messageService';

// Claves del contenido moderable: "q:<id>" pregunta pública, "m:<id>" mensaje privado, "r:<id>" reseña
const TYPE = { q: 'pregunta', m: 'mensaje', r: 'resena' };
const LIST = { q: 'preguntas', m: 'mensajes', r: 'resenas' };
const FLAG = { q: 'oculta', m: 'oculto', r: 'oculta' };
const split = (key) => { const i = key.indexOf(':'); return [key.slice(0, i), key.slice(i + 1)]; };

// Recordatorios enviados en esta sesión del navegador (el recordatorio en sí es un MENSAJE al vendedor)
const REMINDERS_KEY = 'todomart.reminders';
const loadReminders = () => { try { return JSON.parse(window.sessionStorage.getItem(REMINDERS_KEY)) ?? {}; } catch { return {}; } };

/**
 * Moderación del administrador sobre la base: ocultar (PREGUNTA.Oculta, MENSAJE.Oculto, CALIFICACION_*.Oculta con su
 * motivo), volver a mostrar y eliminar. El recordatorio "responde a tu cliente" se envía como mensaje al vendedor.
 * - hidden: { clave: { reason, note, at } } → contenido oculto (no se muestra a los usuarios).
 */
export function useModeration() {
  const { data, setData, act } = useAdmin();
  const [reminders, setReminders] = useState(loadReminders);
  const mod = data.moderation;

  const hidden = useMemo(() => {
    const map = {};
    if (!mod) return map;
    mod.preguntas.forEach((q) => { if (q.oculta) map[`q:${q.id}`] = { reason: q.motivo ?? 'Moderación', note: '', at: null }; });
    mod.mensajes.forEach((m) => { if (m.oculto) map[`m:${m.id}`] = { reason: m.motivo ?? 'Moderación', note: '', at: null }; });
    mod.resenas.forEach((r) => { if (r.oculta) map[`r:${r.id}`] = { reason: r.motivo ?? 'Moderación', note: '', at: null }; });
    return map;
  }, [mod]);

  const patchItem = useCallback((key, patch) => {
    const [t, id] = split(key);
    setData('moderation', (m) => (m ? { ...m, [LIST[t]]: m[LIST[t]].map((x) => (String(x.id) === id ? { ...x, ...patch } : x)) } : m));
  }, [setData]);

  const hide = useCallback((key, reason, note = '') => {
    const [t, id] = split(key);
    const motivo = [reason, note.trim()].filter(Boolean).join(': ').slice(0, 128);
    patchItem(key, { [FLAG[t]]: true, motivo });
    return act(() => setHidden(TYPE[t], id, true, motivo), 'moderation');
  }, [patchItem, act]);

  const restore = useCallback((key) => {
    const [t, id] = split(key);
    patchItem(key, { [FLAG[t]]: false, motivo: null });
    return act(() => setHidden(TYPE[t], id, false), 'moderation');
  }, [patchItem, act]);

  const remove = useCallback((key) => {
    const [t, id] = split(key);
    setData('moderation', (m) => (m ? { ...m, [LIST[t]]: m[LIST[t]].filter((x) => String(x.id) !== id) } : m));
    return act(() => deleteContent(TYPE[t], id), 'moderation');
  }, [setData, act]);

  /** Envía al vendedor un mensaje recordándole responder (pregunta "q:<id>" o conversación "c:<cliente>|<vendedor>"). */
  const remind = useCallback((key) => {
    const [t, id] = split(key);
    let to = null; let text = '';
    if (t === 'q') {
      const q = mod?.preguntas.find((x) => String(x.id) === id);
      to = q?.vendedorRut; text = `Recordatorio de TodoMart: tienes una pregunta sin responder en "${q?.producto}". Respóndela desde tu panel.`;
    } else if (t === 'c') {
      to = id.split('|')[1]; text = 'Recordatorio de TodoMart: un cliente espera tu respuesta en Mensajes.';
    }
    if (!to) return null;
    const next = { ...reminders, [key]: new Date().toISOString() };
    setReminders(next);
    try { window.sessionStorage.setItem(REMINDERS_KEY, JSON.stringify(next)); } catch { /* ignorar */ }
    return act(() => sendMessage(to, text));
  }, [mod, reminders, act]);

  return useMemo(() => {
    const isHidden = (key) => Boolean(hidden[key]);
    return { hidden, reminders, isHidden, isDeleted: () => false, isVisible: (key) => !isHidden(key), hide, restore, remove, remind };
  }, [hidden, reminders, hide, restore, remove, remind]);
}
