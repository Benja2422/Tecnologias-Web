import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { initialItems, initialOrders, initialProfile, initialQuestions, initialQuotations, initialReturns, initialReviews, initialShippingRates, initialStockUpdatedAt } from '../utils/mockSeller';
import { effectiveStatus, isPurged } from '../utils/quotations';
import { CRITICAL_STOCK, LEGACY_CATEGORY, LEGACY_ORDER_STATUS, itemStock, migrateShippingRates } from '../utils/seller';
import { getCategoryDbId, getCategoryIdByDbId } from '../utils/mockCategories';
import { useSession } from '../hooks/useSession';
import { useCategories } from './CategoriesContext';
import { answerQuestion as apiAnswer, getCompany, listQuestions, listReviews, listSales, saveCompany, updateDispatch } from '../services/sellerService';
import { listAddresses } from '../services/addressService';
import { updateName } from '../services/profileService';
import { useProfile } from './ProfileContext';
import { formatRut } from '../utils/validators';
import { createPublication, deletePublication, listMyPublications, updatePublication } from '../services/publicationService';

const STORAGE_KEY = 'todomart.seller';
// Datos del formulario que la base todavía no guarda (SKU, fotos, variantes, oferta…), por id de publicación
const EXTRAS_KEY = 'todomart.sellerExtras';
const loadExtras = () => { try { return JSON.parse(window.localStorage.getItem(EXTRAS_KEY)) ?? {}; } catch { return {}; } };

// Campos que vienen de la API (PUBLICACION + su ítem principal); el resto del ítem son "extras"
const API_FIELDS = ['id', 'apiId', 'kind', 'name', 'description', 'category', 'price', 'stock', 'ageRestriction', 'condition', 'draft', 'suspended', 'retired', 'updatedAt'];
const pickExtras = (item) => Object.fromEntries(Object.entries(item).filter(([k]) => !API_FIELDS.includes(k)));

/** PublicacionDto de la API → ítem del panel de emprendedor. */
function fromApi(p, extras = {}) {
  const isService = p.tipo === 'Servicio';
  const defaults = isService
    ? { unit: 'Por visita', duration: '', modality: 'domicilio' }
    : { sku: '', size: '', weightKg: 0, color: '', material: '', minStock: CRITICAL_STOCK, variants: [], related: [] };
  return {
    ...defaults, images: [], offer: null, ...extras,
    id: String(p.id),
    apiId: p.id,
    kind: isService ? 'servicio' : 'producto',
    name: p.nombre,
    description: p.descripcion ?? '',
    category: getCategoryIdByDbId(p.categoriaId) ?? `cat-${p.categoriaId}`,
    price: p.precio,
    stock: p.stock ?? 0,
    ageRestriction: p.edadMinima,
    condition: p.condicion,
    draft: p.estado === 'Inactivo',
    suspended: p.estado === 'Suspendido' ? { reason: p.motivoModeracion ?? 'Moderación', at: null } : null,
    updatedAt: p.fecha,
  };
}

/** Ítem del panel → cuerpo de POST/PUT /api/publicaciones. */
function toDto(item) {
  const categoriaId = getCategoryDbId(item.category);
  if (!categoriaId) throw new Error('Elige una categoría válida.');
  return {
    nombre: item.name,
    descripcion: item.description || null,
    condicion: item.condition ?? 'Nuevo',
    categoriaId,
    edadMinima: Number(item.ageRestriction ?? 0),
    precio: Math.round(Number(item.price) || 0),
    stock: item.kind === 'servicio' ? 0 : itemStock(item) ?? 0,
    estado: item.draft ? 'Inactivo' : 'Activo',
  };
}
const SellerContext = createContext(null);

const SEED = {
  profile: initialProfile, items: initialItems, orders: initialOrders, quotations: initialQuotations, questions: initialQuestions,
  returns: initialReturns, reviews: initialReviews, shippingRates: initialShippingRates, stockUpdatedAt: initialStockUpdatedAt,
};

