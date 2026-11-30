import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { effectiveStatus } from '../utils/quotations';
import { CRITICAL_STOCK, itemStock } from '../utils/seller';
import { getCategoryDbId, getCategoryIdByDbId } from '../utils/categoryStore';
import { useSession } from '../hooks/useSession';
import { useCategories } from './CategoriesContext';
import {
  answerQuestion as apiAnswer, createOffer, endOfferApi, getCompany, getShippingRates, listOffers, listQuestions, listReviews, listSales,
  saveCompany, saveShippingRates, updateDispatch,
} from '../services/sellerService';
import { listSellerQuotations, respondQuotation as apiRespondQuotation } from '../services/quotationService';
import { listSellerClaims, resolveSellerClaim, toSellerReturns } from '../services/claimService';
import { listAddresses } from '../services/addressService';
import { updateName } from '../services/profileService';
import { useProfile } from './ProfileContext';
import { formatRut } from '../utils/validators';
import { createPublication, deletePublication, listMyPublications, updatePublication } from '../services/publicationService';

// Fotos subidas en el formulario: la base guarda solo URLs (PUBLICACION_IMAGEN), así que viven en este navegador
const EXTRAS_KEY = 'todomart.sellerExtras';
const loadExtras = () => { try { return JSON.parse(window.localStorage.getItem(EXTRAS_KEY)) ?? {}; } catch { return {}; } };
const pickExtras = (item) => ({ images: item.images ?? [] });

// Modalidad del servicio ↔ ITEM.Caracteristicas.Modalidad (la usa F_SERVICIOS_POR_MODALIDAD)
const MODALITY_DB = { domicilio: 'Domicilio', local: 'Presencial', remoto: 'Remoto' };
const MODALITY_UI = { Domicilio: 'domicilio', Presencial: 'local', Remoto: 'remoto' };
const num = (v) => { const n = Number(String(v ?? '').replace(',', '.').replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : 0; };
// "45 x 22 x 20 cm" ↔ largo_cm, ancho_cm, alto_cm
const sizeToDb = (size) => { const [l, a, h] = (size.match(/[\d.,]+/g) ?? []).map((x) => x.replace(',', '.')); return { largo_cm: l, ancho_cm: a, alto_cm: h }; };
const sizeFromDb = (c) => (c.largo_cm || c.ancho_cm || c.alto_cm ? `${[c.largo_cm, c.ancho_cm, c.alto_cm].filter(Boolean).join(' x ')} cm` : '');
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null && String(v).trim() !== '').map(([k, v]) => [k, String(v)]));

/** PublicacionDto de la API (ítems con sus características + oferta vigente o programada) → ítem del panel de emprendedor. */
function fromApi(p, extras = {}, offer = null) {
  const isService = p.tipo === 'Servicio';
  const items = p.items ?? [];
  const c = items[0]?.caracteristicas ?? {};
  const multiple = items.length > 1;
  const base = isService
    ? { unit: c.unidad ?? '', duration: c.duracion ?? '', modality: MODALITY_UI[c.Modalidad] ?? 'domicilio' }
    : {
      sku: c.sku ?? '', size: sizeFromDb(c), weightKg: num(c.peso_kg ?? c.peso), color: c.color ?? '', material: c.material ?? '',
      minStock: c.stock_minimo ? Number(c.stock_minimo) : CRITICAL_STOCK,
      // Con más de un ítem, cada uno es una variante (ITEM + ITEM_PRODUCTO)
      variants: multiple ? items.map((it) => ({
        itemId: it.itemId, sku: it.caracteristicas.sku_variante ?? `${c.sku ?? 'VAR'}-${it.itemId}`,
        attributes: it.caracteristicas.variante ?? [it.caracteristicas.color, it.caracteristicas.talla].filter(Boolean).join(' / '),
        price: it.precio, stock: it.stock ?? 0, minStock: it.caracteristicas.stock_minimo ? Number(it.caracteristicas.stock_minimo) : CRITICAL_STOCK,
      })) : [],
      related: (p.relacionadas ?? []).map(String),
    };
  return {
    ...base, images: extras.images ?? [],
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
    offer: offer ? { id: offer.id, percent: offer.percent, price: Math.round(p.precio * (1 - offer.percent / 100)), startsAt: offer.startsAt, endsAt: offer.endsAt, endedAt: offer.endedAt } : null,
  };
}

