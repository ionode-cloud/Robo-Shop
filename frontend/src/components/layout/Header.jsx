import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiShoppingCart, FiHeart, FiSearch, FiMenu, FiX,
  FiChevronDown, FiPhone, FiMail, FiUser, FiShoppingBag, FiMapPin, FiLogOut,
  FiClock, FiTrendingUp, FiArrowRight
} from 'react-icons/fi';
import { MdElectricBolt } from 'react-icons/md';
import { selectCartCount, openDrawer } from '../../store/cartSlice';
import { selectWishlistCount } from '../../store/wishlistSlice';
import api, { getMediaUrl } from '../../lib/api';
import { handleUserLogoutSession } from '../../lib/authSession';

const navItems = [
  { label: 'Home', path: '/' },
  { label: 'All Products', path: '/products' },
  { label: 'The Best Offers', path: '/offers' },
  { label: 'New Arrivals', path: '/new-arrivals' },
  { label: 'Featured', path: '/featured' },
  { label: 'Contact', path: '/contact' },
];

const POPULAR_SEARCHES = ['ESP32', 'Arduino UNO', 'Raspberry Pi', 'OLED Display', 'Step Down Buck', 'Motor Driver'];
const RECENT_SEARCHES_KEY = 'robo_recent_searches';

export default function Header({ onAuthOpen }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const cartCount = useSelector(selectCartCount);
  const wishlistCount = useSelector(selectWishlistCount);

  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [user, setUser] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Search dropdown states
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState([]);

  // Header dynamic settings
  const [email, setEmail] = useState('support@robo-shop.in');
  const [phone, setPhone] = useState('+91 98765 43210');

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY)) || [];
      setRecentSearches(saved);
    } catch {
      setRecentSearches([]);
    }
  }, []);

  const saveRecentSearch = (query) => {
    if (!query || !query.trim()) return;
    try {
      const trimmed = query.trim();
      const updated = [trimmed, ...recentSearches.filter(q => q !== trimmed)].slice(0, 5);
      setRecentSearches(updated);
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
    } catch {}
  };

  useEffect(() => {
    const fetchHeaderData = async () => {
      try {
        const { data } = await api.get('/content/header');
        const info = data.data || {};
        if (info.email) setEmail(info.email);
        if (info.phone) setPhone(info.phone);
      } catch (err) {
        console.error('Failed to load header content:', err);
      }
    };
    fetchHeaderData();
  }, []);

  // Debounced live search (~300ms)
  useEffect(() => {
    setSelectedIndex(-1);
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
        setSuggestions([]);
      } finally {
        setSuggestionsLoading(false);
      }
    }, 300);
    return () => clearTimeout(delayDebounce);
  }, [searchQuery]);

  // Click outside search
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
    handleUserLogoutSession();
    setUser(null);
    window.dispatchEvent(new Event('userLogin'));
    navigate('/');
  };

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      saveRecentSearch(searchQuery);
      navigate(`/products?q=${encodeURIComponent(searchQuery.trim())}`);
      setShowSuggestions(false);
    }
  };

  const handleKeyDown = (e) => {
    if (!showSuggestions) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev > 0 ? prev - 1 : -1));
    } else if (e.key === 'Enter' && selectedIndex >= 0 && suggestions[selectedIndex]) {
      e.preventDefault();
      const p = suggestions[selectedIndex];
      navigate(`/products/${p._id || p.id}`);
      setShowSuggestions(false);
    }
  };

  return (
    <>
      <header
        className={`sticky top-0 z-50 bg-white transition-all duration-300 ${
          isScrolled ? 'shadow-md border-b border-gray-100' : 'shadow-xs border-b border-gray-100'
        }`}
      >
        {/* ════ ROW 1: Logo | Search | Support | Actions ════ */}
        <div className="border-b border-gray-100 py-2.5">
          <div className="container-custom flex items-center justify-between gap-3 sm:gap-6">

            {/* ── Brand Logo ── */}
            <Link to="/" className="flex items-center gap-2 shrink-0">
              <div className="w-9 h-9 rounded-xl bg-blue-cyan flex items-center justify-center shadow-xs">
                <MdElectricBolt className="text-white text-xl" />
              </div>
              <span className="font-display font-black text-2xl text-secondary leading-none">
                Robo<span className="text-gradient">-Shop</span>
              </span>
            </Link>

            {/* ── Search Bar (sm+) ── */}
            <form
              id="header-search-form"
              onSubmit={handleSearchSubmit}
              className="hidden sm:flex flex-1 max-w-2xl relative"
            >
              <div className="flex w-full rounded-xl overflow-hidden border border-gray-200 focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/20 transition-all bg-gray-50/50">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => { setSearchQuery(e.target.value); setShowSuggestions(true); }}
                  onFocus={() => setShowSuggestions(true)}
                  onKeyDown={handleKeyDown}
                  placeholder="Search ESP32, Arduino, Sensors, Motors..."
                  className="flex-1 px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 bg-transparent focus:outline-none min-w-0"
                />
                <button
                  type="submit"
                  className="px-5 bg-primary-600 hover:bg-primary-700 active:bg-primary-800 text-white transition-colors flex items-center justify-center shrink-0"
                  aria-label="Search"
                >
                  <FiSearch className="text-lg" />
                </button>
              </div>

              {/* Suggestions & Search Overlay Dropdown */}
              <AnimatePresence>
                {showSuggestions && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.15 }}
                    className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-gray-200 rounded-2xl shadow-2xl overflow-hidden z-50 max-h-[420px] overflow-y-auto"
                  >
                    {/* Live query results */}
                    {searchQuery.trim() ? (
                      suggestionsLoading && suggestions.length === 0 ? (
                        <div className="p-6 text-center text-xs text-gray-400 font-semibold flex items-center justify-center gap-2">
                          <div className="w-4 h-4 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
                          Searching catalog...
                        </div>
                      ) : suggestions.length === 0 ? (
                        <div className="p-6 text-center text-xs text-gray-400 italic font-semibold">
                          No matching products found for "{searchQuery}"
                        </div>
                      ) : (
                        <div className="divide-y divide-gray-100">
                          {suggestions.map((p, idx) => (
                            <Link
                              key={p._id || p.id}
                              to={`/products/${p._id || p.id}`}
                              onClick={() => { setShowSuggestions(false); saveRecentSearch(searchQuery); }}
                              className={`flex items-center gap-3 px-4 py-2.5 transition text-left ${
                                selectedIndex === idx ? 'bg-primary-50' : 'hover:bg-gray-50'
                              }`}
                            >
                              <img
                                src={getMediaUrl(p.image)}
                                alt={p.name}
                                className="w-10 h-10 object-contain p-0.5 rounded-lg border border-gray-100 bg-white shrink-0"
                                onError={(e) => { e.target.src = '/favicon.svg'; }}
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-bold text-gray-800 truncate">{p.name}</p>
                                <p className="text-[10px] text-gray-400 font-bold uppercase">{p.category}</p>
                              </div>
                              <span className="text-xs font-black text-primary-600 shrink-0">
                                ₹{p.price.toLocaleString('en-IN')}
                              </span>
                            </Link>
                          ))}
                          <Link
                            to={`/products?q=${encodeURIComponent(searchQuery.trim())}`}
                            onClick={() => setShowSuggestions(false)}
                            className="block px-4 py-2.5 text-center text-xs font-bold text-primary-600 bg-primary-50/50 hover:bg-primary-100 transition"
                          >
                            View All Results for "{searchQuery}" →
                          </Link>
                        </div>
                      )
                    ) : (
                      /* Default view: Recent & Popular Searches */
                      <div className="p-4 space-y-4">
                        {recentSearches.length > 0 && (
                          <div>
                            <div className="flex items-center justify-between text-[11px] font-extrabold text-gray-400 uppercase tracking-wider mb-2">
                              <span className="flex items-center gap-1"><FiClock /> Recent Searches</span>
                              <button
                                onClick={() => { setRecentSearches([]); localStorage.removeItem(RECENT_SEARCHES_KEY); }}
                                className="text-red-500 hover:underline"
                              >
                                Clear
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {recentSearches.map(term => (
                                <button
                                  key={term}
                                  onClick={() => { setSearchQuery(term); }}
                                  className="text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1 rounded-full transition"
                                >
                                  {term}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div>
                          <p className="text-[11px] font-extrabold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                            <FiTrendingUp className="text-primary-600" /> Popular Searches
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {POPULAR_SEARCHES.map(term => (
                              <button
                                key={term}
                                onClick={() => { setSearchQuery(term); }}
                                className="text-xs font-semibold bg-blue-50 text-primary-700 hover:bg-primary-100 px-3 py-1 rounded-full transition"
                              >
                                {term}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </form>

            {/* ── Support Info (lg+) ── */}
            <div className="hidden xl:flex items-center gap-3 text-xs text-gray-600 shrink-0">
              <a href={`tel:${phone}`} className="flex items-center gap-1.5 hover:text-primary-600 transition">
                <FiPhone className="text-primary-600" />
                <span className="font-semibold">{phone}</span>
              </a>
              <span className="text-gray-300">|</span>
              <a href={`mailto:${email}`} className="flex items-center gap-1.5 hover:text-primary-600 transition">
                <FiMail className="text-primary-600" />
                <span className="font-semibold">{email}</span>
              </a>
            </div>

            {/* ── Right Actions: Wishlist, Cart Drawer Trigger, User Account ── */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              {/* Wishlist */}
              <Link
                to="/wishlist"
                className="relative p-2 text-gray-700 hover:text-primary-600 hover:bg-gray-50 rounded-xl transition flex items-center gap-1"
                aria-label="Wishlist"
              >
                <FiHeart className="text-xl" />
                <span className="hidden md:inline text-xs font-bold">Wishlist</span>
                {wishlistCount > 0 && (
                  <span className="w-4 h-4 bg-red-500 text-white text-[10px] font-extrabold rounded-full flex items-center justify-center">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              {/* Cart Button -> Links directly to /cart page */}
              <Link
                to="/cart"
                className="relative p-2 text-gray-700 hover:text-primary-600 hover:bg-gray-50 rounded-xl transition flex items-center gap-1"
                aria-label="View Shopping Cart"
              >
                <FiShoppingCart className="text-xl" />
                <span className="hidden md:inline text-xs font-bold">Cart</span>
                {cartCount > 0 && (
                  <motion.span
                    key={cartCount}
                    initial={{ scale: 0.6 }}
                    animate={{ scale: 1 }}
                    className="w-5 h-5 bg-primary-600 text-white text-[10px] font-black rounded-full flex items-center justify-center shadow-xs"
                  >
                    {cartCount}
                  </motion.span>
                )}
              </Link>

              {/* User Dropdown / Login */}
              {user ? (
                <div className="relative">
                  <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="flex items-center gap-1.5 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs py-2 px-3 sm:px-4 rounded-xl font-bold transition shrink-0"
                  >
                    <span>Hi, {user.fullName.split(' ')[0]}</span>
                    <FiChevronDown className={`transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  <AnimatePresence>
                    {dropdownOpen && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setDropdownOpen(false)} />
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 8 }}
                          className="absolute right-0 mt-2 w-48 bg-white border border-gray-100 rounded-2xl shadow-xl z-50 overflow-hidden py-1.5"
                        >
                          {[
                            { label: 'My Profile', path: '/profile?tab=profile' },
                            { label: 'My Orders', path: '/profile?tab=orders' },
                            { label: 'My Saved Address', path: '/profile?tab=address' },
                            { label: 'My Wishlist', path: '/wishlist' },
                          ].map(item => (
                            <Link
                              key={item.label}
                              to={item.path}
                              onClick={() => setDropdownOpen(false)}
                              className="block px-4 py-2 text-xs text-gray-700 hover:bg-primary-50 hover:text-primary-600 transition font-semibold"
                            >
                              {item.label}
                            </Link>
                          ))}
                          <button
                            onClick={() => { setDropdownOpen(false); handleUserLogout(); }}
                            className="w-full text-left px-4 py-2 text-xs text-red-600 hover:bg-red-50 transition border-t border-gray-50 mt-1 font-bold"
                          >
                            Sign Out
                          </button>
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <button
                  onClick={() => onAuthOpen('login')}
                  className="btn-primary text-xs py-2 px-4 font-bold rounded-xl"
                >
                  Sign In
                </button>
              )}

              {/* Mobile Hamburger Toggle */}
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 text-gray-700 hover:bg-gray-100 rounded-xl transition"
                aria-label="Open Mobile Menu"
              >
                <FiMenu className="text-2xl" />
              </button>
            </div>
          </div>
        </div>

        {/* ════ ROW 2: Desktop Navigation Bar ════ */}
        <nav className="hidden lg:block bg-white">
          <div className="container-custom flex items-center justify-between py-1">
            <ul className="flex items-center gap-1">
              {navItems.map(item => {
                const active = location.pathname === item.path;
                return (
                  <li key={item.label}>
                    <Link
                      to={item.path}
                      className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all duration-200 block ${
                        active
                          ? 'text-primary-600 bg-primary-50'
                          : 'text-gray-700 hover:text-primary-600 hover:bg-gray-50'
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="text-xs font-semibold text-gray-500">
              ⚡ Guaranteed Fast Shipping Across India
            </div>
          </div>
        </nav>
      </header>

      {/* ════ Mobile Nav Drawer ════ */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/60 z-50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="fixed top-0 left-0 h-full w-[290px] bg-white z-50 shadow-2xl flex flex-col p-5 overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-6">
                <Link to="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-cyan flex items-center justify-center">
                    <MdElectricBolt className="text-white text-lg" />
                  </div>
                  <span className="font-display font-black text-xl text-secondary">
                    Robo<span className="text-gradient">-Shop</span>
                  </span>
                </Link>
                <button onClick={() => setMobileOpen(false)} className="p-2 text-gray-400 hover:text-red-500">
                  <FiX className="text-xl" />
                </button>
              </div>

              {/* Mobile Navigation Links */}
              <ul className="space-y-1">
                {navItems.map(item => (
                  <li key={item.label}>
                    <Link
                      to={item.path}
                      onClick={() => setMobileOpen(false)}
                      className={`block px-4 py-3 rounded-xl text-sm font-semibold transition ${
                        location.pathname === item.path ? 'bg-primary-50 text-primary-600 font-bold' : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
