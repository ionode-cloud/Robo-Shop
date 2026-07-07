import { useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  FiGrid, FiBox, FiShoppingBag, FiUsers,
  FiLogOut, FiChevronRight, FiExternalLink, FiKey, FiLayers,
  FiZap, FiClock, FiStar, FiTruck, FiChevronDown, FiTag, FiMail, FiEye,
  FiMapPin, FiCheckCircle, FiXCircle, FiCornerUpLeft, FiDollarSign, FiSettings, FiMap, FiSliders, FiAlertTriangle
} from 'react-icons/fi';

export default function AdminSidebar({ user, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();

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

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    onLogout();
    navigate('/admin/login');
  };

  const activeGrad = { background: 'linear-gradient(135deg, #2563EB, #06B6D4)' };

  return (
    <aside
      className="w-64 min-h-screen flex flex-col fixed left-0 top-0 z-40 border-r border-white/5 shadow-2xl"
      style={{ background: 'linear-gradient(180deg, #090d16 0%, #111827 100%)' }}
    >
      {/* Brand & Corporate Header */}
      <div className="flex items-center gap-3.5 px-6 py-5 border-b border-white/5 bg-black/10">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shadow-lg shrink-0 border border-white/10"
          style={{ background: 'linear-gradient(135deg, #2563EB, #06B6D4)' }}
        >
          🤖
        </div>
        <div>
          <p className="font-display font-black text-white text-sm leading-tight tracking-wider uppercase">ROBO-SHOP</p>
          <p className="text-[10px] text-gray-500 font-bold tracking-widest uppercase mt-0.5">Control Center</p>
        </div>
      </div>

      {/* Structured Group Navigation */}
      <nav className="flex-grow px-4 py-5 space-y-6 overflow-y-auto max-h-[calc(100vh-195px)] custom-scrollbar">
        
        {/* SECTION 1: CORE PANEL */}
        <div className="space-y-2">
          <p className="text-[10px] font-black text-gray-500 tracking-widest uppercase px-3.5 mb-2">Overview</p>
          
          <NavLink
            to="/admin/dashboard"
            className={({ isActive }) =>
              `flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                isActive ? 'text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`
            }
            style={({ isActive }) => (isActive ? activeGrad : {})}
          >
            <FiGrid className="text-base shrink-0" />
            <span className="flex-1">Dashboard Stats</span>
            <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
          </NavLink>

          <NavLink
            to="/admin/users"
            className={({ isActive }) =>
              `flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                isActive ? 'text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/5'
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
              `flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                isActive ? 'text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`
            }
            style={({ isActive }) => (isActive ? activeGrad : {})}
          >
            <FiKey className="text-base shrink-0" />
            <span className="flex-1">Admin Roles</span>
            <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
          </NavLink>
        </div>

        {/* SECTION 2: INVENTORY & DISCOUNTS */}
        <div className="space-y-2">
          <p className="text-[10px] font-black text-gray-500 tracking-widest uppercase px-3.5 mb-2">Inventory & Discounts</p>
          
          {/* Products Dropdown */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setProductsOpen(!productsOpen)}
              className={`w-full flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                location.pathname.startsWith('/admin/products') ||
                location.pathname === '/admin/best-offers' ||
                location.pathname === '/admin/new-arrivals' ||
                location.pathname === '/admin/featured'
                  ? 'text-white bg-white/5 border border-white/5'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <FiBox className="text-base shrink-0" />
              <span className="flex-1 text-left">Products Catalog</span>
              <FiChevronDown className={`text-xs transition-transform duration-200 ${productsOpen ? 'rotate-180' : ''}`} />
            </button>

            {productsOpen && (
              <div className="pl-4 mt-1.5 space-y-1.5 bg-black/10 rounded-xl p-1.5 border border-white/5">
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
                      className={`flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-all ${
                        isSubActive ? 'text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
                      }`}
                      style={isSubActive ? activeGrad : {}}
                    >
                      <SubIcon className="text-xs shrink-0" />
                      <span>{sub.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            )}
          </div>

          <NavLink
            to="/admin/categories"
            className={({ isActive }) =>
              `flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                isActive ? 'text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`
            }
            style={({ isActive }) => (isActive ? activeGrad : {})}
          >
            <FiLayers className="text-base shrink-0" />
            <span className="flex-1">Category & Badges</span>
            <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
          </NavLink>

          <NavLink
            to="/admin/discounts"
            className={({ isActive }) =>
              `flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                isActive ? 'text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`
            }
            style={({ isActive }) => (isActive ? activeGrad : {})}
          >
            <FiTag className="text-base shrink-0" />
            <span className="flex-1">Discount Coupons</span>
            <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
          </NavLink>
        </div>

        {/* SECTION 3: fulfillment & delivery */}
        <div className="space-y-2">
          <p className="text-[10px] font-black text-gray-500 tracking-widest uppercase px-3.5 mb-2">Order Fulfillment</p>

          {/* Orders Collapsible Status pages */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setOrdersOpen(!ordersOpen)}
              className={`w-full flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                location.pathname.startsWith('/admin/orders') ||
                location.pathname === '/admin/delivery-fees' ||
                location.pathname === '/admin/delivery-settings' ||
                location.pathname === '/admin/delivery-zones' ||
                location.pathname === '/admin/courier-partners'
                  ? 'text-white bg-white/5 border border-white/5'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <FiShoppingBag className="text-base shrink-0" />
              <span className="flex-1 text-left">Orders & Logistics</span>
              <FiChevronDown className={`text-xs transition-transform duration-200 ${ordersOpen ? 'rotate-180' : ''}`} />
            </button>

            {ordersOpen && (
              <div className="pl-3 mt-1.5 space-y-1.5 bg-black/10 rounded-xl p-1.5 border border-white/5">
                {[
                  { to: '/admin/orders', label: 'All Orders', icon: FiShoppingBag },
                  { to: '/admin/orders/pending', label: 'Pending Orders', icon: FiClock },
                  { to: '/admin/orders/processing', label: 'Processing', icon: FiSliders },
                  { to: '/admin/orders/packed', label: 'Packed Orders', icon: FiBox },
                  { to: '/admin/orders/shipped', label: 'Shipped Orders', icon: FiTruck },
                  { to: '/admin/orders/out-for-delivery', label: 'Out for Delivery', icon: FiMapPin },
                  { to: '/admin/orders/delivered', label: 'Delivered', icon: FiCheckCircle },
                  { to: '/admin/orders/delayed', label: 'Delayed Alerts', icon: FiAlertTriangle },
                  { to: '/admin/orders/cancelled', label: 'Cancelled', icon: FiXCircle },
                  { to: '/admin/orders/returned', label: 'Returned', icon: FiCornerUpLeft },
                  { to: '/admin/delivery-fees', label: 'Delivery Fees', icon: FiDollarSign },
                  { to: '/admin/delivery-settings', label: 'Delivery Settings', icon: FiSettings },
                  { to: '/admin/delivery-zones', label: 'Delivery Zones', icon: FiMap },
                  { to: '/admin/courier-partners', label: 'Courier Partners', icon: FiUsers },
                ].map(sub => {
                  const SubIcon = sub.icon;
                  const isSubActive = location.pathname === sub.to;
                  return (
                    <NavLink
                      key={sub.to}
                      to={sub.to}
                      className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        isSubActive ? 'text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
                      }`}
                      style={isSubActive ? activeGrad : {}}
                    >
                      <SubIcon className="text-xs shrink-0" />
                      <span>{sub.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* SECTION 4: CLIENT SITE CONTENT */}
        <div className="space-y-2">
          <p className="text-[10px] font-black text-gray-500 tracking-widest uppercase px-3.5 mb-2">Content Manager</p>

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setUserViewOpen(!userViewOpen)}
              className={`w-full flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                location.pathname === '/admin/edit-home' ||
                location.pathname === '/admin/edit-about' ||
                location.pathname === '/admin/edit-contact' ||
                location.pathname === '/admin/edit-header-footer'
                  ? 'text-white bg-white/5 border border-white/5'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <FiEye className="text-base shrink-0" />
              <span className="flex-1 text-left">Pages Management</span>
              <FiChevronDown className={`text-xs transition-transform duration-200 ${userViewOpen ? 'rotate-180' : ''}`} />
            </button>

            {userViewOpen && (
              <div className="pl-4 mt-1.5 space-y-1.5 bg-black/10 rounded-xl p-1.5 border border-white/5">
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
                      className={`flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        isSubActive ? 'text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
                      }`}
                      style={isSubActive ? activeGrad : {}}
                    >
                      <span>{sub.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            )}
          </div>

          <NavLink
            to="/admin/contact"
            className={({ isActive }) =>
              `flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                isActive ? 'text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/5'
              }`
            }
            style={({ isActive }) => (isActive ? activeGrad : {})}
          >
            <FiMail className="text-base shrink-0" />
            <span className="flex-1">B2B Contacts</span>
            <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
          </NavLink>
        </div>

      </nav>

      {/* External website link */}
      <div className="px-4 py-2.5 bg-black/5">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-xs font-bold text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-all duration-200"
        >
          <FiExternalLink className="text-sm shrink-0" />
          <span>Launch Live Store</span>
        </a>
      </div>

      {/* User info & Logout Block */}
      <div className="px-4 py-4 border-t border-white/5 bg-black/20">
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white/5 mb-2 border border-white/5">
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-md border border-white/10"
            style={{ background: 'linear-gradient(135deg, #2563EB, #06B6D4)' }}
          >
            {user?.fullName?.[0]?.toUpperCase() || 'A'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-xs font-semibold truncate leading-tight">{user?.fullName || 'Administrator'}</p>
            <p className="text-gray-500 text-[10px] truncate">{user?.email || 'admin@roboshop.com'}</p>
          </div>
        </div>
        <button
          onClose={handleLogout}
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all duration-200"
        >
          <FiLogOut className="text-sm" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
