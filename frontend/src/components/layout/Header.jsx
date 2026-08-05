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

  const [categories, setCategories] = useState([]);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [activeMenuCat, setActiveMenuCat] = useState(null);
  const [activeMenuProducts, setActiveMenuProducts] = useState([]);
  const [loadingMenuProducts, setLoadingMenuProducts] = useState(false);
  const [mobileCategoriesOpen, setMobileCategoriesOpen] = useState(false);
  const [expandedMobileCat, setExpandedMobileCat] = useState(null);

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
        className="sticky top-0 z-50 bg-white transition-all duration-300 shadow-xs"
      >
        {/* ── TOP BAR (Dark Blue) ── */}
        <div className="bg-[#0a5875] text-white py-1.5 px-4 text-[12px] flex items-center justify-between border-b border-white/5 w-full">
          {/* Left info (Marquee) */}
          <div className="flex-1 mr-4 overflow-hidden flex select-none relative h-4">
            <div className="animate-marquee flex gap-8 shrink-0 pr-8">
              <span>🔧 Free shipping above ₹999</span>
              <span>•</span>
              <span>COD available on all orders</span>
              <span>•</span>
              <span>Same-day dispatch before 2 PM</span>
              <span>•</span>
              <span>50,000+ makers trust Robo-Shop</span>
              <span>•</span>
              <span>1-year replacement warranty</span>
              <span>•</span>
            </div>
            <div className="animate-marquee flex gap-8 shrink-0 pr-8" aria-hidden="true">
              <span>🔧 Free shipping above ₹999</span>
              <span>•</span>
              <span>COD available on all orders</span>
              <span>•</span>
              <span>Same-day dispatch before 2 PM</span>
              <span>•</span>
              <span>50,000+ makers trust Robo-Shop</span>
              <span>•</span>
              <span>1-year replacement warranty</span>
              <span>•</span>
            </div>
          </div>
          {/* Right info */}
          <div className="hidden sm:flex items-center gap-4 shrink-0">
            <a href="tel:+919853583228" className="flex items-center gap-1 hover:text-white/80 transition">
              <span>|  📞</span> +91 98535 83228
            </a>
            <a href="mailto:support@robogenesis.in" className="flex items-center gap-1 hover:text-white/80 transition">
              <span>|  ✉</span> support@robogenesis.in
            </a>
          </div>
        </div>

        {/* ════ MAIN HEADER ROW ════ */}
        <div className="blueprint-grid border-b border-gray-100 py-2.5">
          <div className="container-custom flex items-center justify-between gap-3 sm:gap-6">

            {/* ── Brand Logo ── */}
            <Link to="/" className="flex items-center gap-1.5 shrink-0 select-none">
              <span className="text-xl"></span>
              <span className="font-sans font-black text-lg tracking-wider text-gray-900 leading-none">
                ROBO-SHOP
              </span>
            </Link>

            {/* ── Search Bar ── */}
            <div className="hidden sm:flex flex-1 max-w-xl relative" id="header-search-form">
              <form
                onSubmit={handleSearchSubmit}
                className="flex w-full rounded-2xl border border-gray-200 focus-within:border-[#005274] focus-within:ring-2 focus-within:ring-[#005274]/20 transition-all bg-white shadow-sm items-center gap-2 overflow-visible"
              >
                <FiSearch className="text-gray-400 text-sm shrink-0 ml-3.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => { setSearchQuery(e.target.value); setShowSuggestions(true); }}
                  onFocus={() => setShowSuggestions(true)}
                  onKeyDown={handleKeyDown}
                  placeholder="Search ESP32, Arduino, DHT22, L298N..."
                  className="flex-1 text-xs text-gray-800 placeholder-gray-400 bg-transparent focus:outline-none min-w-0 py-2.5"
                />
                <button
                  type="submit"
                  className="shrink-0 bg-[#005274] hover:bg-[#00415c] text-white text-xs font-bold px-4 py-2.5 rounded-r-2xl transition-colors"
                >
                  Search
                </button>
              </form>

              {/* Suggestions & Search Overlay Dropdown */}
              <AnimatePresence>
                {showSuggestions && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.15 }}
                    className="absolute left-0 right-0 top-full mt-2 bg-white border border-gray-200 rounded-2xl shadow-2xl z-[999] max-h-[400px] overflow-y-auto"
                  >
                    {/* Live query results */}
                    {searchQuery.trim() ? (
                      suggestionsLoading && suggestions.length === 0 ? (
                        <div className="p-6 text-center text-xs text-gray-400 font-semibold flex items-center justify-center gap-2">
                          <div className="w-4 h-4 border-2 border-[#005274]/20 border-t-[#005274] rounded-full animate-spin" />
                          Searching catalog...
                        </div>
                      ) : suggestions.length === 0 ? (
                        <div className="p-6 text-center text-xs text-gray-400 italic font-semibold">
                          No matching products found for "{searchQuery}"
                        </div>
                      ) : (
                        <div className="divide-y divide-gray-50">
                          {suggestions.map((p, idx) => (
                            <Link
                              key={p._id || p.id}
                              to={`/products/${p._id || p.id}`}
                              onClick={() => { setShowSuggestions(false); setSearchQuery(''); saveRecentSearch(searchQuery); }}
                              className={`flex items-center gap-3 px-4 py-3 transition-colors text-left ${
                                selectedIndex === idx ? 'bg-blue-50/60' : 'hover:bg-gray-50'
                              }`}
                            >
                              <div className="w-11 h-11 rounded-xl border border-gray-100 bg-gray-50 flex items-center justify-center shrink-0 overflow-hidden">
                                <img
                                  src={getMediaUrl(p.image)}
                                  alt={p.name}
                                  className="w-10 h-10 object-contain"
                                  onError={(e) => { e.target.src = '/favicon.svg'; }}
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-gray-800 truncate leading-tight">{p.name}</p>
                                <p className="text-[10px] text-gray-400 mt-0.5 uppercase tracking-wide">{p.category}</p>
                              </div>
                              <span className="text-xs font-black text-[#005274] bg-[#005274]/8 px-2 py-0.5 rounded-lg shrink-0">
                                ₹{p.price?.toLocaleString('en-IN')}
                              </span>
                            </Link>
                          ))}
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
                      /* Default view: Recent & Popular Searches */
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

            {/* ── Inline Navigation Links ── */}
            <div className="hidden lg:flex items-center gap-4 text-xs font-bold text-gray-700 shrink-0">
              
              {/* Categories Hover Dropdown Container */}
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
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="absolute left-0 mt-1.5 w-[600px] h-[500px] bg-white border border-gray-150 rounded-2xl shadow-xl z-50 flex overflow-hidden text-left"
                    >
                      {/* Left Panel: Promos + Categories List (width 250px) */}
                      <div className="w-[250px] border-r border-gray-100 flex flex-col h-full bg-gray-50/50">
                        {/* Section 1: Promos */}
                        <div className="p-3 border-b border-gray-100 flex flex-col gap-1 bg-white">
                          <Link to="/offers" onClick={() => setCategoriesOpen(false)} className="flex items-center gap-2 text-xs font-bold text-[#005274] hover:bg-gray-50 p-2 rounded-xl transition">
                            🏷️ The Best Offers
                          </Link>
                          <Link to="/new-arrivals" onClick={() => setCategoriesOpen(false)} className="flex items-center gap-2 text-xs font-bold text-amber-600 hover:bg-gray-50 p-2 rounded-xl transition">
                            ⚡ New Arrivals
                          </Link>
                          <Link to="/featured" onClick={() => setCategoriesOpen(false)} className="flex items-center gap-2 text-xs font-bold text-purple-600 hover:bg-gray-50 p-2 rounded-xl transition">
                            ⭐ Featured
                          </Link>
                        </div>

                        {/* Section 2: Categories List */}
                        <div className="flex-1 overflow-y-auto p-2 space-y-0.5 scrollbar-none">
                          <p className="text-[9px] font-extrabold text-gray-400 uppercase tracking-wider px-3 py-1.5">Product Categories</p>
                          {categories.map(cat => {
                            const isActive = activeMenuCat?._id === cat._id;
                            return (
                              <Link
                                key={cat._id}
                                to={`/products?category=${encodeURIComponent(cat.name)}`}
                                onClick={() => setCategoriesOpen(false)}
                                onMouseEnter={() => setActiveMenuCat(cat)}
                                className={`flex items-center justify-between text-xs font-semibold px-3 py-2.5 rounded-xl transition w-full ${
                                  isActive 
                                    ? 'bg-white text-[#005274] shadow-xs border-l-4 border-[#005274] font-bold' 
                                    : 'text-gray-700 hover:bg-gray-100'
                                }`}
                              >
                                <span>{cat.name}</span>
                                <FiChevronRight className={`text-gray-400 transition-transform ${isActive ? 'translate-x-0.5 text-[#005274]' : ''}`} />
                              </Link>
                            );
                          })}
                        </div>
                      </div>

                      {/* Right Panel: Subcategories & Product Names Grid (width 350px) */}
                      <div className="w-[350px] p-5 flex flex-col h-full bg-white overflow-y-auto scrollbar-none gap-4">
                        {activeMenuCat ? (
                          <>
                            <div>
                              <span className="text-[9px] font-extrabold text-[#005274] uppercase tracking-widest bg-[#005274]/5 px-2 py-0.5 rounded-md">Category Details</span>
                              <h3 className="font-display font-black text-lg text-gray-900 mt-1">{activeMenuCat.name}</h3>
                              <p className="text-gray-400 text-[10px] mt-0.5">Explore subcategories and products</p>
                            </div>

                            {/* Section 1: Subcategories */}
                            {activeMenuCat.subcategories.length > 0 && (
                              <div>
                                <p className="text-[9px] font-extrabold text-gray-400 uppercase tracking-wider mb-2">Subcategories</p>
                                <div className="grid grid-cols-2 gap-2">
                                  {activeMenuCat.subcategories.map(sub => (
                                    <Link
                                      key={sub._id}
                                      to={`/products?category=${encodeURIComponent(activeMenuCat.name)}&subcategory=${encodeURIComponent(sub.name)}`}
                                      onClick={() => setCategoriesOpen(false)}
                                      className="group flex items-center gap-1.5 text-xs text-gray-600 hover:text-[#005274] transition"
                                    >
                                      <span className="w-1.5 h-1.5 rounded-full bg-gray-300 group-hover:bg-[#005274] transition shrink-0" />
                                      <span className="font-semibold truncate">{sub.name}</span>
                                    </Link>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Section 2: Products List */}
                            <div className="flex-1 flex flex-col min-h-0 border-t border-gray-100 pt-3">
                              <p className="text-[9px] font-extrabold text-gray-400 uppercase tracking-wider mb-2">Products in Category</p>
                              
                              {loadingMenuProducts ? (
                                <div className="flex items-center justify-center py-6">
                                  <div className="w-5 h-5 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
                                </div>
                              ) : activeMenuProducts.length === 0 ? (
                                <p className="text-xs text-gray-400 italic py-4">No products found in this category</p>
                              ) : (
                                <div className="flex-1 overflow-y-auto pr-1 space-y-1.5 max-h-[220px] scrollbar-none">
                                  {activeMenuProducts.map(prod => (
                                    <Link
                                      key={prod._id}
                                      to={`/products/${prod._id}`}
                                      onClick={() => setCategoriesOpen(false)}
                                      className="group block text-xs font-semibold text-gray-700 hover:text-[#005274] bg-gray-50/50 hover:bg-gray-50 p-2 rounded-xl border border-gray-100/50 hover:border-gray-200 transition-all truncate"
                                    >
                                      📦 <span className="group-hover:underline">{prod.name}</span>
                                    </Link>
                                  ))}
                                </div>
                              )}
                            </div>
                          </>
                        ) : (
                          <div className="flex-1 flex items-center justify-center text-center text-gray-400">
                            Hover over a category to browse subcategories & products
                          </div>
                        )}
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

            {/* ── Actions: Compare, Profile, Wishlist, Cart Drawer ── */}
            <div className="flex items-center gap-3 shrink-0">
              {/* Compare */}
              <div className="relative p-1.5 text-gray-700 hover:text-[#005274] transition cursor-pointer select-none" title="Compare Products">
                <span className="text-lg">⚖️</span>
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#0a5875] text-white text-[9px] font-black rounded-full flex items-center justify-center">
                  0
                </span>
              </div>

              {/* Profile */}
              {user ? (
                <div className="relative">
                  <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="flex items-center gap-1 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs py-1.5 px-3 rounded-xl font-bold transition shrink-0"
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
                  className="p-1.5 text-[#5e35b1] hover:text-[#005274] transition shrink-0"
                  title="Sign In"
                >
                  <span className="text-xl">👤</span>
                </button>
              )}

              {/* Wishlist */}
              <Link
                to="/wishlist"
                className="relative p-1.5 text-gray-700 hover:text-[#005274] transition flex items-center shrink-0"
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
                className="bg-[#005274] hover:bg-[#00415c] text-white py-2 px-3 sm:px-4 rounded-xl flex items-center gap-1.5 shadow-xs transition-all active:scale-95 cursor-pointer focus:outline-none shrink-0"
                aria-label="Open Cart Sidebar"
              >
                <FiShoppingCart className="text-sm text-white/80" />
                <span className="hidden sm:inline text-xs font-extrabold">Cart</span>
                <span className="w-5 h-5 bg-white text-[#005274] text-[10px] font-black rounded-full flex items-center justify-center shadow-xs">
                  {cartCount}
                </span>
              </button>

              {/* Mobile Hamburger Toggle */}
              <button
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 text-gray-700 hover:bg-gray-100 rounded-xl transition"
                aria-label="Open Mobile Menu"
              >
                <FiMenu className="text-xl" />
              </button>
            </div>

          </div>
        </div>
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
                <Link to="/" onClick={() => setMobileOpen(false)} className="flex items-center gap-1.5 select-none">
                  <span className="text-xl">🔌</span>
                  <span className="font-sans font-black text-lg tracking-wider text-gray-900 leading-none">
                    ROBO-SHOP
                  </span>
                </Link>
                <button onClick={() => setMobileOpen(false)} className="p-2 text-gray-400 hover:text-red-500">
                  <FiX className="text-xl" />
                </button>
              </div>

              {/* Mobile Navigation Links */}
              <ul className="space-y-1 overflow-y-auto flex-1 scrollbar-none pr-1">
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

                {/* Collapsible Mobile Categories */}
                <li>
                  <button
                    onClick={() => setMobileCategoriesOpen(!mobileCategoriesOpen)}
                    className="w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold text-gray-700 hover:bg-gray-50 transition"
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
                        className="overflow-hidden pl-4 space-y-1 mt-1 bg-gray-50/50 rounded-xl p-2"
                      >
                        {categories.map(cat => (
                          <div key={cat._id} className="space-y-0.5">
                            {cat.subcategories.length > 0 ? (
                              <>
                                <button
                                  onClick={() => {
                                    setExpandedMobileCat(expandedMobileCat === cat._id ? null : cat._id);
                                  }}
                                  className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-150/50 rounded-lg transition"
                                >
                                  <span>{cat.name}</span>
                                  <FiChevronDown className={`transition-transform duration-200 text-gray-400 ${expandedMobileCat === cat._id ? 'rotate-180' : ''}`} />
                                </button>
                                
                                {expandedMobileCat === cat._id && (
                                  <div className="pl-3 py-1 space-y-0.5 border-l border-gray-205 ml-3">
                                    <Link
                                      to={`/products?category=${encodeURIComponent(cat.name)}`}
                                      onClick={() => setMobileOpen(false)}
                                      className="block px-3 py-1.5 text-[11px] font-bold text-[#005274] hover:bg-gray-150/50 rounded-md"
                                    >
                                      View All {cat.name}
                                    </Link>
                                    {cat.subcategories.map(sub => (
                                      <Link
                                        key={sub._id}
                                        to={`/products?category=${encodeURIComponent(cat.name)}&subcategory=${encodeURIComponent(sub.name)}`}
                                        onClick={() => setMobileOpen(false)}
                                        className="block px-3 py-1.5 text-[11px] font-semibold text-gray-500 hover:bg-gray-150/50 rounded-md transition"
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
                                className="block px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-150/50 rounded-lg transition"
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
              </ul>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
