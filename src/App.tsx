import React, { Suspense } from 'react';
import { AnimatePresence } from 'framer-motion';
import { BrowserRouter, Navigate, useLocation, useRoutes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { BrandedLoader } from './components/landing/BrandedLoader';
import { Toast } from './components/ui/Toast';
import { ACSProvider } from './context/ACSContext';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';

const LandingPage = React.lazy(() => import('./pages/LandingPage'));
const LoginPage = React.lazy(() => import('./pages/LoginPage'));
const WorkspacePage = React.lazy(() => import('./pages/WorkspacePage'));

const AnimatedRoutes: React.FC = () => {
  const location = useLocation();
  const routeKey = location.pathname.startsWith('/app') ? '/app' : location.pathname;

  const element = useRoutes(
    [
      { path: '/', element: <LandingPage /> },
      { path: '/login', element: <LoginPage /> },
      {
        path: '/app/*',
        element: (
          <ProtectedRoute>
            <WorkspacePage />
          </ProtectedRoute>
        ),
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
    location
  );

  return (
    <Suspense fallback={<BrandedLoader />}>
      <AnimatePresence mode="wait">
        {element ? React.cloneElement(element, { key: routeKey }) : null}
      </AnimatePresence>
    </Suspense>
  );
};

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ACSProvider>
          <BrowserRouter>
            <AnimatedRoutes />
            <Toast />
          </BrowserRouter>
        </ACSProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
