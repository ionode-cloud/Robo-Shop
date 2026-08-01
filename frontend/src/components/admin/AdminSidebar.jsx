import { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  FiGrid, FiBox, FiShoppingBag, FiUsers,
  FiChevronRight, FiKey, FiLayers,
  FiZap, FiClock, FiStar, FiTruck, FiChevronDown, FiTag, FiMail, FiEye,
  FiMapPin, FiCheckCircle, FiXCircle, FiCornerUpLeft, FiDollarSign, FiSettings, FiMap, FiSliders, FiAlertTriangle, FiRefreshCw,
  FiMenu, FiX
} from 'react-icons/fi';

export default function AdminSidebar({ user, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();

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

  const [userViewOpen, setUserViewOpen] = useState(
    location.pathname === '/admin/edit-home' ||
    location.pathname === '/admin/edit-about' ||
    location.pathname === '/admin/edit-contact' ||
    location.pathname === '/admin/edit-header-footer'
  );

  const activeGrad = { background: 'linear-gradient(135deg, #2563EB, #06B6D4)' };

  const SidebarContent = () => (
    <aside className="w-64 h-screen flex flex-col bg-white border-r border-gray-200/80 shadow-sm">
      {/* Brand & Corporate Header */}
      <div className="flex items-center gap-3.5 px-6 py-5 border-b border-gray-100 bg-gray-50/50 shrink-0">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shadow-md shrink-0 border border-white/20"
          style={{ background: 'linear-gradient(135deg, #2563EB, #06B6D4)' }}
        >
          🤖
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-display font-black text-gray-900 text-sm leading-tight tracking-wider uppercase">ROBO-SHOP</p>
          <p className="text-[10px] text-gray-400 font-bold tracking-widest uppercase mt-0.5">Control Center</p>
        </div>
        {/* Close button on mobile */}
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden text-gray-400 hover:text-gray-700 transition-colors p-1.5 rounded-lg hover:bg-gray-100"
          aria-label="Close sidebar"
        >
          <FiX className="text-lg" />
        </button>
      </div>

      {/* Scrollable Navigation */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto admin-sidebar-scroll space-y-5">

        {/* SECTION 1: OVERVIEW */}
        <div className="space-y-1">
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
        </div>

        {/* SECTION 2: INVENTORY & DISCOUNTS */}
        <div className="space-y-1">
          <p className="text-[10px] font-black text-gray-400 tracking-widest uppercase px-3 mb-2">Inventory &amp; Discounts</p>

          {/* Products Dropdown */}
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
                  { to: '/admin/products', label: 'All Products', icon: FiBox },
                  { to: '/admin/best-offers', label: 'Best Offers', icon: FiZap },
                  { to: '/admin/new-arrivals', label: 'New Arrivals', icon: FiClock },
                  { to: '/admin/featured', label: 'Featured Items', icon: FiStar },
                ].map(sub => {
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
        </div>

        {/* SECTION 3: ORDER FULFILLMENT */}
        <div className="space-y-1">
          <p className="text-[10px] font-black text-gray-400 tracking-widest uppercase px-3 mb-2">Order Fulfillment</p>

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
                  { to: '/admin/orders', label: 'All Orders', icon: FiShoppingBag },
                  { to: '/admin/orders/packed', label: 'Packed Orders', icon: FiBox },
                  { to: '/admin/orders/shipped', label: 'Shipped Orders', icon: FiTruck },
                  { to: '/admin/orders/out-for-delivery', label: 'Out for Delivery', icon: FiMapPin },
                  { to: '/admin/orders/delayed', label: 'Delivery Delayed', icon: FiAlertTriangle },
                  { to: '/admin/orders/delivered', label: 'Delivered Orders', icon: FiCheckCircle },
                  { to: '/admin/orders/cancelled', label: 'Cancelled Orders', icon: FiXCircle },
                  { to: '/admin/orders/returned', label: 'Returned Orders', icon: FiCornerUpLeft },
                  { to: '/admin/delivery-zones', label: 'District Delivery & Fees', icon: FiDollarSign },
                ].map(sub => {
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
        </div>

        {/* SECTION 4: CONTENT & USERS */}
        <div className="space-y-1">
          <p className="text-[10px] font-black text-gray-400 tracking-widest uppercase px-3 mb-2">Content &amp; Access</p>

          <div>
            <button
              type="button"
              onClick={() => setUserViewOpen(!userViewOpen)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                location.pathname === '/admin/edit-home' ||
                location.pathname === '/admin/edit-about' ||
                location.pathname === '/admin/edit-contact' ||
                location.pathname === '/admin/edit-header-footer'
                  ? 'text-primary-600 bg-primary-50/80 border border-primary-100/60'
                  : 'text-gray-600 hover:text-primary-600 hover:bg-blue-50/60'
              }`}
            >
              <FiEye className="text-base shrink-0" />
              <span className="flex-1 text-left">Pages Management</span>
              <FiChevronDown className={`text-xs transition-transform duration-300 ${userViewOpen ? 'rotate-180' : ''}`} />
            </button>

            <div
              className="overflow-hidden transition-all duration-300"
              style={{ maxHeight: userViewOpen ? '200px' : '0', opacity: userViewOpen ? 1 : 0 }}
            >
              <div className="mt-1 pl-3.5 ml-3 space-y-1 border-l-2 border-gray-100">
                {[
                  { to: '/admin/edit-home', label: 'Home Page' },
                  { to: '/admin/edit-about', label: 'About Page' },
                  { to: '/admin/edit-contact', label: 'Contact Page Editor' },
                  { to: '/admin/edit-header-footer', label: 'Header & Footer' },
                ].map(sub => {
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
                      <span>{sub.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          </div>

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
            <span className="flex-1">B2B Contacts</span>
            <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
          </NavLink>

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
        </div>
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
        <SidebarContent />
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
            <SidebarContent />
          </div>
        </div>
      )}
    </>
  );
}
