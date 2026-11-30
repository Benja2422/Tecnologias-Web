// Árbol de categorías vigente. Se llena con GET /api/categorias (ver contexts/CategoriesContext y services/categoryService);
// mientras carga se usa la última copia guardada en el navegador.
// Cada categoría puede tener `children` a cualquier profundidad (categoría padre → subcategorías).
// El `id` es único en todo el árbol y se usa en la URL: /categorias/:categoryId.

// Nombres "amigables" para la URL de las categorías del enunciado (no son datos: la base define el árbol).
// 2. Productos
export const productCategories = [
  {
    id: 'tecnologia',
    name: 'Tecnología',
    children: [
      { id: 'computacion', name: 'Computación' },
      { id: 'audio-y-musica', name: 'Audio y Música' },
      { id: 'juegos-y-consolas', name: 'Juegos y consolas' },
      { id: 'electronica-y-television', name: 'Electrónica y Televisión' },
      { id: 'otros-tecnologia', name: 'Otros' },
    ],
  },
  { id: 'celulares', name: 'Celulares' },
  { id: 'hogar', name: 'Hogar y Cocina' },
  { id: 'alimentacion', name: 'Alimentación' },
  { id: 'accesorios-para-vehiculos', name: 'Accesorios para vehículos' },
  { id: 'libros-e-instrumentos-musicales', name: 'Libros e instrumentos musicales' },
  { id: 'ropa-moda-y-calzado', name: 'Ropa, moda y calzado' },
  { id: 'juguetes-y-ninos', name: 'Juguetes y Niños' },
  { id: 'utiles-y-libreria', name: 'Útiles y librería' },
  { id: 'otros', name: 'Otros' },
];

// 1. Servicios (los ids se generan a partir del nombre; ver `withIds`)
const serviceNames = [
  ['Computación y Tecnología'],
  ['Servicios domésticos', [
    ['Aseo'],
    ['Trabajo de jardín'],
    ['Limpieza de combustión y reparaciones menores'],
    ['Cuidado de adultos'],
    ['Cuidado de niños'],
    ['Otros servicios domésticos'],
  ]],
  ['Servicios profesionales', [
    ['Computación'], // creación de páginas web, diseño, publicidad
    ['Abogados'],
    ['Contadores y Auditores'],
    ['Arquitecto'],
    ['Psicólogos'],
    ['Servicio de salud', [['Médico'], ['Dentista'], ['Enfermería'], ['Kinesiología'], ['Otros']]],
    ['Servicios educativos', [['Clases particulares'], ['Fonoaudiología'], ['Terapeuta Ocupacional'], ['Otros']]],
    ['Veterinarios'],
    ['Otros'],
  ]],
  ['Vehículos'], // reparación, pintura, compra venta, mecánica general, otros
  ['Confección de ropa y vestuario'],
  ['Servicio de banquetería, repostería y alimentación en general'],
  ['Otros'],
];

const slug = (text) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const withIds = (entries, parentId = 'serv') =>
  entries.map(([name, children]) => {
    const id = `${parentId}-${slug(name)}`;
    return { id, name, ...(children && { children: withIds(children, id) }) };
  });

export const serviceCategories = withIds(serviceNames);

const DEFAULT_TREES = { productos: [], servicios: [] };
const STORAGE_KEY = 'todomart.categories';

// Árbol vigente (copia de la API guardada en el navegador para la próxima carga).
const isTree = (nodes) => Array.isArray(nodes) && nodes.every((n) => n && typeof n.id === 'string' && typeof n.name === 'string' && (n.children === undefined || isTree(n.children)));
const loadTrees = () => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    if (saved && isTree(saved.productos) && isTree(saved.servicios)) return saved;
  } catch { /* sin almacenamiento o datos dañados: árbol vacío hasta que responda la API */ }
  return DEFAULT_TREES;
};

export let categoryTrees = loadTrees();

const index = new Map();
const byDbId = new Map(); // id de la base (CATEGORIA.Categoria_ID) → id del árbol
const walk = (nodes, type, path = []) =>
  nodes.forEach((category) => {
    const nodePath = [...path, category];
    index.set(category.id, { category, path: nodePath, type });
    if (category.dbId != null) byDbId.set(category.dbId, category.id);
    if (category.children) walk(category.children, type, nodePath);
  });
const rebuildIndex = () => {
  index.clear();
  byDbId.clear();
  Object.entries(categoryTrees).forEach(([type, nodes]) => walk(nodes, type));
};
rebuildIndex();

const listeners = new Set();
/** Para useSyncExternalStore (ver contexts/CategoriesContext). */
export const subscribeCategories = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const getCategoryTrees = () => categoryTrees;
export const getDefaultCategoryTrees = () => DEFAULT_TREES;

/** Reemplaza el árbol completo ({ productos, servicios }), lo guarda y avisa a las vistas suscritas. */
export function setCategoryTrees(next) {
  categoryTrees = next;
  rebuildIndex();
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* sin almacenamiento */ }
  listeners.forEach((fn) => fn());
}

export const getCategory = (id) => index.get(id)?.category ?? null;

/** 'productos' o 'servicios', según el árbol al que pertenece la categoría. */
export const getCategoryType = (id) => index.get(id)?.type ?? null;

/** Ruta desde la raíz hasta la categoría: [Tecnología, Computación]. */
export const getCategoryPath = (id) => index.get(id)?.path ?? [];

/** La categoría y todas sus descendientes (para listar una categoría padre completa). */
export const getCategoryScopeIds = (id) => {
  const collect = (category) => [category.id, ...(category.children ?? []).flatMap(collect)];
  const category = getCategory(id);
  return category ? collect(category) : [];
};

/** Primera categoría de cada árbol: destino al cambiar entre Productos y Servicios. */
export const getFirstCategoryId = (type) => categoryTrees[type]?.[0]?.id ?? null;

/** Id en la base de datos (CATEGORIA.Categoria_ID) de una categoría del árbol, o null si no viene de la API. */
export const getCategoryDbId = (id) => index.get(id)?.category.dbId ?? null;

/** Id del árbol a partir del id de la base (para mostrar las publicaciones que vienen de la API). */
export const getCategoryIdByDbId = (dbId) => byDbId.get(dbId) ?? null;
