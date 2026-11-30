import { useMemo } from 'react';
import { Alert } from '@mui/material';
import MainLayout from '../components/templates/MainLayout';
import PageContainer from '../components/atoms/PageContainer';
import HeroBanner from '../components/organisms/HeroBanner';
import ItemSection from '../components/organisms/ItemSection';
import { useCart } from '../contexts/CartContext';
import { useWishlist } from '../contexts/WishlistContext';
import { useApi } from '../hooks/useApi';
import { listCatalog } from '../services/catalogService';
import { toCartLine } from '../utils/cart';

const FEATURED = 8;
// Destacados: mejor calificados (con más reseñas como desempate)
const best = (list, kind) => list
  .filter((i) => i.kind === kind)
  .sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount)
  .slice(0, FEATURED);

/** Inicio: productos y servicios destacados desde GET /api/catalogo. */
export default function CatalogPage() {
  const { addItem } = useCart();
  const { ids: favoriteIds, toggle } = useWishlist();
  const { data, error } = useApi(() => listCatalog(), []);
  const featuredProducts = useMemo(() => best(data ?? [], 'producto'), [data]);
  const featuredServices = useMemo(() => best(data ?? [], 'servicio'), [data]);

  const toggleFavorite = (item) => toggle(item, item.kind);
  const addToCart = (item) => addItem(toCartLine(item));

  return (
    <MainLayout>
      <HeroBanner onCta={() => window.scrollTo({ top: 520, behavior: 'smooth' })} />
      {error && <PageContainer><Alert severity="error" sx={{ my: 3 }}>No se pudo cargar el catálogo: {error}</Alert></PageContainer>}
      <ItemSection
        title="Productos destacados"
        seeAllHref="/categorias"
        items={featuredProducts}
        actionLabel="Añadir al carrito"
        onAction={addToCart}
        favoriteIds={favoriteIds}
        onToggleFavorite={toggleFavorite}
      />
      <ItemSection
        title="Servicios destacados"
        seeAllHref="/categorias"
        items={featuredServices}
        actionLabel="Contratar servicio"
        onAction={addToCart}
        favoriteIds={favoriteIds}
        onToggleFavorite={toggleFavorite}
      />
    </MainLayout>
  );
}
