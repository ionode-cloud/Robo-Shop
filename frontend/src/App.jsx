import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Provider } from 'react-redux';
import { store } from './store/index';
import React, { useState, Suspense, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiCheck, FiAlertTriangle } from 'react-icons/fi';
import api, { setCsrfToken, refreshAuthSession, setAdminSessionReadyPromise } from './lib/api';
import { loadUserSessionOnAppInit } from './lib/authSession';
import { isAdminPanelUser, canAccessTab, getFirstAllowedAdminPath, isFullAdmin } from './config/adminTabs';

/* ── Scroll To Top On Navigation ── */
function ScrollToTop() {
  const { pathname, search } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname, search]);
  return null;
}

/* ── Store Layout ── */
import Header       from './components/layout/Header';
import Footer       from './components/layout/Footer';
import AuthModal    from './components/ui/AuthModal';
import BackToTop    from './components/ui/BackToTop';
import CartDrawer   from './components/ui/CartDrawer';
import RoboLoader   from './components/ui/RoboLoader';
import RestockPopup from './components/ui/RestockPopup';
import { checkRestockPopupOnAppOpen } from './lib/restockNotifications';

/* ── Store Pages (Lazy Loaded) ── */
const Home = React.lazy(() => import('./pages/Home'));
const Products = React.lazy(() => import('./pages/Products'));
const ProductDetail = React.lazy(() => import('./pages/ProductDetail'));
const Wishlist = React.lazy(() => import('./pages/Wishlist'));
const Cart = React.lazy(() => import('./pages/Cart'));
const Checkout = React.lazy(() => import('./pages/Checkout'));
const Contact = React.lazy(() => import('./pages/Contact'));
const Profile = React.lazy(() => import('./pages/Profile'));
const SpecialCollections = React.lazy(() => import('./pages/SpecialCollections'));
const TermsOfService = React.lazy(() => import('./pages/TermsOfService'));
const PrivacyPolicy = React.lazy(() => import('./pages/PrivacyPolicy'));
const RefundPolicy = React.lazy(() => import('./pages/RefundPolicy'));
const CancellationPolicy = React.lazy(() => import('./pages/CancellationPolicy'));

/* ── Admin Pages (Lazy Loaded) ── */
const AdminDashboard = React.lazy(() => import('./pages/admin/AdminDashboard'));
const AdminProducts = React.lazy(() => import('./pages/admin/AdminProducts'));
const AdminCategories = React.lazy(() => import('./pages/admin/AdminCategories'));
const AdminOrders = React.lazy(() => import('./pages/admin/AdminOrders'));
const AdminUsers = React.lazy(() => import('./pages/admin/AdminUsers'));
const AdminCredentials = React.lazy(() => import('./pages/admin/AdminCredentials'));
const AdminDeliveryFees = React.lazy(() => import('./pages/admin/AdminDeliveryFees'));
const AdminDiscounts = React.lazy(() => import('./pages/admin/AdminDiscounts'));
const AdminContact = React.lazy(() => import('./pages/admin/AdminContact'));
const AdminEditHome = React.lazy(() => import('./pages/admin/AdminEditHome'));
const AdminEditContact = React.lazy(() => import('./pages/admin/AdminEditContact'));
const AdminEditHeaderFooter = React.lazy(() => import('./pages/admin/AdminEditHeaderFooter'));
const AdminDeliverySettings = React.lazy(() => import('./pages/admin/AdminDeliverySettings'));
const AdminDeliveryZones = React.lazy(() => import('./pages/admin/AdminDeliveryZones'));
const AdminCouriers = React.lazy(() => import('./pages/admin/AdminCouriers'));
const AdminPriceDetails = React.lazy(() => import('./pages/admin/AdminPriceDetails'));
const AdminOrderDetail = React.lazy(() => import('./pages/admin/AdminOrderDetail'));
const AdminRevenue = React.lazy(() => import('./pages/admin/AdminRevenue'));
const AdminRestock = React.lazy(() => import('./pages/admin/AdminRestock'));
const AdminSubAdminAccess = React.lazy(() => import('./pages/admin/AdminSubAdminAccess'));
import AdminSidebar     from './components/admin/AdminSidebar';

