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
import api, { getMediaUrl } from '../../lib/api';
import { getSocket } from '../../lib/socket';

const navItems = [
  { label: 'Home', path: '/' },
  { label: 'About', path: '/about' },
  { label: 'Products', path: '/products' },
  { label: 'The Best Offers', path: '/offers' },
  { label: 'New Arrivals', path: '/new-arrivals' },
  { label: 'Featured Products', path: '/featured' },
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

  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Header dynamic settings
  const [announcement, setAnnouncement] = useState('');
  const [email, setEmail] = useState('support@robo-shop.in');
  const [phone, setPhone] = useState('+91 98765 43210');

  useEffect(() => {
    const fetchHeaderData = async () => {
      try {
        const { data } = await api.get('/content/header');
        const info = data.data || {};
        if (info.announcement !== undefined) setAnnouncement(info.announcement);
        if (info.email) setEmail(info.email);
        if (info.phone) setPhone(info.phone);
      } catch (err) {
        console.error('Failed to load header data:', err);
      }
    };
    fetchHeaderData();

    const socket = getSocket();
    const handleUpdate = () => fetchHeaderData();
    socket.on('site_content_update', handleUpdate);
    return () => {
      socket.off('site_content_update', handleUpdate);
    };
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSuggestions([]);
      return;
    }
    const delayDebounce = setTimeout(async () => {
      setSuggestionsLoading(true);
      try {
        const { data } = await api.get(`/products?search=${encodeURIComponent(searchQuery.trim())}&limit=6`);
        setSuggestions(data.products || []);
      } catch (err) {
        console.error('Error loading search suggestions:', err);
        setSuggestions([]);
      } finally {
        setSuggestionsLoading(false);
      }
    }, 300);
    return () => clearTimeout(delayDebounce);
  }, [searchQuery]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (!e.target.closest('#header-search-form')) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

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
            <div className="flex items-center gap-3 py-2">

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
                id="header-search-form"
                onSubmit={handleSearch}
                className="hidden sm:flex flex-1 min-w-0 relative"
              >
                <div className="flex w-full rounded-lg overflow-hidden border border-gray-200 focus-within:border-primary-500 focus-within:ring-1 focus-within:ring-primary-500 transition-all bg-white z-10">
                  {/* Text input */}
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => { setSearchQuery(e.target.value); setShowSuggestions(true); }}
                    onFocus={() => setShowSuggestions(true)}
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

                {/* Suggestions Dropdown */}
                <AnimatePresence>
                  {showSuggestions && searchQuery.trim() && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-gray-150 rounded-xl shadow-xl overflow-hidden z-50 max-h-96 overflow-y-auto"
                    >
                      {suggestionsLoading && suggestions.length === 0 ? (
                        <div className="flex items-center justify-center py-6 text-xs text-gray-400 font-semibold gap-2">
                          <div className="w-4.5 h-4.5 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
                          Searching products...
                        </div>
                      ) : suggestions.length === 0 ? (
                        <div className="p-4 text-center text-xs text-gray-400 font-semibold italic">
                          No matching products found
                        </div>
                      ) : (
                        <div className="divide-y divide-gray-50 py-1">
                          {suggestions.map(p => (
                            <Link
                              key={p._id || p.id}
                              to={`/products/${p._id || p.id}`}
                              onClick={() => {
                                setShowSuggestions(false);
                                setSearchQuery('');
                              }}
                              className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 transition group text-left"
                            >
                              <img
                                src={getMediaUrl(p.image)}
                                alt={p.name}
                                className="w-10 h-10 object-contain p-0.5 rounded-lg border border-gray-100 bg-white shrink-0 group-hover:scale-105 transition-transform"
                                onError={(e) => { e.target.src = '/favicon.svg'; }}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-bold text-gray-700 truncate group-hover:text-primary-600 transition-colors">
                                  {p.name}
                                </p>
                                <p className="text-[10px] text-gray-400 font-semibold uppercase">
                                  {p.category}
                                </p>
                              </div>
                              <span className="text-xs font-extrabold text-primary-600 shrink-0">
                                ₹{p.price.toLocaleString('en-IN')}
                              </span>
                            </Link>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </form>

              {/* ── Contact Info (desktop lg+) ── */}
              <div className="hidden lg:flex items-center gap-4 flex-shrink-0 text-sm text-gray-600 ml-2">
                <a
                  href={`tel:${phone}`}
                  className="flex items-center gap-1.5 hover:text-primary-600 transition-colors whitespace-nowrap group"
                >
                  <FiPhone className="text-primary-600 text-base group-hover:scale-110 transition-transform" />
                  <span className="font-medium">{phone}</span>
                </a>
                <span className="text-gray-300 text-lg font-light select-none">|</span>
                <a
                  href={`mailto:${email}`}
                  className="flex items-center gap-1.5 hover:text-primary-600 transition-colors whitespace-nowrap group"
                >
                  <FiMail className="text-primary-600 text-base group-hover:scale-110 transition-transform" />
                  <span className="font-medium">{email}</span>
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
          <div className="container-custom flex items-center justify-between py-1">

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

                {/* Unified Profile, Wishlist, Cart & Settings sidebar list */}
                <div className="pb-2 mb-2">
                  {user ? (
                    <div className="space-y-3">
                      {/* User display block */}
                      <div className="flex items-center gap-2.5 px-3 py-2 bg-primary-50/50 rounded-xl">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 text-white font-bold flex items-center justify-center text-sm shrink-0 overflow-hidden">
                          {user.avatar ? <img src={getMediaUrl(user.avatar)} alt="User profile" className="w-full h-full object-cover" /> : user.fullName[0].toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-gray-800 truncate">Hi, {user.fullName}</p>
                          <p className="text-[10px] text-gray-400 truncate">{user.email}</p>
                        </div>
                      </div>
                      
                      {/* Tabs List (Now matches the exact design/CSS of Nav Links!) */}
                      <div className="flex flex-col gap-0.5">
                        <Link
                          to="/profile?tab=profile"
                          onClick={() => setMobileOpen(false)}
                          className={`flex items-center px-4 py-3 rounded-xl font-semibold text-sm transition-all gap-2 ${
                            location.pathname === '/profile' && location.search.includes('tab=profile')
                              ? 'text-primary-600 bg-primary-50'
                              : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                          }`}
                        >
                          <FiUser className="text-sm shrink-0" />
                          <span>Profile</span>
                        </Link>
                        
                        <Link
                          to="/profile?tab=orders"
                          onClick={() => setMobileOpen(false)}
                          className={`flex items-center px-4 py-3 rounded-xl font-semibold text-sm transition-all gap-2 ${
                            location.pathname === '/profile' && location.search.includes('tab=orders')
                              ? 'text-primary-600 bg-primary-50'
                              : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                          }`}
                        >
                          <FiShoppingBag className="text-sm shrink-0" />
                          <span>Orders</span>
                        </Link>
                        
                        <Link
                          to="/profile?tab=address"
                          onClick={() => setMobileOpen(false)}
                          className={`flex items-center px-4 py-3 rounded-xl font-semibold text-sm transition-all gap-2 ${
                            location.pathname === '/profile' && location.search.includes('tab=address')
                              ? 'text-primary-600 bg-primary-50'
                              : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                          }`}
                        >
                          <FiMapPin className="text-sm shrink-0" />
                          <span>Address</span>
                        </Link>
                        
                        <Link
                          to="/wishlist"
                          onClick={() => setMobileOpen(false)}
                          className={`flex items-center px-4 py-3 rounded-xl font-semibold text-sm transition-all gap-2 ${
                            location.pathname === '/wishlist'
                              ? 'text-primary-600 bg-primary-50'
                              : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                          }`}
                        >
                          <FiHeart className="text-sm shrink-0" />
                          <span>Wishlist</span>
                          {wishlistCount > 0 && <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500 text-white">{wishlistCount}</span>}
                        </Link>
                        
                        <Link
                          to="/cart"
                          onClick={() => setMobileOpen(false)}
                          className={`flex items-center px-4 py-3 rounded-xl font-semibold text-sm transition-all gap-2 ${
                            location.pathname === '/cart'
                              ? 'text-primary-600 bg-primary-50'
                              : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                          }`}
                        >
                          <FiShoppingCart className="text-sm shrink-0" />
                          <span>Cart</span>
                          {cartCount > 0 && <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary-600 text-white">{cartCount}</span>}
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-0.5">
                      <button
                        onClick={() => { setMobileOpen(false); onAuthOpen('login'); }}
                        className="flex items-center px-4 py-3 rounded-xl font-semibold text-sm transition-all gap-2 text-white bg-primary-600 hover:bg-primary-700"
                      >
                        <FiUser className="text-sm shrink-0 text-white" />
                        <span>Sign In / Register</span>
                      </button>
                      
                      <Link
                        to="/wishlist"
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center px-4 py-3 rounded-xl font-semibold text-sm transition-all gap-2 ${
                          location.pathname === '/wishlist'
                            ? 'text-primary-600 bg-primary-50'
                            : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                        }`}
                      >
                        <FiHeart className="text-sm shrink-0" />
                        <span>Wishlist</span>
                        {wishlistCount > 0 && <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500 text-white">{wishlistCount}</span>}
                      </Link>
                      
                      <Link
                        to="/cart"
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center px-4 py-3 rounded-xl font-semibold text-sm transition-all gap-2 ${
                          location.pathname === '/cart'
                            ? 'text-primary-600 bg-primary-50'
                            : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                        }`}
                      >
                        <FiShoppingCart className="text-sm shrink-0" />
                        <span>Cart</span>
                        {cartCount > 0 && <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary-600 text-white">{cartCount}</span>}
                      </Link>
                    </div>
                  )}
                </div>

                {/* Nav links */}
                <ul className="space-y-0.5 mb-5 overflow-y-auto flex-1">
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
                  {user && (
                    <li className="mt-3 border-t border-gray-100 pt-3">
                      <button
                        onClick={() => { setMobileOpen(false); handleUserLogout(); }}
                        className="w-full px-4 py-3 text-left rounded-xl font-semibold text-sm text-red-600 hover:bg-red-50 transition flex items-center gap-2"
                      >
                        <FiLogOut className="text-red-500 text-sm" /> Logout
                      </button>
                    </li>
                  )}
                </ul>

              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
