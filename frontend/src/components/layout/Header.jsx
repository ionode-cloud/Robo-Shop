import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiShoppingCart, FiHeart, FiSearch, FiMenu, FiX,
  FiChevronDown, FiPhone, FiMail, FiUser, FiShoppingBag, FiMapPin, FiLogOut
} from 'react-icons/fi';
import { MdElectricBolt } from 'react-icons/md';
import { selectCartCount } from '../../store/cartSlice';
import { selectWishlistCount } from '../../store/wishlistSlice';

const navItems = [
  { label: 'Home', path: '/' },
  { label: 'About', path: '/about' },
  { label: 'Products', path: '/products' },
  { label: 'Contact Us', path: '/contact' },
];

export default function Header({ onAuthOpen }) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [user, setUser] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const cartCount = useSelector(selectCartCount);
  const wishlistCount = useSelector(selectWishlistCount);

  const checkUser = () => {
    const p = localStorage.getItem('user_profile');
    if (p) {
      try {
        setUser(JSON.parse(p));
      } catch {
        setUser(null);
      }
    } else {
      setUser(null);
    }
  };

  useEffect(() => {
    checkUser();
    window.addEventListener('userLogin', checkUser);
    window.addEventListener('userProfileUpdate', checkUser);
    return () => {
      window.removeEventListener('userLogin', checkUser);
      window.removeEventListener('userProfileUpdate', checkUser);
    };
  }, []);

  const handleUserLogout = () => {
    localStorage.removeItem('user_token');
    localStorage.removeItem('user_profile');
    setUser(null);
    navigate('/');
  };

  const handleNavClick = (e, item) => {
    if (item.hash) {
      e.preventDefault();
      if (location.pathname !== item.path) {
        navigate(item.path);
        setTimeout(() => {
          document.getElementById(item.hash)?.scrollIntoView({ behavior: 'smooth' });
        }, 300);
      } else {
        document.getElementById(item.hash)?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const isActive = (item) => {
    if (item.hash) return false;
    return location.pathname === item.path;
  };

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/products?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
      setMobileOpen(false);
    }
  };

  return (
    <>
      <header
        className={`sticky top-0 z-50 bg-white transition-all duration-300 ${
          isScrolled ? 'shadow-lg shadow-blue-100/50' : 'shadow-sm'
        }`}
      >
        {/* ════════════════════════════════════════════
            ROW 1 — Logo | Search | Contact | Hamburger
            ════════════════════════════════════════════ */}
        <div className="border-b border-gray-100">
          <div className="container-custom">
            <div className="flex items-center gap-3 py-3">

              {/* ── Logo ── */}
              <Link to="/" className="flex items-center gap-2 flex-shrink-0">
                <div className="w-9 h-9 bg-blue-cyan rounded-lg flex items-center justify-center shadow-sm">
                  <MdElectricBolt className="text-white text-xl" />
                </div>
                <span className="font-display font-black text-2xl text-secondary leading-none">
                  Robo<span className="text-gradient">-Shop</span>
                </span>
              </Link>

              {/* ── Search Bar (hidden on mobile, shown sm+) ── */}
              <form
                onSubmit={handleSearch}
                className="hidden sm:flex flex-1 min-w-0"
              >
                <div className="flex w-full rounded-lg overflow-hidden border border-gray-200 focus-within:border-primary-500 focus-within:ring-1 focus-within:ring-primary-500 transition-all">
                  {/* Text input */}
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search ESP32, Arduino, Sensors..."
                    className="flex-1 px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 bg-white focus:outline-none min-w-0"
                  />
                  {/* Search button */}
                  <button
                    type="submit"
                    className="px-5 bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-white transition-colors flex-shrink-0 flex items-center justify-center"
                    aria-label="Search"
                  >
                    <FiSearch className="text-lg" />
                  </button>
                </div>
              </form>

              {/* ── Contact Info (desktop lg+) ── */}
              <div className="hidden lg:flex items-center gap-4 flex-shrink-0 text-sm text-gray-600 ml-2">
                <a
                  href="tel:+919876543210"
                  className="flex items-center gap-1.5 hover:text-primary-600 transition-colors whitespace-nowrap group"
                >
                  <FiPhone className="text-primary-600 text-base group-hover:scale-110 transition-transform" />
                  <span className="font-medium">+91 98765 43210</span>
                </a>
                <span className="text-gray-300 text-lg font-light select-none">|</span>
                <a
                  href="mailto:support@robo-shop.in"
                  className="flex items-center gap-1.5 hover:text-primary-600 transition-colors whitespace-nowrap group"
                >
                  <FiMail className="text-primary-600 text-base group-hover:scale-110 transition-transform" />
                  <span className="font-medium">support@robo-shop.in</span>
                </a>
              </div>

              {/* ── Wishlist & Cart icons (mobile/tablet only) ── */}
              <div className="lg:hidden ml-auto flex items-center gap-1">
                {/* Wishlist */}
                <Link
                  to="/wishlist"
                  className="relative p-2 text-gray-600 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                  aria-label="Wishlist"
                >
                  <FiHeart className="text-xl" />
                  {wishlistCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
                      {wishlistCount}
                    </span>
                  )}
                </Link>

                {/* Cart */}
                <Link
                  to="/cart"
                  className="relative p-2 text-gray-600 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                  aria-label="Cart"
                >
                  <FiShoppingCart className="text-xl" />
                  {cartCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-primary-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
                      {cartCount}
                    </span>
                  )}
                </Link>

                {/* Hamburger */}
                <button
                  className="p-2 text-gray-600 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors flex-shrink-0"
                  onClick={() => setMobileOpen(true)}
                  aria-label="Open menu"
                >
                  <FiMenu className="text-2xl" />
                </button>
              </div>

            </div>

            {/* ── Mobile-only full-width search (below logo row) ── */}
            <div className="sm:hidden pb-3">
              <form onSubmit={handleSearch}>
                <div className="flex rounded-lg overflow-hidden border border-gray-200 focus-within:border-primary-500 focus-within:ring-1 focus-within:ring-primary-500 transition-all">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search products..."
                    className="flex-1 px-4 py-2.5 text-sm bg-white focus:outline-none min-w-0"
                  />
                  <button
                    type="submit"
                    className="px-4 bg-primary-600 hover:bg-primary-700 text-white flex items-center justify-center transition-colors"
                  >
                    <FiSearch />
                  </button>
                </div>
              </form>
            </div>

          </div>
        </div>

        {/* ════════════════════════════════════════════
            ROW 2 — Desktop Nav bar (lg+)
            Nav links left  |  Wishlist · Cart · Sign In right
            ════════════════════════════════════════════ */}
        <nav className="hidden lg:block bg-white">
          <div className="container-custom flex items-center justify-between py-1.5">

            {/* Nav Links */}
            <ul className="flex items-center">
              {navItems.map(item => (
                <li key={item.label}>
                  <Link
                    to={item.hash ? `${item.path}#${item.hash}` : item.path}
                    onClick={(e) => handleNavClick(e, item)}
                    className={`px-4 py-2 text-sm font-semibold rounded-lg transition-all duration-200 block ${
                      isActive(item)
                        ? 'text-primary-600 bg-primary-50'
                        : 'text-gray-700 hover:text-primary-600 hover:bg-primary-50'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>

            {/* Right actions */}
            <div className="flex items-center gap-4">
              <Link
                to="/wishlist"
                className="flex items-center gap-1.5 text-sm text-gray-600 hover:text-primary-600 transition-colors"
              >
                <FiHeart className="text-base" />
                <span>Wishlist</span>
                {wishlistCount > 0 && (
                  <span className="badge-red">{wishlistCount}</span>
                )}
              </Link>

              <Link
                to="/cart"
                className="flex items-center gap-1.5 text-sm text-gray-600 hover:text-primary-600 transition-colors"
              >
                <FiShoppingCart className="text-base" />
                <span>Cart</span>
                {cartCount > 0 && (
                  <span className="badge-blue">{cartCount}</span>
                )}
              </Link>

              {user ? (
                <div className="relative">
                  <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="flex items-center gap-1.5 btn-primary text-sm py-2.5 px-5 font-semibold shrink-0"
                  >
                    <span>Hi, {user.fullName.split(' ')[0]}</span>
                    <FiChevronDown className={`text-xs transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`} />
                  </button>
                  
                  <AnimatePresence>
                    {dropdownOpen && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setDropdownOpen(false)} />
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 10 }}
                          className="absolute right-0 mt-2 w-48 bg-white border border-gray-100 rounded-xl shadow-xl z-50 overflow-hidden py-1.5"
                        >
                          {[
                            { label: 'My Profile', path: '/profile?tab=profile' },
                            { label: 'My Orders', path: '/profile?tab=orders' },
                            { label: 'My Address', path: '/profile?tab=address' },
                            { label: 'My Wishlist', path: '/wishlist' },
                          ].map(item => (
                            <Link
                              key={item.label}
                              to={item.path}
                              onClick={() => setDropdownOpen(false)}
                              className="block px-4 py-2 text-sm text-gray-700 hover:bg-primary-50 hover:text-primary-600 transition font-medium"
                            >
                              {item.label}
                            </Link>
                          ))}
                          <button
                            onClick={() => { setDropdownOpen(false); handleUserLogout(); }}
                            className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition border-t border-gray-50 mt-1 font-semibold"
                          >
                            Sign Out
                          </button>
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <button onClick={() => onAuthOpen('login')} className="btn-primary text-sm py-2 px-5 font-bold">
                  Sign In
                </button>
              )}
            </div>

          </div>
        </nav>
      </header>

      {/* ════════════════════════════════════════════
          MOBILE / TABLET SLIDE DRAWER
          ════════════════════════════════════════════ */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              className="fixed inset-0 bg-black/50 z-50 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
            />

            {/* Drawer panel */}
            <motion.div
              className="fixed top-0 left-0 h-full w-[300px] sm:w-80 bg-white z-50 shadow-2xl overflow-y-auto flex flex-col"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            >
              <div className="p-5 flex flex-col flex-1">

                {/* Drawer top: Logo + close */}
                <div className="flex items-center justify-between mb-5">
                  <Link
                    to="/"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-2"
                  >
                    <div className="w-8 h-8 bg-blue-cyan rounded-lg flex items-center justify-center">
                      <MdElectricBolt className="text-white" />
                    </div>
                    <span className="font-display font-black text-xl text-secondary">
                      Robo<span className="text-gradient">-Shop</span>
                    </span>
                  </Link>
                  <button
                    onClick={() => setMobileOpen(false)}
                    className="p-2 text-gray-500 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    aria-label="Close menu"
                  >
                    <FiX className="text-xl" />
                  </button>
                </div>



                {/* Nav links */}
                <ul className="space-y-0.5 mb-5">
                  {navItems.map(item => (
                    <li key={item.label}>
                      <Link
                        to={item.hash ? `${item.path}#${item.hash}` : item.path}
                        onClick={(e) => { handleNavClick(e, item); setMobileOpen(false); }}
                        className={`flex items-center px-4 py-3 rounded-xl font-semibold text-sm transition-all ${
                          isActive(item)
                            ? 'text-primary-600 bg-primary-50'
                            : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                        }`}
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>

                {/* Wishlist & Cart */}
                <div className="flex gap-3 mb-5">
                  <Link
                    to="/wishlist"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:text-primary-600 hover:border-primary-300 hover:bg-primary-50 transition-all"
                  >
                    <FiHeart />
                    Wishlist
                    {wishlistCount > 0 && <span className="badge-red">{wishlistCount}</span>}
                  </Link>
                  <Link
                    to="/cart"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 hover:text-primary-600 hover:border-primary-300 hover:bg-primary-50 transition-all"
                  >
                    <FiShoppingCart />
                    Cart
                    {cartCount > 0 && <span className="badge-blue">{cartCount}</span>}
                  </Link>
                </div>

                {/* Sign In / Profile dropdown on Mobile */}
                <div className="mt-auto border-t border-gray-100 pt-4">
                  {user ? (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2.5 px-3 py-2 bg-primary-50/50 rounded-xl">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 text-white font-bold flex items-center justify-center text-sm shrink-0 overflow-hidden">
                          {user.avatar ? <img src={user.avatar} alt="User profile" className="w-full h-full object-cover" /> : user.fullName[0].toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-gray-800 truncate">Hi, {user.fullName}</p>
                          <p className="text-[10px] text-gray-400 truncate">{user.email}</p>
                        </div>
                      </div>
                      
                      <div className="flex flex-col gap-2">
                        <Link to="/profile?tab=profile" onClick={() => setMobileOpen(false)} className="px-4 py-2.5 text-left text-xs bg-gray-50 hover:bg-primary-50 rounded-xl text-gray-700 font-semibold transition flex items-center gap-2">
                          <FiUser className="text-primary-600 text-sm" /> Profile
                        </Link>
                        <Link to="/profile?tab=orders" onClick={() => setMobileOpen(false)} className="px-4 py-2.5 text-left text-xs bg-gray-50 hover:bg-primary-50 rounded-xl text-gray-700 font-semibold transition flex items-center gap-2">
                          <FiShoppingBag className="text-primary-600 text-sm" /> Orders
                        </Link>
                        <Link to="/profile?tab=address" onClick={() => setMobileOpen(false)} className="px-4 py-2.5 text-left text-xs bg-gray-50 hover:bg-primary-50 rounded-xl text-gray-700 font-semibold transition flex items-center gap-2">
                          <FiMapPin className="text-primary-600 text-sm" /> Address
                        </Link>
                        <button onClick={() => { setMobileOpen(false); handleUserLogout(); }} className="px-4 py-2.5 text-left text-xs bg-red-50 hover:bg-red-100 text-red-600 rounded-xl font-bold transition flex items-center gap-2 mt-1">
                          <FiLogOut className="text-red-500 text-sm" /> Logout
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => { setMobileOpen(false); onAuthOpen('login'); }}
                      className="btn-primary w-full text-center block py-3"
                    >
                      Sign In
                    </button>
                  )}
                </div>

              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
