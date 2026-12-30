import { useState, useEffect, useMemo } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  FiGrid, FiBox, FiShoppingBag, FiUsers,
  FiChevronRight, FiKey, FiLayers,
  FiZap, FiClock, FiStar, FiTruck, FiChevronDown, FiTag, FiEye,
  FiMapPin, FiCheckCircle, FiXCircle, FiCornerUpLeft, FiDollarSign, FiAlertTriangle, FiRefreshCw,
  FiMenu, FiX, FiMail, FiShield
} from 'react-icons/fi';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { canAccessTab, isFullAdmin } from '../../config/adminTabs';

export default function AdminSidebar({ user }) {
  const location = useLocation();
  const [pendingSubAdminCount, setPendingSubAdminCount] = useState(0);

  const effectiveUser = useMemo(() => {
    if (user) return user;
    try {
      const raw = localStorage.getItem('admin_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, [user]);

  const fullAdmin = isFullAdmin(effectiveUser);
  const canTab = (tabKey) => canAccessTab(effectiveUser, tabKey);

  useEffect(() => {
    if (!fullAdmin) {
      setPendingSubAdminCount(0);
      return;
    }
    let mounted = true;
    const fetchPendingCount = async () => {
      try {
        const { data } = await api.get('/admin/subadmin-requests?status=pending');
        if (mounted) {
          setPendingSubAdminCount(Number(data?.counts?.pending || 0));
        }
      } catch {
        // Ignore transient badge fetch errors
      }
    };
    fetchPendingCount();
    const socket = getSocket();
    socket.on('subadmin_requests_update', fetchPendingCount);
    return () => {
      mounted = false;
      socket.off('subadmin_requests_update', fetchPendingCount);
    };
  }, [fullAdmin]);

  // Mobile sidebar open state
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close sidebar on route change (mobile)
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Close sidebar on Escape key
  useEffect(() => {
    const handleKey = (e) => { if (e.key === 'Escape') setMobileOpen(false); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, []);

  // Prevent body scroll when mobile sidebar is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  // Collapsible sections state
  const [productsOpen, setProductsOpen] = useState(
    location.pathname === '/admin/products' ||
    location.pathname === '/admin/best-offers' ||
    location.pathname === '/admin/new-arrivals' ||
    location.pathname === '/admin/featured'
  );

  const [ordersOpen, setOrdersOpen] = useState(
    location.pathname.startsWith('/admin/orders') ||
    location.pathname === '/admin/delivery-fees' ||
    location.pathname === '/admin/delivery-settings' ||
    location.pathname === '/admin/delivery-zones' ||
    location.pathname === '/admin/courier-partners'
  );

  const activeGrad = { background: 'linear-gradient(135deg, #2563EB, #06B6D4)' };

  const sidebarContent = (
    <aside className="w-64 h-screen flex flex-col bg-white border-r border-gray-200/80 shadow-sm">
      {/* Brand & Corporate Header */}
      <div className="relative flex items-center justify-center px-3 py-4 border-b border-gray-100 bg-gray-50/50 shrink-0">
        <div className="w-full flex items-center justify-center gap-2 select-none">
          <span className="w-9 h-9 rounded-full bg-white border border-gray-200/90 shadow-xs flex items-center justify-center overflow-hidden shrink-0">
            <img
              src="/images/componentsdukan-circle.png"
              alt="ComponentsDukan"
              className="w-full h-full object-contain p-0.5"
            />
          </span>
          <span className="font-sans font-black text-base tracking-tight leading-none">
            <span style={{ color: '#0E1A30' }}>Components</span>
            <span style={{ color: '#F86506' }}>Dukan</span>
          </span>
        </div>
        {/* Close button on mobile */}
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden absolute right-2 top-2 text-gray-400 hover:text-gray-700 transition-colors p-1.5 rounded-lg hover:bg-gray-100"
          aria-label="Close sidebar"
        >
          <FiX className="text-lg" />
        </button>
      </div>

      {/* Scrollable Navigation */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto admin-sidebar-scroll space-y-5">

        {/* SECTION 1: OVERVIEW */}
        {(canTab('dashboard') || canTab('revenue')) && (
          <div className="space-y-1">
            {canTab('dashboard') && (
              <NavLink
                to="/admin/dashboard"
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                    isActive ? 'text-white shadow-md shadow-blue-500/20' : 'text-gray-600 hover:text-primary-600 hover:bg-blue-50/60'
                  }`
                }
                style={({ isActive }) => (isActive ? activeGrad : {})}
              >
                <FiGrid className="text-base shrink-0" />
                <span className="flex-1">Dashboard Stats</span>
                <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
              </NavLink>
            )}

            {canTab('revenue') && (
              <NavLink
                to="/admin/revenue"
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                    isActive ? 'text-white shadow-md shadow-blue-500/20' : 'text-gray-600 hover:text-primary-600 hover:bg-blue-50/60'
                  }`
                }
                style={({ isActive }) => (isActive ? activeGrad : {})}
              >
                <FiDollarSign className="text-base shrink-0" />
                <span className="flex-1">Revenue &amp; Bills</span>
                <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
              </NavLink>
            )}
          </div>
        )}

        {/* SECTION 2: INVENTORY & DISCOUNTS */}
        {(canTab('products') ||
          canTab('best-offers') ||
          canTab('new-arrivals') ||
          canTab('featured') ||
          canTab('restock') ||
          canTab('categories') ||
          canTab('discounts') ||
          canTab('price-details')) && (
        <div className="space-y-1">
          <p className="text-[10px] font-black text-gray-400 tracking-widest uppercase px-3 mb-2">Inventory &amp; Discounts</p>

          {/* Products Dropdown */}
          {(canTab('products') || canTab('best-offers') || canTab('new-arrivals') || canTab('featured')) && (
          <div>
            <button
              type="button"
              onClick={() => setProductsOpen(!productsOpen)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                location.pathname.startsWith('/admin/products') ||
                location.pathname === '/admin/best-offers' ||
                location.pathname === '/admin/new-arrivals' ||
                location.pathname === '/admin/featured'
                  ? 'text-primary-600 bg-primary-50/80 border border-primary-100/60'
                  : 'text-gray-600 hover:text-primary-600 hover:bg-blue-50/60'
              }`}
            >
              <FiBox className="text-base shrink-0" />
              <span className="flex-1 text-left">Products Catalog</span>
              <FiChevronDown className={`text-xs transition-transform duration-300 ${productsOpen ? 'rotate-180' : ''}`} />
            </button>

            <div
              className="overflow-hidden transition-all duration-300"
              style={{ maxHeight: productsOpen ? '200px' : '0', opacity: productsOpen ? 1 : 0 }}
            >
              <div className="mt-1 pl-3.5 ml-3 space-y-1 border-l-2 border-gray-100">
                {[
                  { key: 'products', to: '/admin/products', label: 'All Products', icon: FiBox },
                  { key: 'best-offers', to: '/admin/best-offers', label: 'Best Offers', icon: FiZap },
                  { key: 'new-arrivals', to: '/admin/new-arrivals', label: 'New Arrivals', icon: FiClock },
                  { key: 'featured', to: '/admin/featured', label: 'Featured Items', icon: FiStar },
                ].filter((sub) => canTab(sub.key)).map(sub => {
                  const SubIcon = sub.icon;
                  const isSubActive = location.pathname === sub.to;
                  return (
                    <NavLink
                      key={sub.to}
                      to={sub.to}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isSubActive ? 'text-white shadow-sm' : 'text-gray-600 hover:text-primary-600 hover:bg-blue-50/60'
                      }`}
                      style={isSubActive ? activeGrad : {}}
                    >
                      <SubIcon className="text-xs shrink-0" />
                      <span>{sub.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          </div>
          )}

          {canTab('restock') && (
          <NavLink
            to="/admin/restock"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                isActive ? 'text-white shadow-md shadow-amber-500/20' : 'text-gray-600 hover:text-amber-600 hover:bg-amber-50/60'
              }`
            }
            style={({ isActive }) => (isActive ? { background: 'linear-gradient(135deg, #F59E0B, #EA580C)' } : {})}
          >
            <FiRefreshCw className="text-base shrink-0" />
            <span className="flex-1">Restock Section</span>
            <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
          </NavLink>
          )}

          {canTab('categories') && (
          <NavLink
            to="/admin/categories"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                isActive ? 'text-white shadow-md shadow-blue-500/20' : 'text-gray-600 hover:text-primary-600 hover:bg-blue-50/60'
              }`
            }
            style={({ isActive }) => (isActive ? activeGrad : {})}
          >
            <FiLayers className="text-base shrink-0" />
            <span className="flex-1">Category &amp; Badges</span>
            <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
          </NavLink>
          )}

          {canTab('discounts') && (
          <NavLink
            to="/admin/discounts"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                isActive ? 'text-white shadow-md shadow-blue-500/20' : 'text-gray-600 hover:text-primary-600 hover:bg-blue-50/60'
              }`
            }
            style={({ isActive }) => (isActive ? activeGrad : {})}
          >
            <FiTag className="text-base shrink-0" />
            <span className="flex-1">Discount Coupons</span>
            <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
          </NavLink>
          )}

          {/* Price Details (Platform & Extra Fees) */}
          {canTab('price-details') && (
          <NavLink
            to="/admin/price-details"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                isActive ? 'text-white shadow-md shadow-blue-500/20' : 'text-gray-600 hover:text-primary-600 hover:bg-blue-50/60'
              }`
            }
            style={({ isActive }) => (isActive ? activeGrad : {})}
          >
            <FiDollarSign className="text-base shrink-0" />
            <span className="flex-1">Price Details</span>
            <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
          </NavLink>
          )}
        </div>
        )}

        {/* SECTION 3: ORDER FULFILLMENT */}
        {(canTab('orders') || canTab('delivery-zones') || canTab('contact')) && (
        <div className="space-y-1">
          <p className="text-[10px] font-black text-gray-400 tracking-widest uppercase px-3 mb-2">Order Fulfillment</p>

          {(canTab('orders') || canTab('delivery-zones')) && (
          <div>
            <button
              type="button"
              onClick={() => setOrdersOpen(!ordersOpen)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                location.pathname.startsWith('/admin/orders') ||
                location.pathname === '/admin/delivery-fees' ||
                location.pathname === '/admin/delivery-settings' ||
                location.pathname === '/admin/delivery-zones' ||
                location.pathname === '/admin/courier-partners'
                  ? 'text-primary-600 bg-primary-50/80 border border-primary-100/60'
                  : 'text-gray-600 hover:text-primary-600 hover:bg-blue-50/60'
              }`}
            >
              <FiShoppingBag className="text-base shrink-0" />
              <span className="flex-1 text-left">Orders &amp; Logistics</span>
              <FiChevronDown className={`text-xs transition-transform duration-300 ${ordersOpen ? 'rotate-180' : ''}`} />
            </button>

            <div
              className="overflow-hidden transition-all duration-300"
              style={{ maxHeight: ordersOpen ? '600px' : '0', opacity: ordersOpen ? 1 : 0 }}
            >
              <div className="mt-1 pl-3.5 ml-3 space-y-1 border-l-2 border-gray-100">
                {[
                  { key: 'orders', to: '/admin/orders', label: 'All Orders', icon: FiShoppingBag },
                  { key: 'orders', to: '/admin/orders/packed', label: 'Packed Orders', icon: FiBox },
                  { key: 'orders', to: '/admin/orders/shipped', label: 'Shipped Orders', icon: FiTruck },
                  { key: 'orders', to: '/admin/orders/out-for-delivery', label: 'Out for Delivery', icon: FiMapPin },
                  { key: 'orders', to: '/admin/orders/delayed', label: 'Delivery Delayed', icon: FiAlertTriangle },
                  { key: 'orders', to: '/admin/orders/delivered', label: 'Delivered Orders', icon: FiCheckCircle },
                  { key: 'orders', to: '/admin/orders/cancelled', label: 'Cancelled Orders', icon: FiXCircle },
                  { key: 'orders', to: '/admin/orders/returned', label: 'Returned Orders', icon: FiCornerUpLeft },
                  { key: 'delivery-zones', to: '/admin/delivery-zones', label: 'District Delivery & Fees', icon: FiDollarSign },
                ].filter((sub) => canTab(sub.key)).map(sub => {
                  const SubIcon = sub.icon;
                  const isSubActive = location.pathname === sub.to;
                  return (
                    <NavLink
                      key={sub.to}
                      to={sub.to}
                      className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                        isSubActive ? 'text-white shadow-sm' : 'text-gray-600 hover:text-primary-600 hover:bg-blue-50/60'
                      }`}
                      style={isSubActive ? activeGrad : {}}
                    >
                      <SubIcon className="text-xs shrink-0" />
                      <span>{sub.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          </div>
          )}

          {canTab('contact') && (
          <NavLink
            to="/admin/contact"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                isActive ? 'text-white shadow-md shadow-blue-500/20' : 'text-gray-600 hover:text-primary-600 hover:bg-blue-50/60'
              }`
            }
            style={({ isActive }) => (isActive ? activeGrad : {})}
          >
            <FiMail className="text-base shrink-0" />
            <span className="flex-1">Bulk Order</span>
            <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
          </NavLink>
          )}
        </div>
        )}

        {/* SECTION 4: CONTENT & USERS */}
        {(canTab('pages') || canTab('users') || fullAdmin) && (
        <div className="space-y-1">
          <p className="text-[10px] font-black text-gray-400 tracking-widest uppercase px-3 mb-2">Content &amp; Access</p>

          {canTab('pages') && (
          <NavLink
            to="/admin/edit-home"
            className={() =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                location.pathname === '/admin/edit-home' ||
                location.pathname === '/admin/edit-about' ||
                location.pathname === '/admin/edit-contact' ||
                location.pathname === '/admin/edit-header-footer'
                  ? 'text-white shadow-md shadow-blue-500/20'
                  : 'text-gray-600 hover:text-primary-600 hover:bg-blue-50/60'
              }`
            }
            style={() =>
              location.pathname === '/admin/edit-home' ||
              location.pathname === '/admin/edit-about' ||
              location.pathname === '/admin/edit-contact' ||
              location.pathname === '/admin/edit-header-footer'
                ? activeGrad
                : {}
            }
          >
            <FiEye className="text-base shrink-0" />
            <span className="flex-1">Pages Management</span>
            <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
          </NavLink>
          )}

          {canTab('users') && (
          <NavLink
            to="/admin/users"
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                isActive ? 'text-white shadow-md shadow-blue-500/20' : 'text-gray-600 hover:text-primary-600 hover:bg-blue-50/60'
              }`
            }
            style={({ isActive }) => (isActive ? activeGrad : {})}
          >
            <FiUsers className="text-base shrink-0" />
            <span className="flex-1">Users Registry</span>
            <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
          </NavLink>
          )}

          {fullAdmin && (
            <>
              <NavLink
                to="/admin/credentials"
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                    isActive ? 'text-white shadow-md shadow-blue-500/20' : 'text-gray-600 hover:text-primary-600 hover:bg-blue-50/60'
                  }`
                }
                style={({ isActive }) => (isActive ? activeGrad : {})}
              >
                <FiKey className="text-base shrink-0" />
                <span className="flex-1">Admin Roles</span>
                <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
              </NavLink>

              <NavLink
                to="/admin/subadmin-access"
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                    isActive ? 'text-white shadow-md shadow-amber-500/20' : 'text-gray-600 hover:text-amber-600 hover:bg-amber-50/60'
                  }`
                }
                style={({ isActive }) => (isActive ? { background: 'linear-gradient(135deg, #F59E0B, #EA580C)' } : {})}
              >
                <FiShield className="text-base shrink-0" />
                <span className="flex-1">SubAdmin Access</span>
                {pendingSubAdminCount > 0 ? (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500 text-white">
                    {pendingSubAdminCount}
                  </span>
                ) : (
                  <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
                )}
              </NavLink>
            </>
          )}
        </div>
        )}

        {!fullAdmin && Array.isArray(effectiveUser?.allowedTabs) && effectiveUser.allowedTabs.length === 0 && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-semibold">
            No admin tabs are currently assigned to this Sub Admin account.
          </div>
        )}
      </nav>
    </aside>
  );

  return (
    <>
      {/* ── Mobile Hamburger Toggle ── */}
      <button
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed top-3.5 left-4 z-50 w-9 h-9 flex items-center justify-center rounded-xl shadow-md border border-gray-200/80 bg-white text-gray-700 hover:text-primary-600 transition-all duration-200 hover:scale-105"
        aria-label="Open sidebar"
      >
        <FiMenu className="text-lg" />
      </button>

      {/* ── Desktop Sidebar (always visible on lg+) ── */}
      <div className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:w-64">
        {sidebarContent}
      </div>

      {/* ── Mobile Sidebar Overlay ── */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Sidebar navigation"
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          {/* Sidebar panel */}
          <div
            className="relative flex flex-col w-64 max-w-[85vw] h-full shadow-2xl"
            style={{ animation: 'sidebarSlideIn 0.25s ease-out' }}
          >
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
