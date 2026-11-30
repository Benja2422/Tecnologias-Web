import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { Alert, Box, Snackbar, Typography } from '@mui/material';
import MainLayout from '../components/templates/MainLayout';
import PageContainer from '../components/atoms/PageContainer';
import PrimaryButton from '../components/atoms/PrimaryButton';
import Breadcrumb from '../components/molecules/Breadcrumb';
import ProductGallery from '../components/molecules/ProductGallery';
import ProductPurchasePanel from '../components/organisms/ProductPurchasePanel';
import ProductTabsSection from '../components/organisms/ProductTabsSection';
import RelatedProductsSection from '../components/organisms/RelatedProductsSection';
import QuotationRequestDialog from '../components/organisms/QuotationRequestDialog';
import { useCart } from '../contexts/CartContext';
import { useWishlist } from '../contexts/WishlistContext';
import { useQuotations } from '../contexts/QuotationsContext';
import { DEFAULT_SELLER, toCartLine } from '../utils/cart';
import { getCategoryPath } from '../utils/mockCategories';
import { useApi } from '../hooks/useApi';
import { useSession } from '../hooks/useSession';
import { askQuestion as postQuestion, getProduct } from '../services/catalogService';
import { colors } from '../utils/theme';

function ProductNotFound() {
  return (
    <PageContainer sx={{ py: 10, textAlign: 'center' }}>
      <Typography component="h1" sx={{ fontSize: 28, fontWeight: 700, color: colors.text }}>Producto no encontrado</Typography>
      <Typography sx={{ mt: 1.5, mb: 4, color: colors.muted }}>Es posible que el producto ya no esté disponible.</Typography>
      <Box sx={{ maxWidth: 280, mx: 'auto' }}>
        <PrimaryButton component={RouterLink} to="/">Volver al inicio</PrimaryButton>
      </Box>
    </PageContainer>
  );
}

/** Contenido de la ficha. Se remonta (key) al cambiar de producto para reiniciar su estado. */
// Promedio y cantidad de reseñas: de la lista si viene, si no los de la tarjeta
const ratingOf = (p) => (p.reviews?.length
  ? { rating: p.reviews.reduce((s, r) => s + r.rating, 0) / p.reviews.length, count: p.reviews.length }
  : { rating: p.rating ?? 0, count: p.reviewCount ?? 0 });

