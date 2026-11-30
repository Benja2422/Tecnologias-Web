import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSession } from '../hooks/useSession';
import { createQuotation, decideQuotation, listMyQuotations } from '../services/quotationService';
import { effectiveStatus } from '../utils/quotations';

// Sin proveedor, el contexto responde vacío (así los componentes no fallan en pruebas aisladas)
const QuotationsContext = createContext({
  quotations: [], loading: false, error: '', pendingDecisionCount: 0, getQuotation: () => null,
  requestQuotation: async () => null, acceptQuotation: async () => false, rejectQuotation: async () => false, reload: async () => {},
});

const BUYERS = ['Cliente', 'Emprendedor'];

/**
 * Cotizaciones del cliente, desde la API (/api/cotizaciones). Cada una: { id: 'COT-01001', apiId, createdAt, updatedAt,
 * expiresAt, seller, status, items, message, reply, respondedAt, decidedAt, orderId }. La base controla la vigencia
 * (15 días), los estados y la eliminación a los 45 días.
 */
export function QuotationsProvider({ children }) {
  const session = useSession();
  const buyer = session && BUYERS.includes(session.user.rol) ? session.user.rut : null;
  const [data, setData] = useState({ owner: null, list: [], error: '' });

  useEffect(() => {
    if (!buyer) return undefined;
    let alive = true;
    listMyQuotations()
      .then((list) => { if (alive) setData({ owner: buyer, list, error: '' }); })
      .catch((err) => { if (alive) setData({ owner: buyer, list: [], error: err.message }); });
    return () => { alive = false; };
  }, [buyer]);

  const reload = useCallback(async () => {
    if (!buyer) return;
    try { setData({ owner: buyer, list: await listMyQuotations(), error: '' }); } catch (err) { setData((d) => ({ ...d, error: err.message })); }
  }, [buyer]);

  const mine = buyer && data.owner === buyer;
  const quotations = useMemo(() => (mine ? data.list : []), [mine, data.list]);

  // Respondidas que esperan una decisión del cliente (es el número del menú lateral)
  const pendingDecisionCount = useMemo(() => {
    const now = new Date();
    return quotations.filter((q) => effectiveStatus(q, now) === 'Respondida').length;
  }, [quotations]);

  const getQuotation = useCallback((id) => quotations.find((q) => q.id === id) ?? null, [quotations]);
  const replace = (q) => setData((d) => ({ ...d, list: d.list.some((x) => x.id === q.id) ? d.list.map((x) => (x.id === q.id ? q : x)) : [q, ...d.list] }));

  /**
   * Solicita una cotización. items: [{ itemId, quantity, … }] (solo productos de un vendedor).
   * Devuelve la cotización creada; lanza Error con el mensaje de la API si la base la rechaza.
   */
  const requestQuotation = useCallback(async ({ items, message = '' }) => {
    const lines = items.filter((l) => l.quantity > 0);
    if (lines.length === 0) return null;
    if (lines.some((l) => !l.itemId)) throw new Error('Hay productos que ya no están disponibles para cotizar.');
    const created = await createQuotation({ items: lines, message: message.trim() });
    replace(created);
    return created;
  }, []);

  const decide = useCallback(async (id, accept) => {
    const q = data.list.find((x) => x.id === id);
    if (!q || effectiveStatus(q) !== 'Respondida') return false;
    replace(await decideQuotation(q.apiId, accept));
    return true;
  }, [data.list]);
  const acceptQuotation = useCallback((id) => decide(id, true), [decide]);
  const rejectQuotation = useCallback((id) => decide(id, false), [decide]);

  const value = useMemo(() => ({
    quotations, loading: Boolean(buyer) && !mine, error: mine ? data.error : '', pendingDecisionCount,
    getQuotation, requestQuotation, acceptQuotation, rejectQuotation, reload,
  }), [quotations, buyer, mine, data.error, pendingDecisionCount, getQuotation, requestQuotation, acceptQuotation, rejectQuotation, reload]);
  return <QuotationsContext.Provider value={value}>{children}</QuotationsContext.Provider>;
}

export const useQuotations = () => useContext(QuotationsContext);