/* ════════════════════════════════════
   Store Layout (with header/footer)
════════════════════════════════════ */
function StoreLayout({ children, onAuthOpen, hideFooter = false }) {
  return (
    <div className="flex flex-col min-h-screen">
      <Header onAuthOpen={onAuthOpen} />
      <main className="flex-1">{children}</main>
      <CartDrawer onAuthOpen={onAuthOpen} />
      {!hideFooter && <Footer />}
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
      <main className="flex-1 min-w-0 min-h-screen flex flex-col relative w-full lg:ml-64">
        {children}
      </main>
    </div>
  );
}

function AdminRouteGuard({ adminUser, onAdminLogout, tabKey = null, fullAdminOnly = false, children }) {
  const allowed = fullAdminOnly ? isFullAdmin(adminUser) : (!tabKey || canAccessTab(adminUser, tabKey));
  if (!allowed) {
    return <Navigate to={getFirstAllowedAdminPath(adminUser)} replace />;
  }
  return (
    <AdminLayout adminUser={adminUser} onAdminLogout={onAdminLogout}>
      {children}
    </AdminLayout>
  );
}

/* ════════════════════════════════════
   Loading Fallback
════════════════════════════════════ */
function LoadingFallback() {
  return <RoboLoader size="xl" fullScreen label="Loading..." />;
}

/* ════════════════════════════════════
   Auto-open login modal once for /admin/login
════════════════════════════════════ */
function AdminLoginRedirect({ onAuthOpen, children }) {
  const hasOpenedRef = useRef(false);
  useEffect(() => {
    if (!hasOpenedRef.current) {
      hasOpenedRef.current = true;
      onAuthOpen('login');
    }
  }, [onAuthOpen]);
  return children;
}

/* ════════════════════════════════════
   Store Auth Modal wrapper (navigates home if closed on /admin/login)
════════════════════════════════════ */
function StoreAuthModal({ authModal, onClose }) {
  const location = useLocation();
  const navigate = useNavigate();

  const handleClose = () => {
    onClose();
    if (location.pathname === '/admin/login') {
      navigate('/', { replace: true });
    }
  };

  return (
    <AuthModal
      isOpen={authModal.open}
      onClose={handleClose}
      defaultTab={authModal.tab}
      redirectTo={authModal.redirectTo}
    />
  );
}

/* ════════════════════════════════════
   App Root
════════════════════════════════════ */
let startupAdminVerifyPromise = null;
let startupUserVerifyPromise = null;

