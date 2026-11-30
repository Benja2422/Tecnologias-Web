import { useEffect, useMemo } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Box, Typography } from '@mui/material';
import MainLayout from '../components/templates/MainLayout';
import CategoryLayout from '../components/templates/CategoryLayout';
import PageContainer from '../components/atoms/PageContainer';
import PrimaryButton from '../components/atoms/PrimaryButton';
import CategorySidebar from '../components/organisms/CategorySidebar';
import CategoryListing from '../components/organisms/CategoryListing';
import { useCart } from '../contexts/CartContext';
import { useCategories } from '../contexts/CategoriesContext';
import { useWishlist } from '../contexts/WishlistContext';
import { toCartLine } from '../utils/cart';
import { getCategory, getCategoryDbId, getCategoryPath, getCategoryType, getFirstCategoryId } from '../utils/mockCategories';
import { useApi } from '../hooks/useApi';
import { listCatalog } from '../services/catalogService';
import { DEFAULT_SORT, SORT_OPTIONS, sortItems } from '../utils/sortItems';
import { colors } from '../utils/theme';

const PAGE_SIZE = 6;

const TYPES = {
  productos: { actionLabel: 'Añadir al carrito', singular: 'producto', plural: 'productos', empty: 'Todavía no hay productos en esta categoría.' },
  servicios: { actionLabel: 'Contratar servicio', singular: 'servicio', plural: 'servicios', empty: 'Todavía no hay servicios en esta categoría.' },
};

function CategoryNotFound() {
  return (
    <MainLayout>
      <PageContainer sx={{ py: 10, textAlign: 'center' }}>
        <Typography component="h1" sx={{ fontSize: 28, fontWeight: 700, color: colors.text }}>Categoría no encontrada</Typography>
        <Typography sx={{ mt: 1.5, mb: 4, color: colors.muted }}>Es posible que la categoría ya no exista.</Typography>
        <Box sx={{ maxWidth: 280, mx: 'auto' }}>
          <PrimaryButton component={RouterLink} to="/categorias">Ver categorías</PrimaryButton>
        </Box>
      </PageContainer>
    </MainLayout>
  );
}

export default function CategoryPage() {
  const { categoryId } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { addItem } = useCart();
  const { ids: favoriteIds, toggle } = useWishlist();
  const { trees } = useCategories(); // el árbol puede cambiar desde el panel de administración

  const category = getCategory(categoryId);
  const type = getCategoryType(categoryId) ?? 'productos'; // 'productos' | 'servicios' según el árbol de la categoría
  const sort = SORT_OPTIONS.some((o) => o.id === params.get('orden')) ? params.get('orden') : DEFAULT_SORT;
  const copy = TYPES[type];

  // GET /api/catalogo?categoriaId=… (incluye las subcategorías)
  const dbId = category ? getCategoryDbId(category.id) : null;
  const { data, loading, error } = useApi(() => (dbId ? listCatalog({ categoriaId: dbId }) : Promise.resolve([])), [dbId]);
  const results = useMemo(() => sortItems(data ?? [], sort), [data, sort]);

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(Math.max(parseInt(params.get('pagina') ?? '1', 10) || 1, 1), totalPages);
  const pageItems = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => { window.scrollTo(0, 0); }, [categoryId, page]);

  // Mantiene en la URL el orden y la página (lo que está en su valor por defecto se omite)
  const updateParams = (changes) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(changes).forEach(([key, value]) => {
        if (value === null || value === undefined) next.delete(key);
        else next.set(key, value);
      });
      return next;
    });

  // Cambiar entre Productos y Servicios lleva a la primera categoría del otro árbol
  const changeType = (next) => {
    if (next !== type) navigate(`/categorias/${getFirstCategoryId(next)}`);
  };
  const changeSort = (next) => {
    console.log('[Categoría] Ordenar:', { categoryId, orden: next });
    updateParams({ orden: next === DEFAULT_SORT ? null : next, pagina: null });
  };
  const changePage = (next) => updateParams({ pagina: next === 1 ? null : String(next) });

  const getHref = (id) => `/categorias/${id}`;

  const toggleFavorite = (item) => toggle(item, item.kind);
  // Productos y servicios se agregan al carrito (el pedido los guarda como ITEM_ORDEN)
  const handleAction = (item) => addItem(toCartLine(item));

  if (!category) return <CategoryNotFound />;

  const path = getCategoryPath(category.id);
  const breadcrumb = [
    { label: 'Inicio', href: '/' },
    ...path.map((c, i) => (i === path.length - 1 ? { label: c.name } : { label: c.name, href: getHref(c.id) })),
  ];
  const total = results.length;

  return (
    <CategoryLayout
      sidebar={
        <CategorySidebar
          categories={trees[type]}
          activeId={category.id}
          activePathIds={path.map((c) => c.id)}
          type={type}
          onTypeChange={changeType}
          getHref={getHref}
        />
      }
    >
      <CategoryListing
        breadcrumb={breadcrumb}
        title={category.name}
        countLabel={`${total.toLocaleString('es-CL')} ${total === 1 ? copy.singular : copy.plural} ${total === 1 ? 'encontrado' : 'encontrados'}`}
        sortOptions={SORT_OPTIONS}
        sort={sort}
        onSortChange={changeSort}
        items={pageItems}
        total={total}
        page={page}
        pageSize={PAGE_SIZE}
        onPageChange={changePage}
        paginationLabel={copy.plural}
        actionLabel={copy.actionLabel}
        onAction={handleAction}
        favoriteIds={favoriteIds}
        onToggleFavorite={toggleFavorite}
        emptyMessage={loading ? 'Cargando…' : error ? `No se pudo cargar el catálogo: ${error}` : copy.empty}
      />
    </CategoryLayout>
  );
}
