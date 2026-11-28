import { Navigate, Route, Routes } from 'react-router-dom';
import AdminCategoriesPage from '../pages/AdminCategoriesPage';
import AdminModerationPage from '../pages/AdminModerationPage';
import AdminCatalogPage from '../pages/AdminCatalogPage';
import AdminOrdersPage from '../pages/AdminOrdersPage';
import AdminQuotationsPage from '../pages/AdminQuotationsPage';
import AdminDashboardPage from '../pages/AdminDashboardPage';
import AdminQueriesPage from '../pages/AdminQueriesPage';
import AdminCompaniesPage from '../pages/AdminCompaniesPage';
import AdminQueryReportPage from '../pages/AdminQueryReportPage';
import AdminReceiptPage from '../pages/AdminReceiptPage';
import AdminSalesReportPage from '../pages/AdminSalesReportPage';
import { useCategories } from '../contexts/CategoriesContext';
import CatalogPage from '../pages/CatalogPage';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import CategoryPage from '../pages/CategoryPage';
import SearchResultsPage from '../pages/SearchResultsPage';
import CheckoutShippingPage from '../pages/CheckoutShippingPage';
import CheckoutPaymentPage from '../pages/CheckoutPaymentPage';
import OrderConfirmationPage from '../pages/OrderConfirmationPage';
import ReviewsPage from '../pages/ReviewsPage';
import WishlistPage from '../pages/WishlistPage';
import MessagesPage from '../pages/MessagesPage';
import QuotationsPage from '../pages/QuotationsPage';
import QuotationDetailPage from '../pages/QuotationDetailPage';
import QuotationDocumentPage from '../pages/QuotationDocumentPage';
import OrdersPage from '../pages/OrdersPage';
import OrderDetailPage from '../pages/OrderDetailPage';
import ClaimsPage from '../pages/ClaimsPage';
import ClaimDetailPage from '../pages/ClaimDetailPage';
import CartPage from '../pages/CartPage';
import ProductDetailPage from '../pages/ProductDetailPage';
import ProfilePage from '../pages/ProfilePage';
import AddressesPage from '../pages/AddressesPage';
import AdminUsersPage from '../pages/AdminUsersPage';
import SellerRoutes from './SellerRoutes';
import NotFoundPage from '../pages/NotFoundPage';

// TODO: proteger /perfil, /direcciones y /admin/* cuando exista la sesión en src/contexts
// (las rutas /admin/* deben exigir además el rol de administrador, y /emprendedor/* el de emprendedor)
/** /categorias lleva a la primera categoría de productos vigente (el administrador puede cambiar el árbol). */
function FirstCategoryRedirect() {
  const { trees } = useCategories();
  const first = trees.productos[0] ?? trees.servicios[0];
  return <Navigate to={first ? `/categorias/${first.id}` : '/'} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<CatalogPage />} />
      <Route path="/categorias" element={<FirstCategoryRedirect />} />
      <Route path="/categorias/:categoryId" element={<CategoryPage />} />
      <Route path="/carrito" element={<CartPage />} />
      <Route path="/checkout/despacho" element={<CheckoutShippingPage />} />
      <Route path="/checkout/pago" element={<CheckoutPaymentPage />} />
      <Route path="/checkout/confirmacion/:orderId" element={<OrderConfirmationPage />} />
      <Route path="/buscar" element={<SearchResultsPage />} />
      <Route path="/producto/:productId" element={<ProductDetailPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/registro" element={<RegisterPage />} />
      <Route path="/perfil" element={<ProfilePage />} />
      <Route path="/direcciones" element={<AddressesPage />} />
      <Route path="/resenas" element={<ReviewsPage />} />
      <Route path="/lista-deseos" element={<WishlistPage />} />
      <Route path="/mensajes" element={<MessagesPage />} />
      <Route path="/mensajes/:conversationId" element={<MessagesPage />} />
      <Route path="/cotizaciones" element={<QuotationsPage />} />
      <Route path="/cotizaciones/:quotationId" element={<QuotationDetailPage />} />
      <Route path="/cotizaciones/:quotationId/documento" element={<QuotationDocumentPage />} />
      <Route path="/pedidos" element={<OrdersPage />} />
      <Route path="/pedidos/:orderId" element={<OrderDetailPage />} />
      <Route path="/devoluciones" element={<ClaimsPage />} />
      <Route path="/devoluciones/:claimId" element={<ClaimDetailPage />} />
      <Route path="/vender" element={<Navigate to="/emprendedor" replace />} />
      <Route path="/emprendedor/*" element={<SellerRoutes />} />
      <Route path="/admin" element={<AdminDashboardPage />} />
      <Route path="/admin/usuarios" element={<AdminUsersPage />} />
      <Route path="/admin/empresas" element={<AdminCompaniesPage />} />
      <Route path="/admin/consultas" element={<AdminQueriesPage />} />
      <Route path="/admin/consultas/reporte" element={<AdminQueryReportPage />} />
      <Route path="/admin/productos" element={<AdminCatalogPage />} />
      <Route path="/admin/pedidos" element={<AdminOrdersPage />} />
      <Route path="/admin/cotizaciones" element={<AdminQuotationsPage />} />
      <Route path="/admin/pedidos/historial" element={<AdminSalesReportPage />} />
      <Route path="/admin/pedidos/:orderId/comprobante" element={<AdminReceiptPage />} />
      <Route path="/admin/categorias" element={<AdminCategoriesPage />} />
      <Route path="/admin/moderacion" element={<AdminModerationPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