const load = () => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.items)) {
      // Datos guardados con versiones anteriores: nombres de estado y tarifas antiguas
      return {
        ...SEED, ...saved,
        items: saved.items.map((it) => (LEGACY_CATEGORY[it.category] ? { ...it, category: LEGACY_CATEGORY[it.category] } : it)),
        orders: (saved.orders ?? SEED.orders).map((o) => ({ ...o, status: LEGACY_ORDER_STATUS[o.status] ?? o.status })),
        shippingRates: migrateShippingRates(saved.shippingRates),
      };
    }
  } catch { /* sin almacenamiento o datos dañados: se usan los datos de ejemplo */ }
  return SEED;
};

// Las imágenes recién subidas viven solo en esta sesión (blob:); se guarda su nombre, no el archivo
const forStorage = (state) => ({
  ...state,
  items: state.items.map((it) => ({ ...it, images: (it.images ?? []).map((img) => (img.src?.startsWith('blob:') ? { name: img.name, src: null } : img)) })),
});

/**
 * Estado del panel de emprendedor: perfil y tienda, catálogo (productos y servicios con variantes, stock y ofertas), pedidos
 * recibidos, cotizaciones recibidas, preguntas, devoluciones, calificaciones y tarifas de despacho.
 * Los ítems dados de baja quedan con `retired` (no se borran: las ventas anteriores los referencian) y no se exponen en `items`.
 * Se guarda en localStorage (solo una comodidad).
 * Con la sesión de un emprendedor, el catálogo (crear, editar, ajustar stock y eliminar) se lee y guarda en la API
 * (/api/publicaciones); pedidos, cotizaciones y demás secciones siguen con datos de ejemplo.
 */