/** Ítem del panel → cuerpo de POST/PUT /api/publicaciones (con características, variantes y relacionadas). */
function toDto(item) {
  const categoriaId = getCategoryDbId(item.category);
  if (!categoriaId) throw new Error('Elige una categoría válida.');
  const isService = item.kind === 'servicio';
  const caracteristicas = isService
    ? clean({ unidad: item.unit, duracion: item.duration, Modalidad: MODALITY_DB[item.modality] })
    : clean({
      sku: item.sku, color: item.color, material: item.material, peso_kg: item.weightKg || null,
      ...sizeToDb(item.size ?? ''), stock_minimo: item.minStock,
    });
  return {
    nombre: item.name,
    descripcion: item.description || null,
    condicion: item.condition ?? 'Nuevo',
    categoriaId,
    edadMinima: Number(item.ageRestriction ?? 0),
    precio: Math.round(Number(item.variants?.[0]?.price ?? item.price) || 0),
    stock: isService ? 0 : itemStock(item) ?? 0,
    estado: item.draft ? 'Inactivo' : 'Activo',
    caracteristicas,
    variantes: isService ? [] : (item.variants ?? []).map((v) => ({
      itemId: v.itemId ?? null, precio: Math.round(Number(v.price) || 0), stock: Number(v.stock) || 0,
      caracteristicas: clean({ sku_variante: v.sku, variante: v.attributes, stock_minimo: v.minStock }),
    })),
    relacionadas: isService ? null : (item.related ?? []).map(Number).filter(Boolean),
  };
}

const SellerContext = createContext(null);
const NO_RATES = { regions: {}, communes: [], gratisDesde: 0, kgIncluidos: 5, porKgExtra: 0 };
const EMPTY_PROFILE = {
  company: { name: '', rut: '', email: '', website: '', phones: [], stores: [], description: '', registered: false },
  owner: { name: '', run: '', email: '', phones: [], address: { street: '', number: '', region: '', commune: '' } },
};

/**
 * Panel de emprendedor, todo desde la API: catálogo (/api/publicaciones), pedidos recibidos y despacho, cotizaciones,
 * preguntas, reclamos (devoluciones), reseñas, ofertas, tarifas de despacho y datos de la empresa (/api/emprendedor/…).
 */