function ProductDetail({ product: base }) {
  const { rating, count } = ratingOf(base);
  const product = base;
  const firstAvailable = product.variants?.find((v) => v.stock > 0) ?? product.variants?.[0];

  const [variantId, setVariantId] = useState(firstAvailable?.id ?? null);
  const [activeImageId, setActiveImageId] = useState(
    () => product.images.find((i) => i.variantId === firstAvailable?.id)?.id ?? product.images[0]?.id ?? null,
  );
  const [quantity, setQuantity] = useState(1);
  const navigate = useNavigate();
  const { addItem } = useCart();
  const { requestQuotation } = useQuotations();
  const { has, toggle } = useWishlist();
  const [quoting, setQuoting] = useState(null); // línea a cotizar mientras el modal está abierto
  const wishlisted = has(product.id);
  const [questions, setQuestions] = useState(product.questions ?? []);
  const [toast, setToast] = useState('');

  const variant = product.variants?.find((v) => v.id === variantId) ?? null;
  const stock = variant ? variant.stock : product.stock ?? 0;
  // Cada variante es un ítem con su propio precio (y su oferta vigente)
  const shown = variant ? { ...product, price: variant.price, originalPrice: variant.listPrice, itemId: variant.itemId } : product;
  const session = useSession();

  // La miniatura del color elegido va primero; el resto conserva su orden
  const galleryImages = useMemo(() => {
    const first = product.images.find((i) => i.variantId === variantId);
    return first ? [first, ...product.images.filter((i) => i !== first)] : product.images;
  }, [product.images, variantId]);

  const chooseVariant = (id) => {
    setVariantId(id);
    setQuantity(1);
    const image = product.images.find((i) => i.variantId === id);
    if (image) setActiveImageId(image.id);
  };

  const chooseImage = (id) => {
    setActiveImageId(id);
    const image = product.images.find((i) => i.id === id);
    if (image?.variantId && image.variantId !== variantId) {
      setVariantId(image.variantId);
      setQuantity(1);
    }
  };

  const addToCart = (item = shown, qty = quantity, chosenVariant = variant) => {
    addItem(toCartLine(item, { quantity: qty, variant: chosenVariant, image: item === shown ? galleryImages[0]?.src : undefined }));
    setToast(`${qty > 1 ? `${qty} unidades de ` : ''}${item.name} añadido al carrito`);
  };

  // Cotiza solo este producto (con el color y la cantidad elegidos); los servicios no se cotizan
  const openQuote = () => {
    const line = toCartLine(shown, { quantity, variant, image: galleryImages[0]?.src });
    setQuoting({ productId: line.productId, name: line.name, detail: line.detail, image: line.image, quantity: line.quantity, unitPrice: line.unitPrice, listPrice: line.listPrice, stock: line.maxQuantity });
  };
  const sendQuote = ({ items, message }) => {
    const created = requestQuotation({ seller: product.seller ?? DEFAULT_SELLER, items, message });
    console.log('[Cotizaciones] Solicitar cotización:', { quotationId: created?.id, productId: product.id, items: items.map((l) => ({ productId: l.productId, quantity: l.quantity })), message });
    setQuoting(null);
    if (created) navigate(`/cotizaciones/${created.id}`);
  };

  const toggleWishlist = () => {
    const next = toggle({ ...shown, image: galleryImages[0]?.src }, product.kind);
    setToast(next ? 'Añadido a tu lista de deseos' : 'Quitado de tu lista de deseos');
  };

  // POST /api/catalogo/{id}/preguntas (requiere sesión)
  const askQuestion = async (text) => {
    if (!session) { navigate(`/login?next=${encodeURIComponent(`/producto/${product.id}`)}`); return; }
    try {
      const q = await postQuestion(product.publicationId, text);
      setQuestions((list) => [{ id: q.id, question: q.pregunta, answer: null }, ...list]);
      setToast('Pregunta enviada. El vendedor la responderá pronto.');
    } catch (err) {
      setToast(`No se pudo enviar la pregunta: ${err.message}`);
    }
  };

  const crumbs = [
    { label: 'Inicio', href: '/' },
    ...getCategoryPath(product.categoryId).map(({ id, name }) => ({ label: name, href: `/categorias/${id}` })),
    { label: product.name },
  ];

  return (
    <MainLayout>
      <PageContainer sx={{ pt: 3, pb: { xs: 6, md: 10 } }}>
        <Breadcrumb items={crumbs} />

        <Box sx={{ mt: 4, display: 'grid', gap: { xs: 4, md: 6 }, gridTemplateColumns: { xs: '1fr', md: '7fr 8fr' }, alignItems: 'start' }}>
          <ProductGallery
            images={galleryImages}
            activeId={activeImageId}
            onSelect={chooseImage}
            placeholderLabel={product.imageLabel}
          />
          <ProductPurchasePanel
            product={shown}
            rating={rating}
            reviewCount={count}
            variantId={variantId}
            onVariantChange={chooseVariant}
            quantity={quantity}
            onQuantityChange={setQuantity}
            stock={stock}
            isWishlisted={wishlisted}
            onToggleWishlist={toggleWishlist}
            onAddToCart={() => addToCart()}
            onRequestQuote={product.kind === 'servicio' ? undefined : openQuote}
            onOpenSeller={(seller) => console.log('[Producto] Ver vendedor:', seller)}
          />
        </Box>

        <Box sx={{ mt: { xs: 8, md: 10 } }}>
          <ProductTabsSection
            product={product}
            questions={questions}
            onAskQuestion={askQuestion}
            rating={rating}
            reviewCount={count}
          />
        </Box>

        <Box sx={{ mt: { xs: 8, md: 12 } }}>
          <RelatedProductsSection
            products={product.related}
            onAddToCart={(item) => addToCart(item, 1, null)}
          />
        </Box>
      </PageContainer>

      {quoting && <QuotationRequestDialog seller={product.seller ?? DEFAULT_SELLER} lines={[quoting]} onSubmit={sendQuote} onClose={() => setQuoting(null)} />}

      <Snackbar open={Boolean(toast)} autoHideDuration={3000} onClose={() => setToast('')} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" variant="filled" onClose={() => setToast('')} sx={{ width: '100%' }}>{toast}</Alert>
      </Snackbar>
    </MainLayout>
  );
}

export default function ProductDetailPage() {
  const { productId } = useParams();
  // GET /api/catalogo/{id}: ítems (variantes), fotos, preguntas, reseñas y relacionados
  const { data: product, loading } = useApi(() => (/^\d+$/.test(productId) ? getProduct(productId) : Promise.reject(new Error('no existe'))), [productId]);

  useEffect(() => { window.scrollTo(0, 0); }, [productId]);

  if (loading) return <MainLayout><PageContainer sx={{ py: 10, textAlign: 'center', color: colors.muted }}>Cargando…</PageContainer></MainLayout>;
  if (!product) {
    return (
      <MainLayout>
        <ProductNotFound />
      </MainLayout>
    );
  }
  return <ProductDetail key={product.id} product={product} />;
}
