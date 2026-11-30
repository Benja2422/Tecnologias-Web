import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useCart } from './CartContext';
import { useAddresses } from './AddressesContext';
import { useQuotations } from './QuotationsContext';
import { useSession } from '../hooks/useSession';
import { getShippingMethod, needsShipping } from '../utils/cart';
import { quotationToLines } from '../utils/quotations';
import { createOrder, listOrders } from '../services/orderService';

const CheckoutContext = createContext({
  draft: null, orders: [], ordersLoading: false, ordersError: '', startDraft: () => {}, updateDraft: () => {},
  placeOrder: async () => null, getOrder: () => null, reloadOrders: async () => {},
});

const BUYERS = ['Cliente', 'Emprendedor'];

/**
 * Estado del checkout de un vendedor: dirección, método de envío y cotización del envío (borrador), y los pedidos
 * del usuario, que vienen de la API (/api/pedidos). Se compra de a un vendedor: el borrador guarda a cuál.
 * Si se paga una cotización aceptada, el borrador guarda su id (quotationId).
 */
export function CheckoutProvider({ children }) {
  const { items, removeSeller } = useCart();
  const { addresses } = useAddresses();
  const { getQuotation, reload: reloadQuotations } = useQuotations();
  const session = useSession();
  const buyer = session && BUYERS.includes(session.user.rol) ? session.user.rut : null;
  const [draft, setDraft] = useState(null); // { sellerId, quotationId, addressId, shippingId, quote }
  const [data, setData] = useState({ owner: null, list: [], error: '' });

  const reloadOrders = useCallback(async () => {
    try {
      const list = await listOrders();
      setData({ owner: buyer, list, error: '' });
    } catch (err) {
      setData({ owner: buyer, list: [], error: err.message });
    }
  }, [buyer]);

  useEffect(() => {
    if (!buyer) return undefined;
    let alive = true;
    listOrders()
      .then((list) => { if (alive) setData({ owner: buyer, list, error: '' }); })
      .catch((err) => { if (alive) setData({ owner: buyer, list: [], error: err.message }); });
    return () => { alive = false; };
  }, [buyer]);

  const mine = buyer && data.owner === buyer;
  const orders = useMemo(() => (mine ? data.list : []), [mine, data.list]);

  const startDraft = useCallback((sellerId, quotationId = null) => {
    const principal = addresses.find((a) => a.isPrincipal) ?? addresses[0];
    setDraft({ sellerId, quotationId, addressId: principal?.id ?? null, shippingId: 'estandar', quote: null });
  }, [addresses]);

  const updateDraft = useCallback((patch) => setDraft((d) => (d ? { ...d, ...patch } : d)), []);

  /**
   * Confirma la compra del vendedor del borrador en la API (orden, pago y despacho) y saca esas líneas del carrito.
   * payment: { method: 'tarjeta', last4, first } | { method: 'transferencia' } (nunca el número completo ni el CVV).
   * Lanza un Error con el mensaje de la API si la base rechaza la compra (stock, edad, vendedor suspendido…).
   */
  const placeOrder = useCallback(async (payment) => {
    if (!draft) return null;
    const quotation = draft.quotationId ? getQuotation(draft.quotationId) : null;
    if (draft.quotationId && (!quotation || quotation.status !== 'Aceptada' || quotation.orderId)) return null;
    const lines = quotation ? quotationToLines(quotation) : items.filter((l) => l.seller.id === draft.sellerId);
    if (lines.length === 0) return null;
    if (lines.some((l) => !l.itemId)) throw new Error('Hay productos del carrito que ya no están disponibles. Quítalos y vuelve a agregarlos.');

    const method = needsShipping(lines) ? getShippingMethod(draft.shippingId, draft.quote) : null;
    const order = await createOrder({ lines, addressId: draft.addressId, method, payment, quotationId: quotation?.apiId });

    setData((d) => ({ owner: buyer, list: [order, ...(d.owner === buyer ? d.list : [])], error: '' }));
    if (quotation) reloadQuotations();
    else removeSeller(draft.sellerId);
    setDraft(null);
    return order;
  }, [draft, items, buyer, removeSeller, getQuotation, reloadQuotations]);

  const getOrder = useCallback((id) => orders.find((o) => o.id === String(id)) ?? null, [orders]);

  const value = useMemo(() => ({
    draft, orders, ordersLoading: Boolean(buyer) && !mine, ordersError: mine ? data.error : '',
    startDraft, updateDraft, placeOrder, getOrder, reloadOrders,
  }), [draft, orders, buyer, mine, data.error, startDraft, updateDraft, placeOrder, getOrder, reloadOrders]);
  return <CheckoutContext.Provider value={value}>{children}</CheckoutContext.Provider>;
}

export const useCheckout = () => useContext(CheckoutContext);