function App() {
  /* — Load user session on app load — */
  useEffect(() => {
    loadUserSessionOnAppInit();
  }, []);

  /* — Store auth modal — */
  const [authModal, setAuthModal] = useState({ open: false, tab: 'login', redirectTo: null });
  const openAuth  = useCallback((tab = 'login', redirectTo = null) => setAuthModal({ open: true, tab, redirectTo }), []);
  const closeAuth = useCallback(() => setAuthModal(prev => ({ ...prev, open: false, redirectTo: null })), []);

  const [globalAlert, setGlobalAlert] = useState({ open: false, type: 'success', message: '' });
  const [restockAlerts, setRestockAlerts] = useState([]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
      return;
    }
    let active = true;
    checkRestockPopupOnAppOpen().then((alerts) => {
      if (active && Array.isArray(alerts) && alerts.length > 0) {
        setRestockAlerts(alerts);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleAlert = (e) => {
      setGlobalAlert({
        open: true,
        type: e.detail?.type || 'success',
        message: e.detail?.message || '',
      });
    };
    window.addEventListener('showToast', handleAlert);
    return () => window.removeEventListener('showToast', handleAlert);
  }, []);

  useEffect(() => {
    if (globalAlert.open) {
      const t = setTimeout(() => {
        setGlobalAlert(prev => ({ ...prev, open: false }));
      }, 3000);
      return () => clearTimeout(t);
    }
  }, [globalAlert.open]);

  useEffect(() => {
    const handleTriggerAuth = (e) => {
      const tab = e.detail?.tab || 'login';
      const redirectTo = e.detail?.redirectTo || null;
      openAuth(tab, redirectTo);
    };
    window.addEventListener('openAuthModal', handleTriggerAuth);
    return () => {
      window.removeEventListener('openAuthModal', handleTriggerAuth);
    };
  }, [openAuth]);

  /* — Admin session (UI metadata verified via HttpOnly cookie with backend) — */
  const [adminAuth, setAdminAuth] = useState(() => {
    try {
      localStorage.removeItem('admin_token');
      localStorage.removeItem('user_token');
      const user = localStorage.getItem('admin_user');
      const parsed = user ? JSON.parse(user) : null;
      return parsed && isAdminPanelUser(parsed) ? { user: parsed } : null;
    } catch { return null; }
  });

  const handleAdminLogout = () => {
    api.post('/auth/logout', { scope: 'admin' }).catch(() => {});
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    setAdminAuth(null);
  };

  /* Verify server-side HttpOnly cookie sessions on startup without triggering 401 console errors */
  useEffect(() => {
    const adminCached = localStorage.getItem('admin_user');
    if (adminCached) {
      if (!startupAdminVerifyPromise) {
        startupAdminVerifyPromise = api
          .get('/auth/session', { headers: { 'X-Auth-Scope': 'admin' } })
          .then(async ({ data }) => {
            if (data?.authenticated && isAdminPanelUser(data?.user)) {
              return data.user;
            }
            if (data?.canRefresh) {
              if (data.csrfToken) setCsrfToken(data.csrfToken);
              const refreshData = await refreshAuthSession('admin');
              return isAdminPanelUser(refreshData?.user) ? refreshData.user : null;
            }
            return null;
          })
          .catch(() => null)
          .finally(() => {
            setTimeout(() => { startupAdminVerifyPromise = null; }, 2000);
          });
      }

      const verifiedCheckPromise = startupAdminVerifyPromise.then((verifiedAdmin) => {
        if (verifiedAdmin) {
          localStorage.setItem('admin_user', JSON.stringify(verifiedAdmin));
          setAdminAuth({ user: verifiedAdmin });
          return true;
        } else {
          localStorage.removeItem('admin_user');
          setAdminAuth(null);
          return false;
        }
      });
      setAdminSessionReadyPromise(verifiedCheckPromise);
    }

    const userCached = localStorage.getItem('user_profile');
    if (userCached) {
      if (!startupUserVerifyPromise) {
        startupUserVerifyPromise = api
          .get('/auth/session', { headers: { 'X-Auth-Scope': 'user' } })
          .then(async ({ data }) => {
            if (data?.authenticated && data?.user) {
              return data.user;
            }
            if (data?.canRefresh) {
              if (data.csrfToken) setCsrfToken(data.csrfToken);
              const refreshData = await refreshAuthSession('user');
              return refreshData?.user || null;
            }
            return null;
          })
          .catch(() => null)
          .finally(() => {
            setTimeout(() => { startupUserVerifyPromise = null; }, 2000);
          });
      }

      startupUserVerifyPromise.then((verifiedUser) => {
        if (verifiedUser) {
          localStorage.setItem('user_profile', JSON.stringify(verifiedUser));
          window.dispatchEvent(new Event('userProfileUpdate'));
          if (isAdminPanelUser(verifiedUser)) {
            localStorage.setItem('admin_user', JSON.stringify(verifiedUser));
            setAdminAuth({ user: verifiedUser });
          }
        } else {
          localStorage.removeItem('user_profile');
          window.dispatchEvent(new Event('userLogin'));
        }
      });
    }
  }, []);

  /* Sync adminAuth when AuthModal/AdminLogin updates admin_user (same or cross tab) */
  useEffect(() => {
    const sync = () => {
      try {
        const user = localStorage.getItem('admin_user');
        const parsed = user ? JSON.parse(user) : null;
        if (parsed && isAdminPanelUser(parsed)) setAdminAuth({ user: parsed });
        else setAdminAuth(null);
      } catch (error) {
        console.warn('Failed to parse admin user during sync:', error);
      }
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
        <ScrollToTop />
        <Suspense fallback={<LoadingFallback />}>

          {/* ── Global Custom Animated Alert ── */}
          <AnimatePresence>
            {globalAlert.open && (
              <motion.div
                initial={{ opacity: 0, y: -50, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.95 }}
                className="fixed top-5 left-1/2 -translate-x-1/2 z-[9999] flex items-center gap-3 bg-white/95 backdrop-blur-md px-5 py-3.5 rounded-2xl shadow-xl border border-gray-100 min-w-[300px] max-w-md pointer-events-auto"
                style={{
                  boxShadow: globalAlert.type === 'success' 
                    ? '0 10px 25px -5px rgba(16,185,129,0.15), 0 8px 10px -6px rgba(16,185,129,0.15)' 
                    : '0 10px 25px -5px rgba(244,63,94,0.15), 0 8px 10px -6px rgba(244,63,94,0.15)'
                }}
              >
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  globalAlert.type === 'success' ? 'bg-emerald-50 text-emerald-500' : 'bg-rose-50 text-rose-500'
                }`}>
                  {globalAlert.type === 'success' ? (
                    <FiCheck className="text-base stroke-[3]" />
                  ) : (
                    <FiAlertTriangle className="text-base stroke-[3]" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-xs font-bold text-gray-800 leading-tight">
                    {globalAlert.type === 'success' ? 'Success' : 'Alert'}
                  </p>
                  <p className="text-[11px] text-gray-500 font-medium mt-0.5 leading-snug">
                    {globalAlert.message}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── Global Store Auth Modal ── */}
          <StoreAuthModal authModal={authModal} onClose={closeAuth} />

          {/* ── Back in Stock Notification Popup (shows up to 2 app opens) ── */}
          <RestockPopup alerts={restockAlerts} onClose={() => setRestockAlerts([])} />

          {/* ── Back to Top Button ── */}
          <BackToTop />

          <Routes>
            {/* ══════════════════════════════
                STORE ROUTES
            ══════════════════════════════ */}
            <Route path="/" element={<StoreLayout onAuthOpen={openAuth}><Home onAuthOpen={openAuth} /></StoreLayout>} />
            <Route path="/products"     element={<StoreLayout onAuthOpen={openAuth}><Products /></StoreLayout>} />
            <Route path="/products/:id" element={<StoreLayout onAuthOpen={openAuth}><ProductDetail /></StoreLayout>} />
            <Route path="/wishlist"     element={<StoreLayout onAuthOpen={openAuth}><Wishlist /></StoreLayout>} />
            <Route path="/cart"         element={<StoreLayout onAuthOpen={openAuth} hideFooter><Cart /></StoreLayout>} />
            <Route path="/checkout"     element={<StoreLayout onAuthOpen={openAuth} hideFooter><Checkout /></StoreLayout>} />
            <Route path="/contact"      element={<StoreLayout onAuthOpen={openAuth}><Contact /></StoreLayout>} />
            <Route path="/profile"      element={<StoreLayout onAuthOpen={openAuth}><Profile /></StoreLayout>} />
            <Route path="/track"        element={<Navigate to="/profile?tab=orders" replace />} />
            <Route path="/returns"      element={<Navigate to="/profile?tab=returns" replace />} />
            <Route path="/terms-and-conditions" element={<StoreLayout onAuthOpen={openAuth}><TermsOfService /></StoreLayout>} />
            <Route path="/terms-of-service" element={<Navigate to="/terms-and-conditions" replace />} />
            <Route path="/privacy-policy" element={<StoreLayout onAuthOpen={openAuth}><PrivacyPolicy /></StoreLayout>} />
            <Route path="/refund-policy" element={<StoreLayout onAuthOpen={openAuth}><RefundPolicy /></StoreLayout>} />
            <Route path="/cancellation-policy" element={<StoreLayout onAuthOpen={openAuth}><CancellationPolicy /></StoreLayout>} />
            <Route path="/terms"        element={<Navigate to="/terms-and-conditions" replace />} />
            <Route path="/privacy"      element={<Navigate to="/privacy-policy" replace />} />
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
                  ? <Navigate to={getFirstAllowedAdminPath(adminAuth.user)} replace />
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
                <Route path="/admin" element={<Navigate to={getFirstAllowedAdminPath(adminAuth.user)} replace />} />
                <Route path="/admin/no-access" element={
                  <AdminLayout adminUser={adminAuth.user} onAdminLogout={handleAdminLogout}>
                    <div className="min-h-screen flex items-center justify-center p-6">
                      <div className="bg-white rounded-2xl border border-gray-200 p-8 max-w-md text-center shadow-sm">
                        <h2 className="font-display font-bold text-lg text-gray-900">No Admin Tabs Assigned</h2>
                        <p className="text-sm text-gray-500 mt-2">
                          Your Sub Admin account currently does not have any selected admin tabs. Please ask the Full Admin to assign tab access in Admin Roles.
                        </p>
                      </div>
                    </div>
                  </AdminLayout>
                } />
                <Route path="/admin/dashboard" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="dashboard">
                    <AdminDashboard />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/revenue" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="revenue">
                    <AdminRevenue />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/products" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="products">
                    <AdminProducts />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/best-offers" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="best-offers">
                    <AdminProducts filter="best-offers" />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/new-arrivals" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="new-arrivals">
                    <AdminProducts filter="new-arrivals" />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/featured" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="featured">
                    <AdminProducts filter="featured" />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/restock" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="restock">
                    <AdminRestock />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/categories" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="categories">
                    <AdminCategories />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/orders" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="orders">
                    <AdminOrders />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/orders/pending" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="orders">
                    <AdminOrders status="Pending" />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/orders/processing" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="orders">
                    <AdminOrders status="Processing" />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/orders/packed" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="orders">
                    <AdminOrders status="Packed" />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/orders/shipped" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="orders">
                    <AdminOrders status="Shipped" />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/orders/out-for-delivery" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="orders">
                    <AdminOrders status="Out for Delivery" />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/orders/delivered" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="orders">
                    <AdminOrders status="Delivered" />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/orders/delayed" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="orders">
                    <AdminOrders status="Delayed" />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/orders/cancelled" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="orders">
                    <AdminOrders status="Cancelled" />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/orders/returned" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="orders">
                    <AdminOrders status="Returned" />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/orders/detail/:id" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="orders">
                    <AdminOrderDetail />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/delivery-fees" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="delivery-zones">
                    <AdminDeliveryFees />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/delivery-settings" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="delivery-zones">
                    <AdminDeliverySettings />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/delivery-zones" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="delivery-zones">
                    <AdminDeliveryZones />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/courier-partners" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="delivery-zones">
                    <AdminCouriers />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/discounts" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="discounts">
                    <AdminDiscounts />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/price-details" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="price-details">
                    <AdminPriceDetails />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/users" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="users">
                    <AdminUsers />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/credentials" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} fullAdminOnly>
                    <AdminCredentials />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/subadmin-access" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} fullAdminOnly>
                    <AdminSubAdminAccess />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/subadmin-history" element={<Navigate to="/admin/subadmin-access?tab=history" replace />} />
                <Route path="/admin/contact" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="contact">
                    <AdminContact />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/edit-home" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="pages">
                    <AdminEditHome />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/edit-contact" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="pages">
                    <AdminEditContact />
                  </AdminRouteGuard>
                } />
                <Route path="/admin/edit-header-footer" element={
                  <AdminRouteGuard adminUser={adminAuth.user} onAdminLogout={handleAdminLogout} tabKey="pages">
                    <AdminEditHeaderFooter />
                  </AdminRouteGuard>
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
