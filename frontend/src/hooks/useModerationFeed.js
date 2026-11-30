import { useMemo } from 'react';
import { useAdmin } from '../contexts/AdminContext';

export const OVERDUE_HOURS = 48; // umbral crítico del enunciado: consultas sin réplica del vendedor
const hoursSince = (iso, now) => (now - new Date(iso)) / 3600000;
const iso = (d) => (d ? new Date(d).toISOString() : null);
const day = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toISOString() : null);

/**
 * Todo el contenido que modera el administrador, desde la base (GET /api/admin/moderacion), con un formato común:
 * - questions: { key, id, buyer, seller, product, text, askedAt, answer, status: 'Alerta' | 'Sin responder' | 'Respondida' }
 * - conversations: { key, id, client, seller, sellerRole, messages: [{ key, id, from: 'client' | 'seller', text, at }], lastAt, waitingSince, status: 'Alerta' | 'Esperando respuesta' | 'Al día' }
 * - reviews: { key, id, buyer, seller, target, rating, comment, createdAt }
 */
export function useModerationFeed() {
  const { data } = useAdmin();
  const mod = data.moderation;

  return useMemo(() => {
    if (!mod) return { questions: [], conversations: [], reviews: [] };
    const now = new Date();

    const questions = mod.preguntas.map((q) => {
      const answer = q.respuesta ? { text: q.respuesta, at: iso(q.fechaRespuesta) } : null;
      return {
        key: `q:${q.id}`, id: String(q.id), buyer: q.cliente, seller: q.vendedor, sellerRut: q.vendedorRut, product: q.producto, text: q.texto,
        askedAt: iso(q.fecha), answer, status: answer ? 'Respondida' : hoursSince(q.fecha, now) > OVERDUE_HOURS ? 'Alerta' : 'Sin responder',
      };
    });

    // Conversación = par cliente–vendedor; el vendedor es quien vende (emprendedor o administrador)
    const threads = new Map();
    for (const m of mod.mensajes) {
      const senderSells = m.remitenteVende && !m.destinatarioVende ? true : !m.remitenteVende && m.destinatarioVende ? false : null;
      const sellerIsSender = senderSells ?? false;
      const client = sellerIsSender ? { rut: m.destinatarioRut, name: m.destinatario } : { rut: m.remitenteRut, name: m.remitente };
      const seller = sellerIsSender ? { rut: m.remitenteRut, name: m.remitente } : { rut: m.destinatarioRut, name: m.destinatario };
      const id = `${client.rut}|${seller.rut}`;
      const t = threads.get(id) ?? { id, client: client.name, seller: seller.name, sellerRut: seller.rut, sellerRole: m.rolVendedor, messages: [] };
      t.messages.push({ key: `m:${m.id}`, id: String(m.id), from: sellerIsSender ? 'seller' : 'client', text: m.contenido, at: iso(m.fecha) });
      threads.set(id, t);
    }
    const conversations = [...threads.values()].map((c) => {
      // Desde cuándo el cliente espera respuesta: primer mensaje suyo después de la última réplica del vendedor
      const lastSeller = c.messages.map((m) => m.from).lastIndexOf('seller');
      const waiting = c.messages.slice(lastSeller + 1).filter((m) => m.from === 'client');
      const waitingSince = waiting[0]?.at ?? null;
      const status = !waitingSince ? 'Al día' : hoursSince(waitingSince, now) > OVERDUE_HOURS ? 'Alerta' : 'Esperando respuesta';
      return { ...c, key: `c:${c.id}`, lastAt: c.messages.at(-1)?.at ?? '', waitingSince, status };
    });

    const reviews = mod.resenas.map((r) => ({
      key: `r:${r.id}`, id: r.id, buyer: r.cliente, seller: r.vendedor, target: r.objetivo, rating: r.puntaje, comment: r.comentario ?? '', createdAt: day(r.fecha),
    }));

    return { questions, conversations, reviews };
  }, [mod]);
}
