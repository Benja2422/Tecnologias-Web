import { api, query } from './api';
import { getCategoryIdByDbId } from '../utils/categoryStore';

// Las fotos de la base apuntan a archivos del servidor; si no son una URL pública, se muestra el placeholder.
const imageUrl = (url) => (url && /^https?:\/\//.test(url) ? url : null);

// Colores conocidos de las características → muestra del selector
const SWATCHES = {
  negro: '#333333', blanco: '#F5F5F5', gris: '#9CA3AF', plata: '#E5E7EB', rojo: '#DC2626', azul: '#1E3A8A',
  verde: '#15803D', amarillo: '#FACC15', naranjo: '#F97316', rosado: '#F472B6', morado: '#7C3AED', cafe: '#78350F', café: '#78350F', beige: '#D6C7A1',
};
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
// Claves internas de ITEM.Caracteristicas que no se muestran al cliente
const HIDDEN = ['sku', 'sku_variante', 'stock_minimo', 'variante'];
const label = (k) => cap(k.replace(/_/g, ' ').replace(/ cm$/, ' (cm)').replace(/ kg$/, ' (kg)'));

/** ItemCatalogoDto → tarjeta (ItemCard, carrito, favoritos). */
export function toCard(p) {
  return {
    id: String(p.id),
    publicationId: p.id,
    itemId: p.itemId,
    kind: p.tipo === 'Servicio' ? 'servicio' : 'producto',
    name: p.nombre,
    price: p.precio,
    originalPrice: p.precioLista > p.precio ? p.precioLista : undefined,
    rating: Number(p.calificacion) || 0,
    reviewCount: p.resenas,
    image: imageUrl(p.imagen),
    href: `/producto/${p.id}`,
    categoryId: getCategoryIdByDbId(p.categoriaId) ?? `cat-${p.categoriaId}`,
    categoryDbId: p.categoriaId,
    keywords: '',
    seller: { id: p.vendedorRut, name: p.vendedor },
    stock: p.stock ?? undefined,
    ageRestricted: p.edadMinima > 0,
    minAge: p.edadMinima,
    createdAt: p.fecha,
    variant: null,
  };
}

/** PublicacionDetalleDto → producto de la ficha (galería, variantes, pestañas, relacionados). */
export function toProduct(d) {
  const card = toCard(d);
  const multiple = d.items.length > 1;
  const variants = multiple ? d.items.map((it, i) => {
    const c = it.caracteristicas ?? {};
    const color = c.color ?? c.Color;
    const text = c.variante ?? color ?? (c.talla ? `Talla ${c.talla}` : `Opción ${i + 1}`);
    return {
      id: String(it.itemId), itemId: it.itemId, label: text,
      swatch: SWATCHES[(color ?? '').toLowerCase()] ?? '#D1D5DB',
      stock: it.stock ?? 99, price: it.precioVigente, listPrice: it.precio > it.precioVigente ? it.precio : undefined,
    };
  }) : undefined;
  const main = d.items[0];
  return {
    ...card,
    stock: main?.stock ?? 99,
    freeShipping: false,
    condition: d.condicion,
    variants,
    images: d.imagenes.map((im, i) => ({ id: `img-${i}`, src: imageUrl(im.url), alt: im.texto ?? d.nombre })).filter((im) => im.src),
    imageLabel: d.nombre,
    description: d.descripcion ?? '',
    features: Object.entries(main?.caracteristicas ?? {}).filter(([k]) => !HIDDEN.includes(k)).map(([k, v]) => `${label(k)}: ${v}`),
    questions: d.preguntas.map((q) => ({ id: q.id, question: q.pregunta, answer: q.respuesta })),
    reviews: d.resenasLista.map((r) => ({ id: r.id, author: r.autor, date: r.fecha, rating: r.puntaje, comment: r.comentario ?? '' })),
    related: d.relacionadas.map(toCard),
  };
}

/** Catálogo público. params: { tipo: 'Producto' | 'Servicio', categoriaId (de la base), buscar, ids: [] } */
export async function listCatalog({ tipo, categoriaId, buscar, ids } = {}) {
  const list = await api(`/api/catalogo${query({ tipo, categoriaId, buscar, ids: ids?.join(',') })}`, { auth: false });
  return list.map(toCard);
}

export const getProduct = async (id) => toProduct(await api(`/api/catalogo/${id}`, { auth: false }));

export const askQuestion = (publicationId, texto) => api(`/api/catalogo/${publicationId}/preguntas`, { method: 'POST', body: { texto } });
