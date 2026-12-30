import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiShoppingCart, FiHeart, FiSearch, FiMenu, FiX,
  FiChevronDown, FiChevronRight, FiPhone, FiMail, FiUser, FiShoppingBag, FiMapPin, FiLogOut,
  FiClock, FiTrendingUp, FiArrowRight
} from 'react-icons/fi';
import { MdElectricBolt } from 'react-icons/md';
import { selectCartCount, openDrawer } from '../../store/cartSlice';
import { selectWishlistCount } from '../../store/wishlistSlice';
import api, { getMediaUrl } from '../../lib/api';
import { getProductPath } from '../../utils/productUrl';
import { getEffectiveProductDisplay } from '../../utils/searchMatch';
import { getSocket } from '../../lib/socket';
import RoboLoader from '../ui/RoboLoader';
import { handleUserLogoutSession } from '../../lib/authSession';

const navItems = [
  { label: 'Home', path: '/' },
  { label: 'All Products', path: '/products' },
  { label: 'The Best Offers', path: '/offers' },
  { label: 'New Arrivals', path: '/new-arrivals' },
  { label: 'Featured', path: '/featured' },
  { label: 'Bulk Order', path: '/contact' },
];

const POPULAR_SEARCHES = ['ESP32', 'Arduino UNO', 'Raspberry Pi', 'OLED Display', 'Step Down Buck', 'Motor Driver'];
const RECENT_SEARCHES_KEY = 'robo_recent_searches';

