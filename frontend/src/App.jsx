import { useEffect } from 'react';
import { ThemeProvider, CssBaseline } from '@mui/material';
import { BrowserRouter } from 'react-router-dom';
import theme from './utils/theme';
import AppRoutes from './routes/AppRoutes';
import AppProviders from './contexts/AppProviders';
import { loadCategories } from './contexts/CategoriesContext';

export default function App() {
  // Categorías reales desde la API (si no responde, se usa el árbol guardado)
  useEffect(() => { loadCategories().catch((err) => console.warn('[Categorías] No se pudieron cargar desde la API:', err.message)); }, []);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AppProviders>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AppProviders>
    </ThemeProvider>
  );
}
