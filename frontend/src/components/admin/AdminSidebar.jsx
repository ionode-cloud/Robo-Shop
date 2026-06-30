import { NavLink, useNavigate } from 'react-router-dom';
import {
  FiGrid, FiBox, FiShoppingBag, FiUsers,
  FiLogOut, FiChevronRight, FiExternalLink, FiKey, FiLayers,
  FiZap, FiClock, FiStar
} from 'react-icons/fi';

const NAV = [
  { to: '/admin/dashboard',     icon: FiGrid,        label: 'Dashboard'         },
  { to: '/admin/products',      icon: FiBox,         label: 'All Products'      },
  { to: '/admin/best-offers',   icon: FiZap,         label: 'The Best Offers'   },
  { to: '/admin/new-arrivals',  icon: FiClock,       label: 'New Arrivals'      },
  { to: '/admin/featured',      icon: FiStar,        label: 'Featured Products' },
  { to: '/admin/categories',    icon: FiLayers,      label: 'Categories'        },
  { to: '/admin/orders',        icon: FiShoppingBag, label: 'Orders'            },
  { to: '/admin/users',         icon: FiUsers,       label: 'Users'             },
  { to: '/admin/credentials',   icon: FiKey,         label: 'Credentials'       },
];

export default function AdminSidebar({ user, onLogout }) {
  const navigate = useNavigate();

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
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {NAV.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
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
            <span className="flex-1">{label}</span>
            <FiChevronRight className="text-xs opacity-0 group-hover:opacity-60 transition-opacity" />
          </NavLink>
        ))}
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