export function SellerProvider({ children }) {
  const session = useSession();
  const apiMode = session?.user.rol === 'Emprendedor';
  const rut = apiMode ? session.user.rut : null;
  const { trees } = useCategories(); // al cargar las categorías reales se recalculan los ids de categoría
  const { profile: me, reload: reloadMe } = useProfile();

  const [apiPubs, setApiPubs] = useState(null);
  const [extras, setExtras] = useState(loadExtras);
  const [catalogError, setCatalogError] = useState('');
  const [apiOrders, setApiOrders] = useState(null);
  const [apiQuestions, setApiQuestions] = useState(null);
  const [apiReviews, setApiReviews] = useState(null);
  const [apiQuotations, setApiQuotations] = useState(null);
  const [apiClaims, setApiClaims] = useState(null);
  const [apiOffers, setApiOffers] = useState([]);
  const [shippingRates, setRates] = useState(null);
  const [company, setCompany] = useState(null); // EmpresaDto, false si no tiene, null mientras carga
  const [ownerAddress, setOwnerAddress] = useState(null);
  const [stockUpdatedAt, setStockUpdatedAt] = useState(null);

  useEffect(() => {
    if (!rut) return undefined;
    let alive = true;
    const set = (fn) => (v) => { if (alive) fn(v); };
    listMyPublications().then((l) => { if (alive) { setApiPubs(l); setCatalogError(''); setStockUpdatedAt(new Date().toISOString()); } })
      .catch((err) => { if (alive) setCatalogError(err.message); });
    listSales().then(set(setApiOrders)).catch((err) => { if (alive) setCatalogError(err.message); });
    listQuestions().then(set(setApiQuestions)).catch(() => {});
    listReviews().then(set(setApiReviews)).catch(() => {});
    listSellerQuotations().then(set(setApiQuotations)).catch(() => {});
    listSellerClaims().then(set(setApiClaims)).catch(() => {});
    listOffers().then(set(setApiOffers)).catch(() => {});
    getShippingRates().then(set(setRates)).catch(() => {});
    getCompany().then((c) => { if (alive) setCompany(c ?? false); }).catch(() => { if (alive) setCompany(false); });
    listAddresses().then((l) => { if (alive) setOwnerAddress(l.find((a) => a.isPrincipal) ?? l[0] ?? null); }).catch(() => {});
    return () => { alive = false; };
  }, [rut]);

  useEffect(() => {
    try { window.localStorage.setItem(EXTRAS_KEY, JSON.stringify(extras)); } catch { /* ignorar */ }
  }, [extras]);

  // ---------- Catálogo ----------
  // Oferta que corresponde mostrar por publicación: la vigente o programada más reciente; si no hay, la última terminada
  const offerByPub = useMemo(() => {
    const now = new Date();
    const live = (o) => !o.endedAt && new Date(o.endsAt) > now;
    const map = {};
    for (const o of [...apiOffers].sort((a, b) => b.id - a.id)) {
      const current = map[o.publicationId];
      if (!current || (live(o) && !live(current))) map[o.publicationId] = o;
    }
    return map;
  }, [apiOffers]);

  const items = useMemo(
    () => (apiPubs ?? []).map((p) => fromApi(p, extras[p.id], offerByPub[p.id] ?? null)),
    [apiPubs, extras, offerByPub, trees], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const itemsRef = useRef(items);
  useEffect(() => { itemsRef.current = items; }, [items]);

  /** Guarda en la API y actualiza la lista. Devuelve el ítem guardado; lanza un Error con el mensaje de la API. */
  const saveItem = useCallback(async (item) => {
    const dto = toDto(item);
    const p = item.apiId ? await updatePublication(item.apiId, dto) : await createPublication(dto);
    const extra = pickExtras(item);
    setApiPubs((list) => ((list ?? []).some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? p : x)) : [p, ...(list ?? [])]));
    setExtras((e) => ({ ...e, [p.id]: extra }));
    // Oferta del formulario → OFERTA (porcentaje sobre el precio); se reemplaza solo si cambió
    const prev = item.apiId ? itemsRef.current.find((i) => i.apiId === item.apiId)?.offer : null;
    const live = (o) => o && !o.endedAt && new Date(o.endsAt) > new Date();
    const next = live(item.offer) ? item.offer : null;
    const changed = next ? !live(prev) || prev.price !== next.price || prev.endsAt !== next.endsAt : live(prev);
    if (changed) {
      if (live(prev)) await endOfferApi(prev.id);
      if (next) await createOffer({ publicationId: p.id, percent: Math.min(99, Math.max(1, Math.round((1 - next.price / p.precio) * 100))), startsAt: next.startsAt, endsAt: next.endsAt });
      setApiOffers(await listOffers());
    }
    return fromApi(p, extra);
  }, []);

  const deleteItem = useCallback(async (id) => {
    const item = itemsRef.current.find((i) => i.id === id);
    if (!item) return;
    await deletePublication(item.apiId); // baja lógica en la base
    setApiPubs((list) => (list ?? []).filter((p) => p.id !== item.apiId));
  }, []);

  const adjustStock = useCallback(async (itemId, variantSku, { stock, minStock }) => {
    const it = itemsRef.current.find((i) => i.id === itemId);
    if (!it) return;
    const next = variantSku
      ? { ...it, variants: it.variants.map((v) => (v.sku === variantSku ? { ...v, stock, minStock } : v)) }
      : { ...it, stock, minStock };
    await saveItem(next);
    setStockUpdatedAt(new Date().toISOString());
  }, [saveItem]);

  /** Crea (o reemplaza) la oferta de una publicación: { price, startsAt, endsAt } → porcentaje en la base. */
  const saveOffer = useCallback(async (itemId, offer) => {
    const it = itemsRef.current.find((i) => i.id === itemId);
    if (!it) return;
    if (it.offer && !it.offer.endedAt && new Date(it.offer.endsAt) > new Date()) await endOfferApi(it.offer.id);
    const percent = Math.min(99, Math.max(1, Math.round((1 - offer.price / it.price) * 100)));
    await createOffer({ publicationId: it.apiId, percent, startsAt: offer.startsAt, endsAt: offer.endsAt });
    setApiOffers(await listOffers());
  }, []);

  /** Termina una oferta antes de tiempo (queda en el historial como Finalizada). */
  const endOffer = useCallback(async (itemId) => {
    const it = itemsRef.current.find((i) => i.id === itemId);
    if (!it?.offer) return;
    await endOfferApi(it.offer.id);
    setApiOffers(await listOffers());
  }, []);

  // ---------- Perfil ----------
  const saveProfile = useCallback(async (profile) => {
    if (company) setCompany(await saveCompany({ nombre: profile.company.name, paginaWeb: profile.company.website || null, giro: profile.company.description || null }));
    if (me && profile.owner.name.trim() !== me.fullName) { await updateName(profile.owner.name); await reloadMe(); }
  }, [company, me, reloadMe]);

  // Perfil del panel armado con los datos de la base (empresa, usuario y su dirección principal)
  const profile = useMemo(() => {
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

  // ---------- Pedidos ----------
  const ordersRef = useRef(apiOrders);
  useEffect(() => { ordersRef.current = apiOrders; }, [apiOrders]);
  const replaceOrder = (o) => setApiOrders((list) => (list ?? []).map((x) => (x.id === o.id ? o : x)));
  /** Avanza el despacho (F_AVANZAR_DESPACHO); lanza Error con el mensaje de la base si no se puede. */
  const setOrderStatus = useCallback(async (id, status, shipping) => {
    if (status === 'Recibido') throw new Error('Un pedido no puede volver a "Recibido".');
    const current = (ordersRef.current ?? []).find((o) => o.id === id);
    const s = shipping ?? current?.shipping;
    replaceOrder(await updateDispatch(id, { estado: status, empresa: s?.carrier, codigo: s?.tracking }));
  }, []);
  const setOrderShipping = useCallback(async (id, shipping) => {
    // El seguimiento se guarda en la base al marcar Enviado; mientras tanto queda en el pedido local
    setApiOrders((list) => (list ?? []).map((o) => (o.id === id ? { ...o, shipping: { ...o.shipping, ...shipping } } : o)));
  }, []);
  /** Guarda las tarifas de despacho en TARIFA_ENVIO (las usa F_COSTO_ENVIO_ZONA al comprar). */
  const setShippingRates = useCallback(async (rates) => { setRates(await saveShippingRates(rates)); }, []);

  // ---------- Cotizaciones ----------
  /** Responde una cotización Solicitada (F_RESPONDER_COTIZACION). Devuelve false si ya no se puede; lanza Error si la base la rechaza. */
  const respondQuotation = useCallback(async (id, { text }) => {
    const current = (apiQuotations ?? []).find((q) => q.id === id);
    if (!current || effectiveStatus(current) !== 'Solicitada') return false;
    const q = await apiRespondQuotation(current.apiId, { text });
    setApiQuotations((list) => (list ?? []).map((x) => (x.id === q.id ? q : x)));
    return true;
  }, [apiQuotations]);

  // ---------- Preguntas y devoluciones ----------
  const answerQuestion = useCallback(async (id, text) => {
    const q = await apiAnswer(id, text);
    setApiQuestions((list) => (list ?? []).map((x) => (x.id === q.id ? q : x)));
  }, []);

  /** Aprueba o rechaza un producto reclamado (F_RESOLVER_ITEM_RECLAMO). decision: 'Aceptada' | 'Rechazada'. */
  const resolveReturn = useCallback(async (id, decision) => {
    const r = toSellerReturns(apiClaims ?? []).find((x) => x.id === id);
    if (!r) return;
    const updated = await resolveSellerClaim(r.claimId, r.itemId, decision === 'Aceptada');
    setApiClaims((list) => (list ?? []).map((c) => (c.apiId === updated.apiId ? updated : c)));
  }, [apiClaims]);

  const orders = useMemo(() => apiOrders ?? [], [apiOrders]);
  const questions = useMemo(() => apiQuestions ?? [], [apiQuestions]);
  const reviews = useMemo(() => apiReviews ?? [], [apiReviews]);
  const quotations = useMemo(() => apiQuotations ?? [], [apiQuotations]);
  const returns = useMemo(() => toSellerReturns(apiClaims ?? []), [apiClaims]);

  // Pendientes para los números del menú lateral
  const counts = useMemo(() => ({
    quotations: quotations.filter((q) => effectiveStatus(q) === 'Solicitada').length,
    questions: questions.filter((q) => !q.answer).length,
    returns: returns.filter((r) => r.status === 'Pendiente').length,
  }), [quotations, questions, returns]);

  const value = useMemo(() => ({
    profile: profile ?? EMPTY_PROFILE, profileReady: Boolean(profile), apiMode,
    companySuspension: company && company.estado === 'Suspendida' ? { reason: company.motivoSuspension ?? 'sin motivo' } : null,
    items, allItems: items, catalogReady: apiPubs !== null || Boolean(catalogError), orders, questions, reviews, quotations, returns, counts, catalogError, stockUpdatedAt,
    shippingRates: shippingRates ?? NO_RATES,
    saveProfile, saveItem, deleteItem, adjustStock, saveOffer, endOffer,
    setOrderStatus, setOrderShipping, setShippingRates, respondQuotation, answerQuestion, resolveReturn,
  }), [profile, company, apiMode, apiPubs, items, orders, questions, reviews, quotations, returns, counts, catalogError, stockUpdatedAt, shippingRates,
    saveProfile, saveItem, deleteItem, adjustStock, saveOffer, endOffer, setOrderStatus, setOrderShipping, setShippingRates, respondQuotation, answerQuestion, resolveReturn]);

  return <SellerContext.Provider value={value}>{children}</SellerContext.Provider>;
}

export function useSeller() {
  const ctx = useContext(SellerContext);
  if (!ctx) throw new Error('useSeller debe usarse dentro de <SellerProvider>');
  return ctx;
}
