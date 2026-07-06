import { useState } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  FiGrid, FiBox, FiShoppingBag, FiUsers,
  FiLogOut, FiChevronRight, FiExternalLink, FiKey, FiLayers,
  FiZap, FiClock, FiStar, FiTruck, FiChevronDown, FiTag, FiMail, FiEye
} from 'react-icons/fi';

const NAV = [
  { to: '/admin/dashboard',     icon: FiGrid,        label: 'Dashboard'         },
  { to: '/admin/products',      icon: FiBox,         label: 'Products'          },
  { to: '/admin/categories',    icon: FiLayers,      label: 'Categories'        },
  { to: '/admin/orders',        icon: FiShoppingBag, label: 'Orders'            },
  { to: '/admin/discounts',     icon: FiTag,         label: 'Discount'          },
  { to: '/admin/users',         icon: FiUsers,       label: 'Users'             },
  { to: '/admin/contact',       icon: FiMail,        label: 'Contact Us'        },
  { to: '/admin/user-view',     icon: FiEye,         label: 'User View'         },
  { to: '/admin/credentials',   icon: FiKey,         label: 'Credentials'       },
];

export default function AdminSidebar({ user, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();

  const [productsOpen, setProductsOpen] = useState(
    location.pathname === '/admin/products' ||
    location.pathname === '/admin/best-offers' ||
    location.pathname === '/admin/new-arrivals' ||
    location.pathname === '/admin/featured'
  );

  const [ordersOpen, setOrdersOpen] = useState(
    location.pathname === '/admin/orders' || location.pathname === '/admin/delivery-fees'
  );

  const [userViewOpen, setUserViewOpen] = useState(
    location.pathname === '/admin/edit-home' ||
    location.pathname === '/admin/edit-about' ||
    location.pathname === '/admin/edit-contact' ||
    location.pathname === '/admin/edit-header' ||
    location.pathname === '/admin/edit-footer'
  );

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    onLogout();
    navigate('/admin/login');
  };

  return (
    <aside
      className="w-60 min-h-screen flex flex-col fixed left-0 top-0 z-40"
      style={{ background: 'linear-gradient(180deg,#0f172a 0%,#1e293b 100%)' }}
    >
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shadow-lg shrink-0"
          style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
        >
          🤖
        </div>
        <div>
          <p className="font-display font-black text-white text-sm leading-tight">Robo-Shop</p>
          <p className="text-[10px] text-gray-400 font-medium tracking-widest uppercase">Admin</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-grow px-3 py-4 space-y-1 overflow-y-auto max-h-[calc(100vh-220px)] animate-fade-in">
        {NAV.map((item) => {
          // ── PRODUCTS COLLAPSIBLE DROPDOWN ──
          if (item.label === 'Products') {
            const isChildActive =
              location.pathname === '/admin/products' ||
              location.pathname === '/admin/best-offers' ||
              location.pathname === '/admin/new-arrivals' ||
              location.pathname === '/admin/featured';
            return (
              <div key="products-group" className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => setProductsOpen(!productsOpen)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group ${
                    isChildActive
                      ? 'text-white bg-white/5'
                      : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <FiBox className="text-base shrink-0" />
                  <span className="flex-1 text-left">Products</span>
                  <FiChevronDown className={`text-xs transition-transform duration-200 ${productsOpen ? 'rotate-180' : ''}`} />
                </button>

                {productsOpen && (
                  <div className="pl-4 space-y-0.5 transition-all">
                    <NavLink
                      to="/admin/products"
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-2 text-xs font-medium transition-all duration-200 ${
                          isActive
                            ? 'text-white'
                            : 'text-gray-400 hover:text-white hover:bg-white/5'
                        }`
                      }
                      style={({ isActive }) =>
                        isActive ? { background: 'linear-gradient(135deg,#2563EB,#06B6D4)' } : {}
                      }
                    >
                      <FiBox className="text-sm shrink-0" />
                      <span>All Products</span>
                    </NavLink>
                    <NavLink
                      to="/admin/best-offers"
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-2 text-xs font-medium transition-all duration-200 ${
                          isActive
                            ? 'text-white'
                            : 'text-gray-400 hover:text-white hover:bg-white/5'
                        }`
                      }
                      style={({ isActive }) =>
                        isActive ? { background: 'linear-gradient(135deg,#2563EB,#06B6D4)' } : {}
                      }
                    >
                      <FiZap className="text-sm shrink-0" />
                      <span>The Best Offers</span>
                    </NavLink>
                    <NavLink
                      to="/admin/new-arrivals"
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-2 text-xs font-medium transition-all duration-200 ${
                          isActive
                            ? 'text-white'
                            : 'text-gray-400 hover:text-white hover:bg-white/5'
                        }`
                      }
                      style={({ isActive }) =>
                        isActive ? { background: 'linear-gradient(135deg,#2563EB,#06B6D4)' } : {}
                      }
                    >
                      <FiClock className="text-sm shrink-0" />
                      <span>New Arrivals</span>
                    </NavLink>
                    <NavLink
                      to="/admin/featured"
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-2 text-xs font-medium transition-all duration-200 ${
                          isActive
                            ? 'text-white'
                            : 'text-gray-400 hover:text-white hover:bg-white/5'
                        }`
                      }
                      style={({ isActive }) =>
                        isActive ? { background: 'linear-gradient(135deg,#2563EB,#06B6D4)' } : {}
                      }
                    >
                      <FiStar className="text-sm shrink-0" />
                      <span>Featured Products</span>
                    </NavLink>
                  </div>
                )}
              </div>
            );
          }

          // ── ORDERS COLLAPSIBLE DROPDOWN ──
          if (item.label === 'Orders') {
            const isChildActive = location.pathname === '/admin/orders' || location.pathname === '/admin/delivery-fees';
            return (
              <div key="orders-group" className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => setOrdersOpen(!ordersOpen)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group ${
                    isChildActive
                      ? 'text-white bg-white/5'
                      : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <FiShoppingBag className="text-base shrink-0" />
                  <span className="flex-1 text-left">Orders</span>
                  <FiChevronDown className={`text-xs transition-transform duration-200 ${ordersOpen ? 'rotate-180' : ''}`} />
                </button>
                
                {ordersOpen && (
                  <div className="pl-4 space-y-0.5 transition-all">
                    <NavLink
                      to="/admin/orders"
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-2 text-xs font-medium transition-all duration-200 ${
                          isActive
                            ? 'text-white'
                            : 'text-gray-400 hover:text-white hover:bg-white/5'
                        }`
                      }
                      style={({ isActive }) =>
                        isActive ? { background: 'linear-gradient(135deg,#2563EB,#06B6D4)' } : {}
                      }
                    >
                      <FiShoppingBag className="text-sm shrink-0" />
                      <span>All Orders</span>
                    </NavLink>
                    <NavLink
                      to="/admin/delivery-fees"
                      className={({ isActive }) =>
                        `flex items-center gap-3 px-4 py-2 text-xs font-medium transition-all duration-200 ${
                          isActive
                            ? 'text-white'
                            : 'text-gray-400 hover:text-white hover:bg-white/5'
                        }`
                      }
                      style={({ isActive }) =>
                        isActive ? { background: 'linear-gradient(135deg,#2563EB,#06B6D4)' } : {}
                      }
                    >
                      <FiTruck className="text-sm shrink-0" />
                      <span>Delivery Fees</span>
                    </NavLink>
                  </div>
                )}
              </div>
            );
          }

          // ── USER VIEW COLLAPSIBLE DROPDOWN ──
          if (item.label === 'User View') {
            const isChildActive =
              location.pathname === '/admin/edit-home' ||
              location.pathname === '/admin/edit-about' ||
              location.pathname === '/admin/edit-contact' ||
              location.pathname === '/admin/edit-header' ||
              location.pathname === '/admin/edit-footer';
            return (
              <div key="user-view-group" className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => setUserViewOpen(!userViewOpen)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group ${
                    isChildActive
                      ? 'text-white bg-white/5'
                      : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <FiEye className="text-base shrink-0" />
                  <span className="flex-1 text-left">User View</span>
                  <FiChevronDown className={`text-xs transition-transform duration-200 ${userViewOpen ? 'rotate-180' : ''}`} />
                </button>

                {userViewOpen && (
                  <div className="pl-4 space-y-0.5 transition-all animate-fade-in">
                    {[
                      { to: '/admin/edit-home', label: 'Home' },
                      { to: '/admin/edit-about', label: 'About' },
                      { to: '/admin/edit-contact', label: 'Contact Us' },
                      { to: '/admin/edit-header', label: 'Header' },
                      { to: '/admin/edit-footer', label: 'Footer' },
                    ].map(subItem => (
                      <NavLink
                        key={subItem.to}
                        to={subItem.to}
                        className={({ isActive }) =>
                          `flex items-center gap-3 px-4 py-2 text-xs font-medium transition-all duration-200 ${
                            isActive
                              ? 'text-white'
                              : 'text-gray-400 hover:text-white hover:bg-white/5'
                          }`
                        }
                        style={({ isActive }) =>
                          isActive ? { background: 'linear-gradient(135deg,#2563EB,#06B6D4)' } : {}
                        }
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />
                        <span>{subItem.label}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          }

          // Default rendering
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group ${
                  isActive
                    ? 'text-white shadow-lg'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`
              }
              style={({ isActive }) =>
                isActive ? { background: 'linear-gradient(135deg,#2563EB,#06B6D4)' } : {}
              }
            >
              <Icon className="text-base shrink-0" />
              <span className="flex-1">{item.label}</span>
              <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
            </NavLink>
          );
        })}
      </nav>

      {/* View Store link */}
      <div className="px-3 pb-2">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-medium text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-all duration-200"
        >
          <FiExternalLink className="text-sm shrink-0" />
          View Store
        </a>
      </div>

      {/* User + Logout */}
      <div className="px-3 py-3 border-t border-white/10">
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/5 mb-1">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0"
            style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
          >
            {user?.fullName?.[0]?.toUpperCase() || 'A'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-xs font-semibold truncate">{user?.fullName || 'Admin'}</p>
            <p className="text-gray-500 text-[10px] truncate">{user?.email || ''}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all duration-200"
        >
          <FiLogOut className="text-sm" />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
