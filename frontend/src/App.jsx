import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from './store/index';
import { useState, Suspense, useEffect } from 'react';
import axios from 'axios';

// Automatically handle expired/invalid tokens (401 Unauthorized)
axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('admin_token');
      localStorage.removeItem('admin_user');
      window.dispatchEvent(new Event('adminLogin')); // Sync state
    }
    return Promise.reject(error);
  }
);

/* ── Store Layout ── */
import Header       from './components/layout/Header';
import Footer       from './components/layout/Footer';
import AuthModal    from './components/ui/AuthModal';

/* ── Store Pages ── */
import Home          from './pages/Home';
import About         from './pages/About';
import Products      from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import Wishlist      from './pages/Wishlist';
import Cart          from './pages/Cart';
import Checkout      from './pages/Checkout';
import Contact       from './pages/Contact';
import Profile       from './pages/Profile';
import SpecialCollections from './pages/SpecialCollections';

/* ── Admin ── */
import AdminDashboard   from './pages/admin/AdminDashboard';
import AdminProducts    from './pages/admin/AdminProducts';
import AdminCategories  from './pages/admin/AdminCategories';
import AdminOrders      from './pages/admin/AdminOrders';
import AdminUsers       from './pages/admin/AdminUsers';
import AdminCredentials from './pages/admin/AdminCredentials';
import AdminDeliveryFees from './pages/admin/AdminDeliveryFees';
import AdminDiscounts from './pages/admin/AdminDiscounts';
import AdminSidebar     from './components/admin/AdminSidebar';

/* ════════════════════════════════════
   Store Layout (with header/footer)
════════════════════════════════════ */
function StoreLayout({ children, onAuthOpen }) {
  return (
    <div className="flex flex-col min-h-screen">
      <Header onAuthOpen={onAuthOpen} />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

/* ════════════════════════════════════
   Admin Layout (sidebar + content)
════════════════════════════════════ */
function AdminLayout({ children, adminUser, onAdminLogout }) {
  return (
    <div className="flex min-h-screen bg-gray-50">
      <AdminSidebar user={adminUser} onLogout={onAdminLogout} />
      <main className="flex-1 ml-60 min-h-screen overflow-x-hidden">
        {children}
      </main>
    </div>
  );
}

/* ════════════════════════════════════
   Loading Fallback
════════════════════════════════════ */
function LoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-primary-100 border-t-primary-600 rounded-full animate-spin" />
        <p className="text-gray-500 text-sm font-medium">Loading...</p>
      </div>
    </div>
  );
}

/* ════════════════════════════════════
   Auto-open login modal for /admin/login
════════════════════════════════════ */
function AdminLoginRedirect({ onAuthOpen, children }) {
  useEffect(() => { onAuthOpen('login'); }, []);
  return children;
}