export function SellerProvider({ children }) {
  const [state, setState] = useState(load);
  const session = useSession();
  const apiMode = session?.user.rol === 'Emprendedor';
  const { trees } = useCategories(); // al cargar las categorías reales se recalculan los ids de categoría
  const [apiPubs, setApiPubs] = useState(null);
  const [extras, setExtras] = useState(loadExtras);
  const [catalogError, setCatalogError] = useState('');

  useEffect(() => {
    if (!apiMode) return undefined;
    let alive = true;
    listMyPublications()
      .then((list) => { if (alive) { setApiPubs(list); setCatalogError(''); } })
      .catch((err) => { if (alive) setCatalogError(err.message); });
    return () => { alive = false; };
  }, [apiMode, session?.user.rut]);

  // Pedidos recibidos, preguntas y reseñas desde la base
  const [apiOrders, setApiOrders] = useState(null);
  const [apiQuestions, setApiQuestions] = useState(null);
  const [apiReviews, setApiReviews] = useState(null);
  const [company, setCompany] = useState(null); // EmpresaDto, false si no tiene, null mientras carga
  const [ownerAddress, setOwnerAddress] = useState(null);
  const { profile: me, reload: reloadMe } = useProfile();
  useEffect(() => {
    if (!apiMode) return undefined;
    let alive = true;
    listSales().then((l) => { if (alive) setApiOrders(l); }).catch((err) => { if (alive) setCatalogError(err.message); });
    listQuestions().then((l) => { if (alive) setApiQuestions(l); }).catch(() => {});
    listReviews().then((l) => { if (alive) setApiReviews(l); }).catch(() => {});
    getCompany().then((c) => { if (alive) setCompany(c ?? false); }).catch(() => { if (alive) setCompany(false); });
    listAddresses().then((l) => { if (alive) setOwnerAddress(l.find((a) => a.isPrincipal) ?? l[0] ?? null); }).catch(() => {});
    return () => { alive = false; };
  }, [apiMode, session?.user.rut]);

  useEffect(() => {
    try { window.localStorage.setItem(EXTRAS_KEY, JSON.stringify(extras)); } catch { /* ignorar */ }
  }, [extras]);

  const apiItems = useMemo(
    () => (apiPubs ?? []).map((p) => fromApi(p, extras[p.id])),
    [apiPubs, extras, trees], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const apiItemsRef = useRef(apiItems);
  useEffect(() => { apiItemsRef.current = apiItems; }, [apiItems]);

  /** Guarda en la API y actualiza la lista. Devuelve el ítem guardado; lanza un Error con el mensaje de la API. */
  const persistItem = useCallback(async (item) => {
    const dto = toDto(item);
    const p = item.apiId ? await updatePublication(item.apiId, dto) : await createPublication(dto);
    const extra = pickExtras(item);
    setApiPubs((list) => ((list ?? []).some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [p, ...(list ?? [])]));
    setExtras((e) => ({ ...e, [p.id]: extra }));
    return fromApi(p, extra);
  }, []);
  const apiOrdersRef = useRef(apiOrders);
  useEffect(() => { apiOrdersRef.current = apiOrders; }, [apiOrders]);
  const stateRef = useRef(state); // estado más reciente, para validar antes de cambiar
  stateRef.current = state;

  useEffect(() => {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(forStorage(state))); } catch { /* ignorar */ }
  }, [state]);

  const patch = useCallback((key, fn) => setState((s) => ({ ...s, [key]: fn(s[key]) })), []);

  // ---------- Catálogo ----------
  /** Crea o actualiza un ítem (si no trae id, se crea). Devuelve el ítem guardado. */
  const saveLocalItem = useCallback((item) => {
    const saved = { ...item, id: item.id ?? `${item.kind === 'servicio' ? 's' : 'p'}-${Date.now().toString(36)}`, updatedAt: new Date().toISOString() };
    setState((s) => ({
      ...s,
      items: s.items.some((i) => i.id === saved.id) ? s.items.map((i) => (i.id === saved.id ? saved : i)) : [saved, ...s.items],
      stockUpdatedAt: saved.updatedAt,
    }));
    return saved;
  }, [patch]);

  /** Retira un ítem del catálogo (baja lógica): deja de mostrarse, pero se conserva para el historial de ventas. */
  const deleteLocalItem = useCallback((id) => {
    const at = new Date().toISOString();
    patch('items', (items) => items.map((i) => {
      if (i.id === id) return { ...i, retired: true, retiredAt: at, offer: i.offer ? { ...i.offer, endedAt: i.offer.endedAt ?? at } : null };
      return i.related?.includes(id) ? { ...i, related: i.related.filter((r) => r !== id) } : i;
    }));
  }, [patch]);

  // ---------- Perfil ----------
  /** Guarda el perfil del emprendedor y su empresa ({ company, owner }). No se puede eliminar. */
  const saveProfile = useCallback(async (profile) => {
    if (!apiMode) { setState((s) => ({ ...s, profile: { ...profile, updatedAt: new Date().toISOString() } })); return; }
    if (company) setCompany(await saveCompany({ nombre: profile.company.name, paginaWeb: profile.company.website || null, giro: profile.company.description || null }));
    if (me && profile.owner.name.trim() !== me.fullName) { await updateName(profile.owner.name); await reloadMe(); }
  }, [apiMode, company, me, reloadMe]);

  // Perfil del panel armado con los datos de la base (empresa, usuario y su dirección principal)
  const apiProfile = useMemo(() => {
    if (!apiMode || !me || company === null) return null;
    const email = (me.emails.find((e) => e.isPrincipal) ?? me.emails[0])?.value ?? '';
    const phones = me.phones.map((p) => p.value);
    const a = ownerAddress;
    return {
      company: {
        name: company ? company.nombre : me.fullName, rut: formatRut(company ? company.rut : me.run), email,
        website: company?.paginaWeb ?? '', phones, stores: [], description: company?.giro ?? '', registered: Boolean(company),
      },
      owner: {
        name: me.fullName, run: formatRut(me.run), email, phones,
        address: a ? { street: a.street, number: a.number, region: a.region, commune: a.commune } : { street: '', number: '', region: '', commune: '' },
      },
    };
  }, [apiMode, me, company, ownerAddress]);

  /** Ajusta el stock (y el mínimo) de un producto o de una de sus variantes. */
  const adjustLocalStock = useCallback((itemId, variantSku, { stock, minStock }) => {
    setState((s) => ({
      ...s,
      stockUpdatedAt: new Date().toISOString(),
      items: s.items.map((it) => {
        if (it.id !== itemId) return it;
        if (!variantSku) return { ...it, stock, minStock };
        return { ...it, variants: it.variants.map((v) => (v.sku === variantSku ? { ...v, stock, minStock } : v)) };
      }),
    }));
  }, []);

  /** Crea o cambia la oferta de un ítem: { price, startsAt, endsAt }. */
  // Con la API, la oferta se guarda junto a los extras de la publicación (la base aún no la recibe por la API)
  const saveOffer = useCallback((itemId, offer) => {
    if (apiMode) { setExtras((e) => ({ ...e, [itemId]: { ...e[itemId], offer: { ...offer, endedAt: null } } })); return; }
    patch('items', (items) => items.map((it) => (it.id === itemId ? { ...it, offer: { ...offer, endedAt: null } } : it)));
  }, [patch, apiMode]);

  /** Termina una oferta antes de tiempo (queda en el historial como Finalizada). */
  const endOffer = useCallback((itemId) => {
    const at = new Date().toISOString();
    if (apiMode) { setExtras((e) => (e[itemId]?.offer ? { ...e, [itemId]: { ...e[itemId], offer: { ...e[itemId].offer, endedAt: at } } } : e)); return; }
    patch('items', (items) => items.map((it) => (it.id === itemId && it.offer ? { ...it, offer: { ...it.offer, endedAt: at } } : it)));
  }, [patch, apiMode]);

  // ---------- Pedidos ----------
  const replaceOrder = (o) => setApiOrders((list) => (list ?? []).map((x) => (x.id === o.id ? o : x)));
  /** Con la API avanza el despacho (F_AVANZAR_DESPACHO); lanza Error con el mensaje de la base si no se puede. */
  const setOrderStatus = useCallback(async (id, status, shipping) => {
    if (!apiMode) { patch('orders', (orders) => orders.map((o) => (o.id === id ? { ...o, status } : o))); return; }
    if (status === 'Recibido') throw new Error('Un pedido no puede volver a "Recibido".');
    const current = (apiOrdersRef.current ?? []).find((o) => o.id === id);
    const s = shipping ?? current?.shipping;
    replaceOrder(await updateDispatch(id, { estado: status, empresa: s?.carrier, codigo: s?.tracking }));
  }, [patch, apiMode]);
  const setOrderShipping = useCallback(async (id, shipping) => {
    if (!apiMode) { patch('orders', (orders) => orders.map((o) => (o.id === id ? { ...o, shipping } : o))); return; }
    // El seguimiento se guarda en la base al marcar Enviado; mientras tanto queda en el pedido local
    setApiOrders((list) => (list ?? []).map((o) => (o.id === id ? { ...o, shipping: { ...o.shipping, ...shipping } } : o)));
  }, [patch, apiMode]);
  /** El administrador anula un pedido (cancelled: { reason, note, at }) o deshace la anulación (null). */
  const cancelOrder = useCallback((id, cancelled) => patch('orders', (orders) => orders.map((o) => (o.id === id ? { ...o, cancelled } : o))), [patch]);
  const setShippingRates = useCallback((rates) => setState((s) => ({ ...s, shippingRates: rates })), []);

  // ---------- Cotizaciones ----------
  /** El vendedor responde una cotización Solicitada y vigente. reply: { text, attachment } */
  const respondQuotation = useCallback((id, { text, attachment }) => {
    const current = stateRef.current.quotations.find((q) => q.id === id);
    if (!current || effectiveStatus(current) !== 'Solicitada') return false;
    const reply = { text, attachment: attachment ?? null, at: new Date().toISOString() };
    patch('quotations', (list) => list.map((q) => (q.id === id ? { ...q, status: 'Respondida', reply } : q)));
    return true;
  }, [patch]);

  /** Administración: cambia datos de una cotización, la elimina o elimina las que cumplieron 45 días (devuelve cuántas). */
  const updateQuotation = useCallback((id, changes) => patch('quotations', (list) => list.map((q) => (q.id === id ? { ...q, ...changes } : q))), [patch]);
  const deleteQuotation = useCallback((id) => patch('quotations', (list) => list.filter((q) => q.id !== id)), [patch]);
  const purgeQuotations = useCallback(() => {
    const now = new Date();
    const count = stateRef.current.quotations.filter((q) => isPurged(q, now)).length;
    if (count) patch('quotations', (list) => list.filter((q) => !isPurged(q, now)));
    return count;
  }, [patch]);

  // ---------- Preguntas y devoluciones ----------
  const answerQuestion = useCallback(async (id, text) => {
    if (apiMode) {
      const q = await apiAnswer(id, text);
      setApiQuestions((list) => (list ?? []).map((x) => (x.id === q.id ? q : x)));
      return;
    }
    patch('questions', (list) => list.map((q) => (q.id === id && !q.answer ? { ...q, answer: { text, at: new Date().toISOString() } } : q)));
  }, [patch, apiMode]);

  /** decision: 'Aceptada' | 'Rechazada' */
  const resolveReturn = useCallback((id, decision, comment) => {
    patch('returns', (list) => list.map((r) => (r.id === id && r.status === 'Pendiente' ? { ...r, status: decision, resolution: { comment, at: new Date().toISOString() } } : r)));
  }, [patch]);

  // Pendientes para los números del menú lateral
  const orders = apiMode ? (apiOrders ?? []) : state.orders;
  const questions = apiMode ? (apiQuestions ?? []) : state.questions;
  const reviews = apiMode ? (apiReviews ?? []) : state.reviews;
  const counts = useMemo(() => ({
    quotations: state.quotations.filter((q) => effectiveStatus(q) === 'Solicitada').length,
    questions: questions.filter((q) => !q.answer).length,
    returns: state.returns.filter((r) => r.status === 'Pendiente').length,
  }), [state.quotations, questions, state.returns]);

  // Las cotizaciones que cumplieron 45 días ya no se muestran (la limpieza las elimina)
  const visibleQuotations = useMemo(() => state.quotations.filter((q) => !isPurged(q)), [state.quotations]);

  // Catálogo: API con sesión de emprendedor (async), datos locales en otro caso
  const saveItem = useCallback((item) => (apiMode ? persistItem(item) : saveLocalItem(item)), [apiMode, persistItem, saveLocalItem]);

  const deleteItem = useCallback(async (id) => {
    if (!apiMode) return deleteLocalItem(id);
    const item = apiItemsRef.current.find((i) => i.id === id);
    if (!item) return undefined;
    await deletePublication(item.apiId); // baja lógica en la base
    setApiPubs((list) => (list ?? []).filter((p) => p.id !== item.apiId));
    return undefined;
  }, [apiMode, deleteLocalItem]);

  const adjustStock = useCallback(async (itemId, variantSku, { stock, minStock }) => {
    if (!apiMode) return adjustLocalStock(itemId, variantSku, { stock, minStock });
    const it = apiItemsRef.current.find((i) => i.id === itemId);
    if (!it) return undefined;
    const next = variantSku
      ? { ...it, variants: it.variants.map((v) => (v.sku === variantSku ? { ...v, stock, minStock } : v)) }
      : { ...it, stock, minStock };
    await persistItem(next);
    setState((s) => ({ ...s, stockUpdatedAt: new Date().toISOString() }));
    return undefined;
  }, [apiMode, adjustLocalStock, persistItem]);

  // Catálogo vigente (sin los ítems dados de baja)
  const localItems = useMemo(() => state.items.filter((i) => !i.retired), [state.items]);
  const items = apiMode ? apiItems : localItems;
  const allItems = apiMode ? apiItems : state.items;

  const value = useMemo(() => ({
    ...state, profile: apiMode ? (apiProfile ?? state.profile) : state.profile, profileReady: !apiMode || Boolean(apiProfile),
    items, allItems, orders, questions, reviews, counts, catalogError, apiMode,
    quotations: visibleQuotations, allQuotations: state.quotations, updateQuotation, deleteQuotation, purgeQuotations,
    saveProfile, saveItem, deleteItem, adjustStock, saveOffer, endOffer,
    setOrderStatus, setOrderShipping, setShippingRates, cancelOrder,
    respondQuotation, answerQuestion, resolveReturn,
  }), [state, apiProfile, items, allItems, orders, questions, reviews, catalogError, apiMode, counts, saveProfile, saveItem, deleteItem, adjustStock, saveOffer, endOffer, setOrderStatus, setOrderShipping, setShippingRates, cancelOrder, respondQuotation, answerQuestion, resolveReturn, visibleQuotations, updateQuotation, deleteQuotation, purgeQuotations]);

  return <SellerContext.Provider value={value}>{children}</SellerContext.Provider>;
}

export function useSeller() {
  const ctx = useContext(SellerContext);
  if (!ctx) throw new Error('useSeller debe usarse dentro de <SellerProvider>');
  return ctx;
}