export default function Header({ onAuthOpen }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const isProductDetail = location.pathname.startsWith('/products/') && location.pathname !== '/products';

  const cartCount = useSelector(selectCartCount);
  const wishlistCount = useSelector(selectWishlistCount);

  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchQuery, setMobileSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Search dropdown states (desktop)
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState([]);

  // Mobile search states
  const [mobileSuggestions, setMobileSuggestions] = useState([]);
  const [mobileSuggestionsLoading, setMobileSuggestionsLoading] = useState(false);

  const [categories, setCategories] = useState([]);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [activeMenuCat, setActiveMenuCat] = useState(null);
  const [activeMenuProducts, setActiveMenuProducts] = useState([]);
  const [loadingMenuProducts, setLoadingMenuProducts] = useState(false);
  const [mobileCategoriesOpen, setMobileCategoriesOpen] = useState(false);
  const [expandedMobileCat, setExpandedMobileCat] = useState(null);

  // Header dynamic settings
  const [announcement, setAnnouncement] = useState('⚡ Welcome to ComponentsDukan! Free shipping on orders above ₹999 • COD available • 1-year replacement warranty');
  const [marqueeSpeed, setMarqueeSpeed] = useState(25);
  const [email, setEmail] = useState('componentsdukan@gmail.com');
  const [phone, setPhone] = useState('+91 98765 43210');

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY)) || [];
      setRecentSearches(saved);
    } catch {
      setRecentSearches([]);
    }
  }, []);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const { data } = await api.get('/categories');
        const cats = data.categories || [];
        setCategories(cats);
        if (cats.length > 0) setActiveMenuCat(cats[0]);
      } catch (err) {
        console.error('Failed to load categories in header:', err);
      }
    };
    fetchCategories();
  }, []);

  useEffect(() => {
    if (!activeMenuCat) return;
    const fetchActiveMenuProducts = async () => {
      setLoadingMenuProducts(true);
      try {
        const { data } = await api.get(`/products?category=${encodeURIComponent(activeMenuCat.name)}&limit=15`);
        setActiveMenuProducts(data.products || []);
      } catch (err) {
        console.error('Failed to load active category products in header:', err);
        setActiveMenuProducts([]);
      } finally {
        setLoadingMenuProducts(false);
      }
    };
    fetchActiveMenuProducts();
  }, [activeMenuCat]);

  const saveRecentSearch = (query) => {
    if (!query || !query.trim()) return;
    try {
      const trimmed = query.trim();
      const updated = [trimmed, ...recentSearches.filter(q => q !== trimmed)].slice(0, 5);
      setRecentSearches(updated);
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
    } catch (err) {
      console.debug('Failed to save recent search to localStorage', err);
    }
  };

  const fetchHeaderData = async () => {
    try {
      let res;
      try {
        res = await api.get('/admin/content/header');
      } catch {
        res = await api.get('/content/header');
      }
      const info = res?.data?.data || {};
      if (info.announcement) setAnnouncement(info.announcement);
      if (info.marqueeSpeed) setMarqueeSpeed(info.marqueeSpeed);
      if (info.email) {
        const cleanEmail = String(info.email).trim();
        setEmail(['info@robogenesis.in', 'support@robogenesis.in', 'support@robo-shop.in'].includes(cleanEmail.toLowerCase()) ? 'componentsdukan@gmail.com' : cleanEmail);
      }
      if (info.phone) setPhone(info.phone);
    } catch (err) {
      console.error('Failed to load header content:', err);
    }
  };

  useEffect(() => {
    fetchHeaderData();
    const socket = getSocket();
    const handleUpdate = (payload) => {
      if (!payload || payload.key === 'header') {
        fetchHeaderData();
      }
    };
    socket.on('site_content_update', handleUpdate);
    return () => {
      socket.off('site_content_update', handleUpdate);
    };
  }, []);

  // Debounced desktop live search
  useEffect(() => {
    setSelectedIndex(-1);
    if (!searchQuery.trim()) {
      setSuggestions([]);
      return;
    }
    const delayDebounce = setTimeout(async () => {
      setSuggestionsLoading(true);
      try {
        const { data } = await api.get(`/products?search=${encodeURIComponent(searchQuery.trim())}&limit=25`);
        setSuggestions(data.products || []);
      } catch (err) {
        setSuggestions([]);
      } finally {
        setSuggestionsLoading(false);
      }
    }, 300);
    return () => clearTimeout(delayDebounce);
  }, [searchQuery]);

  // Debounced mobile search
  useEffect(() => {
    if (!mobileSearchQuery.trim()) {
      setMobileSuggestions([]);
      return;
    }
    const delayDebounce = setTimeout(async () => {
      setMobileSuggestionsLoading(true);
      try {
        const { data } = await api.get(`/products?search=${encodeURIComponent(mobileSearchQuery.trim())}&limit=25`);
        setMobileSuggestions(data.products || []);
      } catch (err) {
        setMobileSuggestions([]);
      } finally {
        setMobileSuggestionsLoading(false);
      }
    }, 300);
    return () => clearTimeout(delayDebounce);
  }, [mobileSearchQuery]);

  // Click outside desktop search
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
    setMobileSearchOpen(false);
  }, [location.pathname]);

  // Lock body scroll when mobile menu open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      saveRecentSearch(searchQuery);
      navigate(`/products?q=${encodeURIComponent(searchQuery.trim())}`);
      setShowSuggestions(false);
    }
  };

  const handleMobileSearchSubmit = (e) => {
    e.preventDefault();
    if (mobileSearchQuery.trim()) {
      saveRecentSearch(mobileSearchQuery);
      navigate(`/products?q=${encodeURIComponent(mobileSearchQuery.trim())}`);
      setMobileOpen(false);
      setMobileSearchOpen(false);
      setMobileSearchQuery('');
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
      navigate(getProductPath(p));
      setShowSuggestions(false);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-50 bg-white transition-all duration-300 shadow-sm">

        {/* ── TOP BAR (Hidden on mobile responsive) ── */}
        <div className="bg-[#0a5875] text-white py-1.5 px-3 sm:px-4 text-[11px] hidden md:flex items-center justify-between border-b border-white/5 w-full">
          {/* Marquee */}
          {(() => {
            const displayAnnouncement = (announcement || '').replace(/[\r\n]+/g, ' • ').trim();
            return (
              <div className="flex-1 mr-2 sm:mr-4 overflow-hidden flex select-none relative h-5 items-center">
                <div
                  className="animate-marquee flex gap-8 shrink-0 min-w-full items-center whitespace-nowrap"
                  style={{ animationDuration: `${marqueeSpeed || 25}s` }}
                >
                  <span className="whitespace-nowrap inline-block text-[11px] font-medium">{displayAnnouncement}</span>
                </div>
                <div
                  className="animate-marquee flex gap-8 shrink-0 min-w-full items-center whitespace-nowrap"
                  aria-hidden="true"
                  style={{ animationDuration: `${marqueeSpeed || 25}s` }}
                >
                  <span className="whitespace-nowrap inline-block text-[11px] font-medium">{displayAnnouncement}</span>
                </div>
              </div>
            );
          })()}
          {/* Right contact - hidden on xs, visible sm+ */}
          <div className="hidden sm:flex items-center gap-3 shrink-0 text-[10px]">
            {phone && (
              <a href={`tel:${phone}`} className="flex items-center gap-1 hover:text-white/80 transition">
                📞 {phone}
              </a>
            )}
            {email && (
              <a href={`mailto:${email}`} className="flex items-center gap-1 hover:text-white/80 transition">
                ✉ {email}
              </a>
            )}
          </div>
        </div>

        {/* ════ MAIN HEADER ROW ════ */}
        <div className="blueprint-grid border-b border-gray-100 py-2 sm:py-2.5">
          <div className="px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4">

            {/* ── Brand Logo (Hidden on mobile if inside product detail) ── */}
            <Link to="/" className={`items-center gap-2 shrink-0 select-none ${isProductDetail ? 'hidden md:flex' : 'flex'}`}>
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-gray-200/90 shadow-xs flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src="/images/componentsdukan-circle.png"
                  alt="ComponentsDukan"
                  className="w-full h-full object-contain p-0.5"
                />
              </span>
              <span className="font-sans font-black text-base sm:text-xl tracking-tight leading-none">
                <span style={{ color: '#0E1A30' }}>Components</span>
                <span style={{ color: '#F86506' }}>Dukan</span>
              </span>
            </Link>

            {/* ── Product Detail Mobile Search Bar (Only shown on mobile inside a product) ── */}
            {isProductDetail && (
              <div className="md:hidden flex-1 relative min-w-0 mr-2" id="header-mobile-product-search">
                <form
                  onSubmit={handleMobileSearchSubmit}
                  className="flex items-center w-full bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 focus-within:border-[#005274] focus-within:ring-2 focus-within:ring-[#005274]/20 transition-all shadow-xs"
                >
                  <FiSearch className="text-gray-400 text-sm shrink-0 mr-1.5" />
                  <input
                    type="text"
                    value={mobileSearchQuery}
                    onChange={e => setMobileSearchQuery(e.target.value)}
                    placeholder="Search Arduino, ESP32, sensors..."
                    className="flex-1 bg-transparent text-xs text-gray-800 placeholder-gray-400 focus:outline-none min-w-0"
                  />
                  {mobileSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setMobileSearchQuery('')}
                      className="text-gray-400 hover:text-gray-600 p-0.5 shrink-0"
                    >
                      <FiX size={12} />
                    </button>
                  )}
                </form>

                {/* Mobile live auto-complete suggestions dropdown */}
                {mobileSearchQuery.trim() && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-gray-200 rounded-xl shadow-xl max-h-[260px] overflow-y-auto divide-y divide-gray-50 z-50">
                    {mobileSuggestionsLoading && mobileSuggestions.length === 0 ? (
                      <div className="p-3 text-center text-xs text-gray-400">Searching components...</div>
                    ) : mobileSuggestions.length === 0 ? (
                      <p className="p-3 text-xs text-gray-400 italic text-center">No products found for "{mobileSearchQuery}"</p>
                    ) : (
                      <>
                        {mobileSuggestions.map(p => (
                          <Link
                            key={p._id || p.id}
                            to={getProductPath(p)}
                            onClick={() => { setMobileSearchQuery(''); saveRecentSearch(mobileSearchQuery); }}
                            className="flex items-center gap-2.5 px-3 py-2 hover:bg-gray-50 transition text-left"
                          >
                            <div className="w-8 h-8 rounded-lg border border-gray-100 bg-gray-50 flex items-center justify-center shrink-0 overflow-hidden">
                              <img src={getMediaUrl(p.image) || '/favicon.svg'} alt={p.name} className="w-7 h-7 object-contain" onError={e => { e.target.src = '/favicon.svg'; }} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-gray-800 truncate leading-tight">{p.name}</p>
                              <p className="text-[10px] text-gray-400 uppercase tracking-wider">{p.category}</p>
                            </div>
                            <span className="text-xs font-black text-[#005274] shrink-0">
                              ₹{p.price?.toLocaleString('en-IN')}
                            </span>
                          </Link>
                        ))}
                        <Link
                          to={`/products?q=${encodeURIComponent(mobileSearchQuery.trim())}`}
                          onClick={() => { setMobileSearchQuery(''); saveRecentSearch(mobileSearchQuery); }}
                          className="block px-3 py-2 text-center text-xs font-bold text-[#005274] bg-[#005274]/5 hover:bg-[#005274]/10 transition"
                        >
                          View all results →
                        </Link>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ── Desktop Search Bar ── */}
            <div className="hidden md:flex flex-1 max-w-2xl mx-auto relative" id="header-search-form">
              <form
                onSubmit={handleSearchSubmit}
                className="flex w-full rounded-2xl border border-gray-200 focus-within:border-[#005274] focus-within:ring-2 focus-within:ring-[#005274]/20 transition-all bg-white shadow-sm items-center overflow-visible"
              >
                <FiSearch className="text-gray-400 text-sm shrink-0 ml-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => { setSearchQuery(e.target.value); setShowSuggestions(true); }}
                  onFocus={() => setShowSuggestions(true)}
                  onKeyDown={handleKeyDown}
                  placeholder="Search ESP32, Arduino, DHT22..."
                  className="flex-1 text-xs text-gray-800 placeholder-gray-400 bg-transparent focus:outline-none min-w-0 py-2.5 px-2"
                />
                <button
                  type="submit"
                  className="shrink-0 bg-[#005274] hover:bg-[#00415c] text-white text-xs font-bold px-4 py-2.5 rounded-r-2xl transition-colors"
                >
                  Search
                </button>
              </form>

              {/* Desktop Search Dropdown */}
              <AnimatePresence>
                {showSuggestions && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.15 }}
                    className="absolute left-0 right-0 top-full mt-2 bg-white border border-gray-200 rounded-2xl shadow-2xl z-[999] max-h-[400px] overflow-y-auto"
                  >
                    {searchQuery.trim() ? (
                      suggestionsLoading && suggestions.length === 0 ? (
                        <div className="p-4 flex items-center justify-center">
                          <RoboLoader size="sm" label="Searching catalog..." />
                        </div>
                      ) : suggestions.length === 0 ? (
                        <div className="p-6 text-center text-xs text-gray-400 italic font-semibold">
                          No matching products found for "{searchQuery}"
                        </div>
                      ) : (
                        <div className="divide-y divide-gray-50">
                          {suggestions.map((p, idx) => {
                            const { matchedSide, activeSide, price: effectivePrice, image: effectiveRawImg } = getEffectiveProductDisplay(p, searchQuery);
                            const targetPath = matchedSide
                              ? `${getProductPath(p)}?variant=${encodeURIComponent(matchedSide.name)}`
                              : getProductPath(p);
                            const displayImg = getMediaUrl(effectiveRawImg) || '/favicon.svg';
                            const displayPrice = effectivePrice;

                            return (
                              <Link
                                key={p._id || p.id}
                                to={targetPath}
                                onClick={() => { setShowSuggestions(false); setSearchQuery(''); saveRecentSearch(searchQuery); }}
                                className={`flex items-center gap-3 px-4 py-3 transition-colors text-left ${
                                  selectedIndex === idx ? 'bg-blue-50/60' : 'hover:bg-gray-50'
                                }`}
                              >
                                <div className="w-10 h-10 rounded-xl border border-gray-100 bg-gray-50 flex items-center justify-center shrink-0 overflow-hidden">
                                  <img
                                    src={displayImg}
                                    alt={p.name}
                                    className="w-9 h-9 object-contain"
                                    onError={(e) => { e.target.src = '/favicon.svg'; }}
                                  />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold text-gray-800 truncate leading-tight">{p.name}</p>
                                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                    <p className="text-[10px] text-gray-400 uppercase tracking-wide">{p.category}</p>
                                    {activeSide && (
                                      <span className="text-[10px] font-bold text-[#005274] bg-sky-50 border border-sky-100 px-1.5 py-0.5 rounded">
                                        {activeSide.name}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <span className="text-xs font-black text-[#005274] bg-[#005274]/8 px-2 py-0.5 rounded-lg shrink-0">
                                  ₹{Number(displayPrice).toLocaleString('en-IN')}
                                </span>
                              </Link>
                            );
                          })}
                          <Link
                            to={`/products?q=${encodeURIComponent(searchQuery.trim())}`}
                            onClick={() => { setShowSuggestions(false); setSearchQuery(''); }}
                            className="flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold text-[#005274] bg-gradient-to-r from-[#005274]/5 to-[#005274]/10 hover:from-[#005274]/10 hover:to-[#005274]/15 transition-all"
                          >
                            <FiSearch size={12} />
                            View All Results for "{searchQuery}" →
                          </Link>
                        </div>
                      )
                    ) : (
                      <div className="p-4 space-y-4 text-left">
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
                            <FiTrendingUp className="text-[#005274]" /> Popular Searches
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {POPULAR_SEARCHES.map(term => (
                              <button
                                key={term}
                                onClick={() => { setSearchQuery(term); }}
                                className="text-xs font-semibold bg-sky-50 text-[#0a5875] hover:bg-[#005274]/10 px-3 py-1 rounded-full transition"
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
            </div>

            {/* \u2500\u2500 Desktop Nav Links \u2500\u2500 */}
            <div className="hidden lg:flex items-center gap-4 text-xs font-bold text-gray-700 shrink-0">
              {/* Categories Mega Menu Trigger */}
              <div
                className="relative py-2"
                onMouseEnter={() => setCategoriesOpen(true)}
                onMouseLeave={() => setCategoriesOpen(false)}
              >
                <Link
                  to="/products"
                  className="hover:text-[#005274] transition text-xs font-bold text-gray-700 flex items-center gap-0.5"
                >
                  Categories <FiChevronDown className={`transition-transform duration-200 ${categoriesOpen ? 'rotate-180' : ''}`} />
                </Link>

                <AnimatePresence>
                  {categoriesOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.18 }}
                      /* Full-width: fixed to viewport, below the sticky header */
                      className="fixed left-0 right-0 top-[88px] bg-white border-t border-b border-gray-200 shadow-2xl z-[999] text-left"
                      style={{ maxHeight: '80vh', overflowY: 'auto' }}
                    >
                      {/* Quick Promo Row */}
                      <div className="bg-[#005274]/5 border-b border-[#005274]/10 px-8 py-2 flex items-center gap-6">
                        <Link to="/offers" onClick={() => setCategoriesOpen(false)} className="flex items-center gap-1.5 text-xs font-bold text-[#005274] hover:underline transition">
                          🏷️ The Best Offers
                        </Link>
                        <span className="text-gray-300">|</span>
                        <Link to="/new-arrivals" onClick={() => setCategoriesOpen(false)} className="flex items-center gap-1.5 text-xs font-bold text-amber-600 hover:underline transition">
                          ⚡ New Arrivals
                        </Link>
                        <span className="text-gray-300">|</span>
                        <Link to="/featured" onClick={() => setCategoriesOpen(false)} className="flex items-center gap-1.5 text-xs font-bold text-purple-600 hover:underline transition">
                          ⭐ Featured
                        </Link>
                        <span className="text-gray-300">|</span>
                        <Link to="/products" onClick={() => setCategoriesOpen(false)} className="flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:underline transition">
                          🗂️ All Products
                        </Link>
                        <div className="ml-auto">
                          <button onClick={() => setCategoriesOpen(false)} className="text-gray-400 hover:text-gray-600 text-xs">
                            <FiX size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Full-width Categories Grid */}
                      <div className="px-6 lg:px-10 py-6">
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-x-6 gap-y-6">
                          {categories.map((cat) => (
                            <div key={cat._id} className="min-w-0">
                              {/* Category Header */}
                              <Link
                                to={`/products?category=${encodeURIComponent(cat.name)}`}
                                onClick={() => setCategoriesOpen(false)}
                                className="block text-[11px] font-extrabold text-gray-900 hover:text-[#005274] uppercase tracking-wide mb-2 pb-1.5 border-b border-gray-200 transition truncate"
                              >
                                {cat.name}
                              </Link>

                              {/* Subcategories */}
                              {cat.subcategories && cat.subcategories.length > 0 ? (
                                <ul className="space-y-1">
                                  {cat.subcategories.map((sub) => (
                                    <li key={sub._id}>
                                      <Link
                                        to={`/products?category=${encodeURIComponent(cat.name)}&subcategory=${encodeURIComponent(sub.name)}`}
                                        onClick={() => setCategoriesOpen(false)}
                                        className="block text-[11px] text-gray-500 hover:text-[#005274] font-medium leading-snug truncate transition"
                                      >
                                        {sub.name}
                                      </Link>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-[11px] text-gray-400 italic">No subcategories</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <Link to="/offers" className="hover:text-[#005274] transition">Deals</Link>
              <Link to="/contact" className="hover:text-[#005274] transition">Bulk Order</Link>
              <button
                onClick={(e) => {
                  if (!user) {
                    e.preventDefault();
                    onAuthOpen('login');
                  } else {
                    navigate('/profile?tab=orders');
                  }
                }}
                className="hover:text-[#005274] transition font-bold text-xs"
              >
                Orders
              </button>
            </div>

            {/* ── Action Icons ── */}
            <div className="flex items-center gap-1 sm:gap-2 shrink-0">

              {/* Mobile Search Button (only when not in product detail) */}
              {!isProductDetail && (
                <button
                  onClick={() => setMobileSearchOpen(prev => !prev)}
                  className="md:hidden p-2 text-gray-700 hover:text-[#005274] hover:bg-gray-100 rounded-xl transition flex items-center justify-center shrink-0 active:scale-95"
                  aria-label="Search Products"
                  title="Search"
                >
                  {mobileSearchOpen ? (
                    <FiX className="text-xl text-[#005274]" />
                  ) : (
                    <FiSearch className="text-lg text-gray-700" />
                  )}
                </button>
              )}

              {/* Profile */}
              {user ? (
                <div className="relative hidden sm:block">
                  <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="flex items-center gap-1 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs py-1.5 px-2 sm:px-3 rounded-xl font-bold transition shrink-0"
                  >
                    <span className="hidden sm:inline">Hi, {user.fullName.split(' ')[0]}</span>
                    <span className="sm:hidden">👤</span>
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
                          className="absolute right-0 mt-2 w-48 bg-white border border-gray-100 rounded-2xl shadow-xl z-50 overflow-hidden py-1.5 text-left"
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
                              className="block px-4 py-2 text-xs text-gray-700 hover:bg-gray-50 hover:text-[#005274] transition font-semibold"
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
                  className="hidden sm:flex p-1.5 text-gray-600 hover:text-[#005274] transition shrink-0"
                  title="Sign In"
                >
                  <span className="text-xl">👤</span>
                </button>
              )}

              {/* Wishlist — visible on desktop only (hidden on mobile responsive) */}
              <Link
                to="/wishlist"
                className="relative p-1.5 text-gray-700 hover:text-[#005274] transition hidden md:flex items-center shrink-0"
                title="Wishlist"
              >
                <span className="text-lg">🖤</span>
                {wishlistCount >= 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#0a5875] text-white text-[9px] font-black rounded-full flex items-center justify-center">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              {/* Cart Button */}
              <button
                onClick={() => dispatch(openDrawer())}
                className="bg-[#005274] hover:bg-[#00415c] text-white py-2 px-2.5 sm:px-4 rounded-xl flex items-center gap-1 sm:gap-1.5 shadow-xs transition-all active:scale-95 cursor-pointer focus:outline-none shrink-0"
                aria-label="Open Cart"
              >
                <FiShoppingCart className="text-sm text-white/80" />
                <span className="hidden sm:inline text-xs font-extrabold">Cart</span>
                <span className="w-5 h-5 bg-white text-[#005274] text-[10px] font-black rounded-full flex items-center justify-center shadow-xs">
                  {cartCount}
                </span>
              </button>

              {/* Hamburger (hidden on mobile when inside product detail) */}
              {!isProductDetail && (
                <button
                  onClick={() => setMobileOpen(true)}
                  className="lg:hidden p-2 text-gray-700 hover:bg-gray-100 rounded-xl transition"
                  aria-label="Open Menu"
                >
                  <FiMenu className="text-lg" />
                </button>
              )}
            </div>

          </div>
        </div>

        {/* ── Expandable Mobile Search Bar (Only when not in product detail) ── */}
        <AnimatePresence>
          {!isProductDetail && mobileSearchOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden px-3.5 py-2.5 bg-white border-t border-gray-100 shadow-md overflow-hidden"
            >
              <form onSubmit={handleMobileSearchSubmit} className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-1 focus-within:border-[#005274] focus-within:ring-2 focus-within:ring-[#005274]/20 transition">
                <FiSearch className="text-gray-400 text-base shrink-0" />
                <input
                  type="text"
                  value={mobileSearchQuery}
                  onChange={e => setMobileSearchQuery(e.target.value)}
                  placeholder="Search Arduino, Raspberry Pi, ESP32, sensors..."
                  className="flex-1 bg-transparent text-xs sm:text-sm text-gray-800 placeholder-gray-400 focus:outline-none py-1.5 min-w-0"
                  autoFocus
                />
                {mobileSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setMobileSearchQuery('')}
                    className="text-gray-400 hover:text-gray-600 p-1 shrink-0"
                  >
                    <FiX size={14} />
                  </button>
                )}
                <button
                  type="submit"
                  className="bg-[#005274] hover:bg-[#00415c] text-white text-xs font-bold px-3 py-1.5 rounded-lg transition shrink-0 active:scale-95"
                >
                  Search
                </button>
              </form>

              {/* Live Search Suggestions on Mobile */}
              {mobileSearchQuery.trim() && (
                <div className="mt-2 bg-white border border-gray-100 rounded-xl shadow-xl max-h-[260px] overflow-y-auto divide-y divide-gray-50">
                  {mobileSuggestionsLoading && mobileSuggestions.length === 0 ? (
                    <div className="p-3 flex items-center justify-center">
                      <RoboLoader size="xs" label="Searching components..." />
                    </div>
                  ) : mobileSuggestions.length === 0 ? (
                    <p className="p-3 text-xs text-gray-400 italic text-center">No products found for "{mobileSearchQuery}"</p>
                  ) : (
                    <>
                      {mobileSuggestions.map(p => (
                        <Link
                          key={p._id || p.id}
                          to={getProductPath(p)}
                          onClick={() => { setMobileSearchOpen(false); setMobileSearchQuery(''); saveRecentSearch(mobileSearchQuery); }}
                          className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-gray-50 transition"
                        >
                          <div className="w-9 h-9 rounded-lg border border-gray-100 bg-gray-50 flex items-center justify-center shrink-0 overflow-hidden">
                            <img src={getMediaUrl(p.image) || '/favicon.svg'} alt={p.name} className="w-8 h-8 object-contain" onError={e => { e.target.src = '/favicon.svg'; }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-gray-800 truncate">{p.name}</p>
                            <p className="text-[10px] text-gray-400 uppercase">{p.category}</p>
                          </div>
                          <span className="text-xs font-black text-[#005274] shrink-0">
                            ₹{p.price?.toLocaleString('en-IN')}
                          </span>
                        </Link>
                      ))}
                      <Link
                        to={`/products?q=${encodeURIComponent(mobileSearchQuery.trim())}`}
                        onClick={() => { setMobileSearchOpen(false); setMobileSearchQuery(''); saveRecentSearch(mobileSearchQuery); }}
                        className="block px-3 py-2 text-center text-xs font-bold text-[#005274] bg-[#005274]/5 hover:bg-[#005274]/10 transition"
                      >
                        View all results for "{mobileSearchQuery}" →
                      </Link>
                    </>
                  )}
                </div>
              )}

              {/* Popular quick tags when input is empty */}
              {!mobileSearchQuery.trim() && (
                <div className="pt-2">
                  <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                    <FiTrendingUp className="text-[#005274]" /> Popular Searches
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {POPULAR_SEARCHES.slice(0, 5).map(term => (
                      <button
                        key={term}
                        onClick={() => { setMobileSearchQuery(term); }}
                        className="text-[11px] font-semibold bg-sky-50 text-[#0a5875] px-2.5 py-1 rounded-full border border-sky-100"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ════ Mobile Nav Drawer ════ */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/60 z-50 backdrop-blur-sm"
            />

            {/* Drawer */}
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="fixed top-0 left-0 h-full w-[85vw] max-w-[320px] bg-white z-50 shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Drawer Header */}
              <div className="relative flex items-center justify-center px-4 py-3 border-b border-gray-100 bg-white shrink-0">
                <Link to="/" onClick={() => setMobileOpen(false)} className="flex items-center justify-center gap-2 select-none">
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
                </Link>
                <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition">
                  <FiX className="text-lg" />
                </button>
              </div>

              {/* Mobile Search */}
              <div className="px-4 py-3 border-b border-gray-100 shrink-0" id="mobile-search-form">
                <form onSubmit={handleMobileSearchSubmit} className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-3 focus-within:border-[#005274] focus-within:ring-1 focus-within:ring-[#005274]/20 transition">
                  <FiSearch className="text-gray-400 text-sm shrink-0" />
                  <input
                    type="text"
                    value={mobileSearchQuery}
                    onChange={e => setMobileSearchQuery(e.target.value)}
                    placeholder="Search products..."
                    className="flex-1 bg-transparent text-sm text-gray-800 placeholder-gray-400 focus:outline-none py-2.5 min-w-0"
                  />
                  {mobileSearchQuery && (
                    <button type="button" onClick={() => setMobileSearchQuery('')} className="text-gray-400 hover:text-gray-600 shrink-0">
                      <FiX size={14} />
                    </button>
                  )}
                </form>

                {/* Mobile Search Results */}
                {mobileSearchQuery.trim() && (
                  <div className="mt-2 bg-white border border-gray-100 rounded-xl shadow-lg max-h-[200px] overflow-y-auto">
                    {mobileSuggestionsLoading && mobileSuggestions.length === 0 ? (
                      <div className="p-3 flex items-center justify-center">
                        <RoboLoader size="xs" label="Searching..." />
                      </div>
                    ) : mobileSuggestions.length === 0 ? (
                      <p className="p-3 text-xs text-gray-400 italic text-center">No products found</p>
                    ) : (
                      <div className="divide-y divide-gray-50">
                        {mobileSuggestions.map(p => {
                          const { matchedSide, activeSide, price: effectivePrice, image: effectiveRawImg } = getEffectiveProductDisplay(p, mobileSearchQuery);
                          const targetPath = matchedSide
                            ? `${getProductPath(p)}?variant=${encodeURIComponent(matchedSide.name)}`
                            : getProductPath(p);
                          const displayImg = getMediaUrl(effectiveRawImg) || '/favicon.svg';
                          const displayPrice = effectivePrice;

                          return (
                            <Link
                              key={p._id || p.id}
                              to={targetPath}
                              onClick={() => { setMobileOpen(false); setMobileSearchQuery(''); }}
                              className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-gray-50 transition"
                            >
                              <div className="w-9 h-9 rounded-lg border border-gray-100 bg-gray-50 flex items-center justify-center shrink-0">
                                <img src={displayImg} alt={p.name} className="w-8 h-8 object-contain" onError={e => { e.target.src = '/favicon.svg'; }} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-gray-800 truncate">{p.name}</p>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <p className="text-[10px] text-[#005274] font-bold">₹{Number(displayPrice).toLocaleString('en-IN')}</p>
                                  {activeSide && (
                                    <span className="text-[9px] font-bold text-[#005274] bg-sky-50 border border-sky-100 px-1.5 py-0.2 rounded">
                                      {activeSide.name}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </Link>
                          );
                        })}
                        <Link
                          to={`/products?q=${encodeURIComponent(mobileSearchQuery.trim())}`}
                          onClick={() => { setMobileOpen(false); setMobileSearchQuery(''); }}
                          className="block px-3 py-2.5 text-center text-xs font-bold text-[#005274] bg-[#005274]/5"
                        >
                          View all results →
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* User quick actions on mobile */}
              {!user ? (
                <div className="px-4 py-3 border-b border-gray-100 flex gap-2 shrink-0">
                  <button
                    onClick={() => { onAuthOpen('login'); setMobileOpen(false); }}
                    className="flex-1 bg-[#005274] text-white text-xs font-bold py-2.5 rounded-xl"
                  >
                    Sign In
                  </button>
                  <button
                    onClick={() => { onAuthOpen('register'); setMobileOpen(false); }}
                    className="flex-1 border border-[#005274] text-[#005274] text-xs font-bold py-2.5 rounded-xl"
                  >
                    Register
                  </button>
                </div>
              ) : (
                <div className="border-b border-gray-100 shrink-0">
                  {/* Profile header — tap to expand */}
                  <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="w-full px-4 py-3 flex items-center gap-3 hover:bg-gray-50 transition"
                  >
                    <div className="w-9 h-9 rounded-full bg-[#005274]/10 flex items-center justify-center text-lg shrink-0">👤</div>
                    <div className="flex-1 min-w-0 text-left">
                      <p className="text-sm font-bold text-gray-900 truncate">{user.fullName}</p>
                      <p className="text-[10px] text-gray-400 truncate">{user.email}</p>
                    </div>
                    <FiChevronDown className={`text-gray-400 transition-transform duration-200 shrink-0 ${dropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {/* Expandable profile links */}
                  <AnimatePresence initial={false}>
                    {dropdownOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden bg-gray-50/60"
                      >
                        <div className="py-1">
                          <Link
                            to="/profile?tab=profile"
                            onClick={() => { setMobileOpen(false); setDropdownOpen(false); }}
                            className="flex items-center gap-3 px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-white hover:text-[#005274] transition"
                          >
                            <span className="text-base">👤</span> My Profile
                          </Link>
                          <Link
                            to="/profile?tab=orders"
                            onClick={() => { setMobileOpen(false); setDropdownOpen(false); }}
                            className="flex items-center gap-3 px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-white hover:text-[#005274] transition"
                          >
                            <span className="text-base">📦</span> My Orders
                          </Link>
                          <Link
                            to="/profile?tab=address"
                            onClick={() => { setMobileOpen(false); setDropdownOpen(false); }}
                            className="flex items-center gap-3 px-6 py-3 text-sm font-semibold text-gray-700 hover:bg-white hover:text-[#005274] transition"
                          >
                            <span className="text-base">📍</span> My Saved Address
                          </Link>
                          <button
                            onClick={() => { setDropdownOpen(false); handleUserLogout(); setMobileOpen(false); }}
                            className="w-full flex items-center gap-3 px-6 py-3 text-sm font-semibold text-red-500 hover:bg-white transition border-t border-gray-100 mt-1"
                          >
                            <span className="text-base">🚪</span> Sign Out
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Nav Links */}
              <ul className="flex-1 overflow-y-auto scrollbar-none py-2">
                {/* Home Link */}
                <li>
                  <Link
                    to="/"
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center px-4 py-3 text-sm font-semibold transition ${
                      location.pathname === '/'
                        ? 'bg-[#005274]/8 text-[#005274] font-bold border-l-4 border-[#005274]'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    Home
                  </Link>
                </li>

                {/* Collapsible Categories (directly after Home) */}
                <li>
                  <button
                    onClick={() => setMobileCategoriesOpen(!mobileCategoriesOpen)}
                    className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition"
                  >
                    <span>Categories</span>
                    <FiChevronDown className={`transition-transform duration-200 ${mobileCategoriesOpen ? 'rotate-180' : ''}`} />
                  </button>

                  <AnimatePresence initial={false}>
                    {mobileCategoriesOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden bg-gray-50/60"
                      >
                        {/* Quick links */}
                        <div className="px-4 py-2 border-b border-gray-100 flex flex-col gap-1">
                          <Link to="/offers" onClick={() => setMobileOpen(false)} className="text-xs font-bold text-[#005274] py-1">🏷️ Best Offers</Link>
                          <Link to="/new-arrivals" onClick={() => setMobileOpen(false)} className="text-xs font-bold text-amber-600 py-1">⚡ New Arrivals</Link>
                          <Link to="/featured" onClick={() => setMobileOpen(false)} className="text-xs font-bold text-purple-600 py-1">⭐ Featured</Link>
                        </div>
                        {categories.map(cat => (
                          <div key={cat._id}>
                            {cat.subcategories.length > 0 ? (
                              <>
                                <button
                                  onClick={() => setExpandedMobileCat(expandedMobileCat === cat._id ? null : cat._id)}
                                  className="w-full flex items-center justify-between pl-6 pr-4 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-100 transition"
                                >
                                  <span>{cat.name}</span>
                                  <FiChevronDown className={`transition-transform duration-200 text-gray-400 ${expandedMobileCat === cat._id ? 'rotate-180' : ''}`} />
                                </button>
                                {expandedMobileCat === cat._id && (
                                  <div className="pl-8 pb-1 space-y-0.5 border-l-2 border-gray-200 ml-6">
                                    <Link
                                      to={`/products?category=${encodeURIComponent(cat.name)}`}
                                      onClick={() => setMobileOpen(false)}
                                      className="block px-3 py-1.5 text-[11px] font-bold text-[#005274]"
                                    >
                                      View All {cat.name}
                                    </Link>
                                    {cat.subcategories.map(sub => (
                                      <Link
                                        key={sub._id}
                                        to={`/products?category=${encodeURIComponent(cat.name)}&subcategory=${encodeURIComponent(sub.name)}`}
                                        onClick={() => setMobileOpen(false)}
                                        className="block px-3 py-1.5 text-[11px] font-semibold text-gray-500 hover:text-gray-700 transition"
                                      >
                                        {sub.name}
                                      </Link>
                                    ))}
                                  </div>
                                )}
                              </>
                            ) : (
                              <Link
                                to={`/products?category=${encodeURIComponent(cat.name)}`}
                                onClick={() => setMobileOpen(false)}
                                className="block pl-6 pr-4 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-100 transition"
                              >
                                {cat.name}
                              </Link>
                            )}
                          </div>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>

                {/* Rest of Nav Links */}
                {navItems.filter(item => item.path !== '/').map(item => (
                  <li key={item.label}>
                    <Link
                      to={item.path}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center px-4 py-3 text-sm font-semibold transition ${
                        location.pathname === item.path
                          ? 'bg-[#005274]/8 text-[#005274] font-bold border-l-4 border-[#005274]'
                          : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}

                {/* Orders (auth-gated) */}
                <li>
                  <button
                    onClick={() => {
                      if (!user) {
                        onAuthOpen('login');
                        setMobileOpen(false);
                      } else {
                        navigate('/profile?tab=orders');
                        setMobileOpen(false);
                      }
                    }}
                    className="w-full flex items-center px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition"
                  >
                    Orders
                  </button>
                </li>

                {/* Wishlist */}
                <li>
                  <Link
                    to="/wishlist"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-between px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition"
                  >
                    <span>Wishlist</span>
                    {wishlistCount > 0 && (
                      <span className="bg-[#0a5875] text-white text-[10px] font-black px-2 py-0.5 rounded-full">{wishlistCount}</span>
                    )}
                  </Link>
                </li>
              </ul>

              {/* Drawer Footer */}
              <div className="px-4 py-3 border-t border-gray-100 bg-gray-50 shrink-0">
                <a href="tel:+919853583228" className="flex items-center gap-2 text-xs text-gray-500 font-medium">
                  📞 +91 98535 83228
                </a>
                <a href="mailto:componentsdukan@gmail.com" className="flex items-center gap-2 text-xs text-gray-500 font-medium mt-1">
                  ✉ componentsdukan@gmail.com
                </a>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