/* ════════════════════════════════════
   App Root
════════════════════════════════════ */
function App() {
  /* — Store auth modal — */
  const [authModal, setAuthModal] = useState({ open: false, tab: 'login' });
  const openAuth  = (tab = 'login') => setAuthModal({ open: true, tab });
  const closeAuth = () => setAuthModal(prev => ({ ...prev, open: false }));

  /* — Admin session (persisted in localStorage) — */
  const [adminAuth, setAdminAuth] = useState(() => {
    try {
      const token = localStorage.getItem('admin_token');
      const user  = localStorage.getItem('admin_user');
      return token && user ? { token, user: JSON.parse(user) } : null;
    } catch { return null; }
  });

  const handleAdminLogin  = (user, token) => setAdminAuth({ user, token });
  const handleAdminLogout = () => { setAdminAuth(null); };

  /* Sync adminAuth when AuthModal writes to localStorage (same or cross tab) */
  useEffect(() => {
    const sync = () => {
      try {
        const token = localStorage.getItem('admin_token');
        const user  = localStorage.getItem('admin_user');
        if (token && user) setAdminAuth({ token, user: JSON.parse(user) });
        else setAdminAuth(null);
      } catch {}
    };
    window.addEventListener('storage', sync);
    window.addEventListener('adminLogin', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('adminLogin', sync);
    };
  }, []);

  return (
    <Provider store={store}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Suspense fallback={<LoadingFallback />}>

          {/* ── Global Store Auth Modal ── */}
          <AuthModal isOpen={authModal.open} onClose={closeAuth} defaultTab={authModal.tab} />

          <Routes>
            {/* ══════════════════════════════
                STORE ROUTES
            ══════════════════════════════ */}
            <Route path="/" element={<StoreLayout onAuthOpen={openAuth}><Home onAuthOpen={openAuth} /></StoreLayout>} />
            <Route path="/about"        element={<StoreLayout onAuthOpen={openAuth}><About /></StoreLayout>} />
            <Route path="/products"     element={<StoreLayout onAuthOpen={openAuth}><Products /></StoreLayout>} />
            <Route path="/products/:id" element={<StoreLayout onAuthOpen={openAuth}><ProductDetail /></StoreLayout>} />
            <Route path="/wishlist"     element={<StoreLayout onAuthOpen={openAuth}><Wishlist /></StoreLayout>} />
            <Route path="/cart"         element={<StoreLayout onAuthOpen={openAuth}><Cart /></StoreLayout>} />
            <Route path="/checkout"     element={<StoreLayout onAuthOpen={openAuth}><Checkout /></StoreLayout>} />
            <Route path="/contact"      element={<StoreLayout onAuthOpen={openAuth}><Contact /></StoreLayout>} />
            <Route path="/profile"      element={<StoreLayout onAuthOpen={openAuth}><Profile /></StoreLayout>} />
            <Route path="/offers"       element={<StoreLayout onAuthOpen={openAuth}><SpecialCollections collectionType="offers" /></StoreLayout>} />
            <Route path="/new-arrivals" element={<StoreLayout onAuthOpen={openAuth}><SpecialCollections collectionType="new-arrivals" /></StoreLayout>} />
            <Route path="/featured"     element={<StoreLayout onAuthOpen={openAuth}><SpecialCollections collectionType="featured" /></StoreLayout>} />
            <Route path="/login"        element={<StoreLayout onAuthOpen={openAuth}><Home onAuthOpen={openAuth} /></StoreLayout>} />
            <Route path="/register"     element={<StoreLayout onAuthOpen={openAuth}><Home onAuthOpen={openAuth} /></StoreLayout>} />

            {/* ══════════════════════════════
                ADMIN ROUTES
            ══════════════════════════════ */}

            {/* Admin login → use SAME login modal, auto-open it */}
            <Route
              path="/admin/login"
              element={
                adminAuth
                  ? <Navigate to="/admin/dashboard" replace />
                  : <StoreLayout onAuthOpen={openAuth}>
                      <AdminLoginRedirect onAuthOpen={openAuth}>
                        <Home onAuthOpen={openAuth} />
                      </AdminLoginRedirect>
                    </StoreLayout>
              }
            />

            {/* Protected Admin Pages */}
            {adminAuth ? (
              <>
                <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                <Route path="/admin/dashboard" element={
                  <AdminLayout adminUser={adminAuth.user} onAdminLogout={handleAdminLogout}>
                    <AdminDashboard />
                  </AdminLayout>
                } />
                <Route path="/admin/products" element={
                  <AdminLayout adminUser={adminAuth.user} onAdminLogout={handleAdminLogout}>
                    <AdminProducts />
                  </AdminLayout>
                } />
                <Route path="/admin/best-offers" element={
                  <AdminLayout adminUser={adminAuth.user} onAdminLogout={handleAdminLogout}>
                    <AdminProducts filter="best-offers" />
                  </AdminLayout>
                } />
                <Route path="/admin/new-arrivals" element={
                  <AdminLayout adminUser={adminAuth.user} onAdminLogout={handleAdminLogout}>
                    <AdminProducts filter="new-arrivals" />
                  </AdminLayout>
                } />
                <Route path="/admin/featured" element={
                  <AdminLayout adminUser={adminAuth.user} onAdminLogout={handleAdminLogout}>
                    <AdminProducts filter="featured" />
                  </AdminLayout>
                } />
                <Route path="/admin/categories" element={
                  <AdminLayout adminUser={adminAuth.user} onAdminLogout={handleAdminLogout}>
                    <AdminCategories />
                  </AdminLayout>
                } />
                <Route path="/admin/orders" element={
                  <AdminLayout adminUser={adminAuth.user} onAdminLogout={handleAdminLogout}>
                    <AdminOrders />
                  </AdminLayout>
                } />
                <Route path="/admin/delivery-fees" element={
                  <AdminLayout adminUser={adminAuth.user} onAdminLogout={handleAdminLogout}>
                    <AdminDeliveryFees />
                  </AdminLayout>
                } />
                <Route path="/admin/discounts" element={
                  <AdminLayout adminUser={adminAuth.user} onAdminLogout={handleAdminLogout}>
                    <AdminDiscounts />
                  </AdminLayout>
                } />
                <Route path="/admin/users" element={
                  <AdminLayout adminUser={adminAuth.user} onAdminLogout={handleAdminLogout}>
                    <AdminUsers />
                  </AdminLayout>
                } />
                <Route path="/admin/credentials" element={
                  <AdminLayout adminUser={adminAuth.user} onAdminLogout={handleAdminLogout}>
                    <AdminCredentials />
                  </AdminLayout>
                } />
              </>
            ) : (
              /* Redirect any /admin/* to login if not authenticated */
              <Route path="/admin/*" element={<Navigate to="/admin/login" replace />} />
            )}

            {/* ── 404 ── */}
            <Route path="*" element={
              <StoreLayout onAuthOpen={openAuth}>
                <div className="min-h-screen flex items-center justify-center">
                  <div className="text-center">
                    <div className="text-8xl mb-6">🤖</div>
                    <h1 className="font-display font-black text-4xl text-gray-700 mb-3">404</h1>
                    <p className="text-gray-500 mb-6">Oops! This page doesn't exist.</p>
                    <a href="/" className="btn-primary">Go Home</a>
                  </div>
                </div>
              </StoreLayout>
            } />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </Provider>
  );
}

export default App;
