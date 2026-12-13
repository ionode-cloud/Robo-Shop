import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { motion } from 'framer-motion';
import {
  FiArrowRight, FiZap, FiTrendingUp,
  FiShield, FiTruck, FiHeadphones, FiRefreshCw, FiStar, FiMail, FiCheck,
  FiSearch
} from 'react-icons/fi';
import { MdElectricBolt } from 'react-icons/md';
import { addToCart, openDrawer } from '../store/cartSlice';

import ProductCard from '../components/ui/ProductCard';
import ProductSlider from '../components/ui/ProductSlider';
import CountdownTimer from '../components/ui/CountdownTimer';
import api, { getMediaUrl } from '../lib/api';
import { getProductPath } from '../utils/productUrl';
import { getSocket } from '../lib/socket';
import { getRecentlyViewed } from '../lib/recentlyViewed';

/* ── Static Fallback Hero Slides ── */
const heroSlides = [
  {
    id: 1,
    tag: 'Mega Sale',
    title: 'ESP32',
    subtitle: 'Development Kits',
    description: 'Build Smart IoT Projects with the latest ESP32 boards. Up to 40% OFF this week only!',
    cta: 'Shop Now',
    ctaLink: '/products?category=ESP32',
    badge: '40% OFF',
    bg: 'from-[#0F172A] via-[#1e3a8a] to-[#2563eb]',
    image: '/images/hero-esp32.png',
    accentColor: '#06B6D4',
  },
  {
    id: 2,
    tag: 'New Collection',
    title: 'Arduino',
    subtitle: 'Boards & Shields',
    description: 'Perfect for Makers & Students. Complete Arduino collection from beginner to pro kits.',
    cta: 'Explore',
    ctaLink: '/products?category=Arduino',
    badge: 'NEW',
    bg: 'from-[#0F172A] via-[#1a1a5e] to-[#2563eb]',
    image: '/images/hero-arduino.png',
    accentColor: '#22d3ee',
  },
  {
    id: 3,
    tag: 'Best Seller',
    title: 'Robotics',
    subtitle: 'Starter Kits',
    description: 'Learn & Build Faster with our complete robotics kits. Everything you need in one box!',
    cta: 'Buy Now',
    ctaLink: '/products?category=Robotics',
    badge: '33% OFF',
    bg: 'from-[#0c1445] via-[#0F172A] to-[#1e3a8a]',
    image: '/images/hero-robotics.png',
    accentColor: '#a78bfa',
  },
];

const promoCards = [
  {
    title: 'Wireless Modules',
    subtitle: 'WiFi & Bluetooth',
    discount: 'Up to 35% OFF',
    bg: 'from-blue-600 to-cyan-500',
    icon: '📶',
    link: '/products?category=Modules',
  },
  {
    title: 'Sensors Collection',
    subtitle: 'Smart Sensing',
    discount: 'Starting ₹59',
    bg: 'from-indigo-600 to-blue-500',
    icon: '📡',
    link: '/products?category=Sensors',
  },
  {
    title: 'Robotics Kits',
    subtitle: 'Learn & Build',
    discount: 'Kits from ₹1999',
    bg: 'from-cyan-600 to-teal-500',
    icon: '🤖',
    link: '/products?category=Robotics',
  },
];

const features = [
  { icon: FiTruck, label: 'Free Shipping', sub: 'Orders above ₹500', link: null },
  { icon: FiShield, label: 'Secure Payment', sub: '100% Protected Razorpay/COD', link: null },
  { icon: FiRefreshCw, label: 'Easy Returns', sub: '7-day replacement policy', link: null },
  { icon: FiHeadphones, label: '24/7 Support', sub: 'Dedicated maker support', link: '/contact' },
];

const defaultColors = [
  "from-blue-500 to-blue-700",
  "from-cyan-500 to-blue-600",
  "from-indigo-500 to-purple-600",
  "from-violet-500 to-purple-700",
  "from-sky-500 to-cyan-600",
  "from-blue-400 to-indigo-600",
  "from-teal-500 to-cyan-700",
  "from-blue-600 to-blue-900"
];
const defaultIcons = ["🔲", "⚡", "📡", "🖥️", "⚙️", "📶", "🤖", "🔋", "🔌", "🔧"];

export default function Home() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [bestOffers, setBestOffers] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [trendingProducts, setTrendingProducts] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [loading, setLoading] = useState(true);

  // Hero section search query state
  const [heroSearchQuery, setHeroSearchQuery] = useState('');

  // Daily Deal Timer countdown states
  const [timeLeft, setTimeLeft] = useState({ hrs: '00', min: '00', sec: '00' });

  useEffect(() => {
    const updateTimer = () => {
      const now = new Date();
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);
      const diff = endOfDay - now;
      if (diff <= 0) {
        setTimeLeft({ hrs: '00', min: '00', sec: '00' });
        return;
      }
      const hrs = String(Math.floor(diff / (1000 * 60 * 60))).padStart(2, '0');
      const min = String(Math.floor((diff / (1000 * 60)) % 60)).padStart(2, '0');
      const sec = String(Math.floor((diff / 1000) % 60)).padStart(2, '0');
      setTimeLeft({ hrs, min, sec });
    };
    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, []);

  // Hero suggestions states
  const [heroSuggestions, setHeroSuggestions] = useState([]);
  const [heroSuggestionsLoading, setHeroSuggestionsLoading] = useState(false);
  const [showHeroSuggestions, setShowHeroSuggestions] = useState(false);

  const HERO_POPULAR_SEARCHES = ['ESP32', 'Arduino UNO', 'Servo Motor', 'OLED Display', 'L298N', 'DHT22', 'Raspberry Pi', 'Step Down Buck'];

  useEffect(() => {
    if (!heroSearchQuery.trim()) {
      setHeroSuggestions([]);
      return;
    }
    const delayDebounce = setTimeout(async () => {
      setHeroSuggestionsLoading(true);
      try {
        const { data } = await api.get(`/products?search=${encodeURIComponent(heroSearchQuery.trim())}&limit=6`);
        setHeroSuggestions(data.products || []);
      } catch (err) {
        setHeroSuggestions([]);
      } finally {
        setHeroSuggestionsLoading(false);
      }
    }, 300);
    return () => clearTimeout(delayDebounce);
  }, [heroSearchQuery]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (!e.target.closest('#hero-search-form')) {
        setShowHeroSuggestions(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  // Dynamic Site Config settings states
  const [heroTag, setHeroTag] = useState('142 MAKERS CHECKED OUT IN THE LAST HOUR');
  const [heroTitle, setHeroTitle] = useState('Everything your next build needs.');
  const [heroDescription, setHeroDescription] = useState('Genuine ESP32, Arduino, sensors and robotics kits — sorted, bench-tested, and shipped within 24 hours from Bhubaneswar.');
  const [searchPlaceholder, setSearchPlaceholder] = useState("Try 'servo motor' or 'OLED'...");
  const [featurePill1, setFeaturePill1] = useState('50,000+ makers served');
  const [featurePill2, setFeaturePill2] = useState('1-yr replacement warranty');
  const [featurePill3, setFeaturePill3] = useState('COD available');
  const [dealOfDay, setDealOfDay] = useState({
    badge: '⚡ Deal of the day',
    name: 'MPU6050 6-axis IMU Sensor',
    price: 99,
    oldPrice: 179,
    discount: '45% OFF',
    image: '/favicon.svg',
    buttonText: 'ADD DEAL TO CART',
    buttonLink: '/products'
  });

  const [slides, setSlides] = useState(heroSlides);
  const [autoplaySpeed, setAutoplaySpeed] = useState(5000);
  const [rightPromoCards, setRightPromoCards] = useState(promoCards);
  const [megaSale, setMegaSale] = useState({
    tag: 'Limited Time Offer',
    title: 'ComponentsDukan Mega Sale',
    description: 'Get huge discounts on IoT Components, Microcontrollers & Robotics Kits!',
    startDate: '2026-07-06T00:00:00',
    endDate: '2026-12-31T23:59:59',
    ctaText: 'Shop Now — Save Big!',
    ctaLink: '/products'
  });

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubbed, setNewsletterSubbed] = useState(false);

  const loadHomeData = async () => {
    setLoading(true);
    try {
      let contentRes;
      try {
        contentRes = await api.get('/admin/content/home');
      } catch {
        contentRes = await api.get('/content/home');
      }

      const [catRes, featRes, newRes, bestRes, allProdRes] = await Promise.all([
        api.get('/categories'),
        api.get('/products?featured=true&limit=30'),
        api.get('/products?isNew=true&limit=30'),
        api.get('/products?isBestOffer=true&limit=30'),
        api.get('/products?limit=30')
      ]);

      setCategories(catRes.data.categories || []);
      setFeaturedProducts((featRes.data.products || []).filter(p => p.isFeatured === true));
      setNewArrivals((newRes.data.products || []).filter(p => p.isNew === true));
      setBestOffers((bestRes.data.products || []).filter(p => p.isBestOffer === true));

      const allProds = allProdRes.data.products || [];
      setTrendingProducts(allProds.slice(0, 30));

      setRecentlyViewed(getRecentlyViewed());

      const dbHomeData = contentRes?.data?.data || {};
      if (dbHomeData.heroTag) setHeroTag(dbHomeData.heroTag);
      if (dbHomeData.heroTitle) setHeroTitle(dbHomeData.heroTitle);
      if (dbHomeData.heroDescription) setHeroDescription(dbHomeData.heroDescription);
      if (dbHomeData.searchPlaceholder) setSearchPlaceholder(dbHomeData.searchPlaceholder);
      if (dbHomeData.featurePill1) setFeaturePill1(dbHomeData.featurePill1);
      if (dbHomeData.featurePill2) setFeaturePill2(dbHomeData.featurePill2);
      if (dbHomeData.featurePill3) setFeaturePill3(dbHomeData.featurePill3);
      if (dbHomeData.dealOfDay) {
        setDealOfDay({
          badge: dbHomeData.dealOfDay.badge || '⚡ Deal of the day',
          name: dbHomeData.dealOfDay.name || 'MPU6050 6-axis IMU Sensor',
          price: dbHomeData.dealOfDay.price !== undefined ? dbHomeData.dealOfDay.price : 99,
          oldPrice: dbHomeData.dealOfDay.oldPrice !== undefined ? dbHomeData.dealOfDay.oldPrice : 179,
          discount: dbHomeData.dealOfDay.discount || '45% OFF',
          image: dbHomeData.dealOfDay.image || '/favicon.svg',
          buttonText: dbHomeData.dealOfDay.buttonText || 'ADD DEAL TO CART',
          buttonLink: dbHomeData.dealOfDay.buttonLink || '/products'
        });
      }

      if (dbHomeData.slides && dbHomeData.slides.length > 0) {
        setSlides(dbHomeData.slides);
      }
      if (dbHomeData.autoplaySpeed) {
        setAutoplaySpeed(dbHomeData.autoplaySpeed);
      }
    } catch (err) {
      console.error('Failed to load home page data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHomeData();
    const socket = getSocket();
    const handleUpdate = () => loadHomeData();
    socket.on('products_update', handleUpdate);
    socket.on('categories_update', handleUpdate);
    socket.on('site_content_update', handleUpdate);
    window.addEventListener('recentlyViewedUpdated', () => setRecentlyViewed(getRecentlyViewed()));
    return () => {
      socket.off('products_update', handleUpdate);
      socket.off('categories_update', handleUpdate);
      socket.off('site_content_update', handleUpdate);
    };
  }, []);

  const handleNewsletterSubmit = (e) => {
    e.preventDefault();
    if (newsletterEmail.trim()) {
      setNewsletterSubbed(true);
      window.dispatchEvent(new CustomEvent('showToast', {
        detail: { type: 'success', message: 'Thank you for subscribing to ComponentsDukan updates!' }
      }));
      setNewsletterEmail('');
    }
  };

  return (
    <div className="bg-white min-h-screen w-full">
      {/* ════ 1. SPLIT BLUEPRINT-GRID HERO BANNER ════ */}
      <section className="py-4 sm:py-6 md:py-8 relative w-full blueprint-grid border-b border-sky-100/50">
        <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            
            {/* Left Column: Hero Text, Search, Badges */}
            <div className="lg:col-span-7 space-y-4 sm:space-y-5">
              {/* Makers Tag */}
              <div className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold tracking-wider px-3 py-1.5 rounded-full bg-sky-50 text-sky-700 border border-sky-100 shadow-xs uppercase">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-pulse shrink-0" />
                {heroTag || '142 Makers checked out in the last hour'}
              </div>

              {/* Heading */}
              <h1 className="font-sans font-black text-3xl sm:text-4xl md:text-5xl lg:text-6xl text-gray-900 leading-tight tracking-tight">
                {heroTitle || 'Everything your next build needs.'}
              </h1>

              {/* Description */}
              <p className="text-gray-500 text-sm sm:text-base leading-relaxed max-w-xl">
                {heroDescription || 'Genuine ESP32, Arduino, sensors and robotics kits — sorted, bench-tested, and shipped within 24 hours from Bhubaneswar.'}
              </p>

              {/* Search Bar */}
              <div className="relative w-full max-w-lg" id="hero-search-form">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (heroSearchQuery.trim()) {
                      navigate(`/products?q=${encodeURIComponent(heroSearchQuery.trim())}`);
                      setShowHeroSuggestions(false);
                    }
                  }}
                  className="flex items-center bg-white rounded-2xl shadow-md border border-gray-100 p-1 sm:p-1.5 w-full"
                >
                  <div className="flex-1 flex items-center gap-2 px-2.5 sm:px-3">
                    <FiSearch className="text-gray-400 text-base sm:text-lg shrink-0" />
                    <input
                      type="text"
                      value={heroSearchQuery}
                      onChange={(e) => {
                        setHeroSearchQuery(e.target.value);
                        setShowHeroSuggestions(true);
                      }}
                      onFocus={() => setShowHeroSuggestions(true)}
                      placeholder={searchPlaceholder || "Try 'servo motor' or 'OLED'..."}
                      className="w-full bg-transparent border-none text-xs sm:text-sm text-gray-800 focus:outline-none py-2 sm:py-2.5"
                    />
                  </div>
                  <button type="submit" className="bg-[#005274] hover:bg-[#00415c] text-white font-bold text-xs sm:text-sm px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl transition-all shadow-xs shrink-0 active:scale-95">
                    Search
                  </button>
                </form>

                {/* Suggestions Dropdown */}
                {showHeroSuggestions && (
                  <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-gray-200 rounded-2xl shadow-2xl z-[999] max-h-[380px] overflow-y-auto">
                    {!heroSearchQuery.trim() ? (
                      /* Popular searches when empty */
                      <div className="p-4">
                        <p className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                          <span className="text-[#005274]">🔥</span> Popular Searches
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {HERO_POPULAR_SEARCHES.map(term => (
                            <button
                              key={term}
                              onClick={() => { setHeroSearchQuery(term); setShowHeroSuggestions(true); }}
                              className="text-xs font-semibold bg-sky-50 text-[#0a5875] hover:bg-[#005274]/10 px-3 py-1.5 rounded-full border border-sky-100 transition"
                            >
                              {term}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : heroSuggestionsLoading && heroSuggestions.length === 0 ? (
                      <div className="p-5 text-center text-xs text-gray-400 font-semibold flex items-center justify-center gap-2">
                        <div className="w-4 h-4 border-2 border-[#005274]/20 border-t-[#005274] rounded-full animate-spin" />
                        Searching catalog...
                      </div>
                    ) : heroSuggestions.length === 0 ? (
                      <div className="p-5 text-center text-xs text-gray-400 italic">
                        No products found for "{heroSearchQuery}"
                      </div>
                    ) : (
                      <div>
                        <div className="divide-y divide-gray-50">
                          {heroSuggestions.map((prod) => (
                            <Link
                              key={prod._id || prod.id}
                              to={getProductPath(prod)}
                              onClick={() => { setShowHeroSuggestions(false); setHeroSearchQuery(''); }}
                              className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors"
                            >
                              <div className="w-11 h-11 rounded-xl border border-gray-100 bg-gray-50 flex items-center justify-center shrink-0 overflow-hidden">
                                <img
                                  src={getMediaUrl(prod.image)}
                                  alt={prod.name}
                                  className="w-10 h-10 object-contain"
                                  onError={(e) => { e.target.src = '/favicon.svg'; }}
                                />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-gray-900 truncate leading-tight">{prod.name}</p>
                                <p className="text-[11px] text-gray-400 mt-0.5 uppercase tracking-wide">{prod.category}</p>
                              </div>
                              <span className="text-sm font-black text-[#005274] shrink-0 bg-[#005274]/8 px-2.5 py-1 rounded-lg">
                                ₹{Number(prod.price).toLocaleString('en-IN')}
                              </span>
                            </Link>
                          ))}
                        </div>
                        <Link
                          to={`/products?q=${encodeURIComponent(heroSearchQuery.trim())}`}
                          onClick={() => { setShowHeroSuggestions(false); setHeroSearchQuery(''); }}
                          className="flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold text-[#005274] bg-gradient-to-r from-[#005274]/5 to-[#005274]/10 hover:from-[#005274]/10 hover:to-[#005274]/15 transition-all rounded-b-2xl"
                        >
                          <FiSearch className="w-3 h-3" />
                          View All Results for "{heroSearchQuery}" →
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Maker Badges */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {featurePill1 && (
                  <span className="text-[10px] font-medium text-gray-500 bg-white/80 border border-gray-200 px-3 py-1.5 rounded-full shadow-xs flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    {featurePill1}
                  </span>
                )}
                {featurePill2 && (
                  <span className="text-[10px] font-medium text-gray-500 bg-white/80 border border-gray-200 px-3 py-1.5 rounded-full shadow-xs flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    {featurePill2}
                  </span>
                )}
                {featurePill3 && (
                  <span className="text-[10px] font-medium text-gray-500 bg-white/80 border border-gray-200 px-3 py-1.5 rounded-full shadow-xs flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                    {featurePill3}
                  </span>
                )}
              </div>
            </div>

            {/* Right Column: Deal of the Day Box — hidden on mobile, shown lg+ */}
            <div className="hidden lg:flex lg:col-span-5 justify-center lg:justify-end">
              {(() => {
                const dealItem = {
                  name: dealOfDay.name || 'MPU6050 6-axis IMU Sensor',
                  price: dealOfDay.price !== undefined ? dealOfDay.price : 99,
                  oldPrice: dealOfDay.oldPrice !== undefined ? dealOfDay.oldPrice : 179,
                  image: dealOfDay.image || '/favicon.svg'
                };
                const dealDiscountText = dealOfDay.discount || `${dealItem.oldPrice ? Math.round(((dealItem.oldPrice - dealItem.price) / dealItem.oldPrice) * 100) : 45}% OFF`;

                const handleAddDealToCart = (e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  dispatch(addToCart({ ...dealItem, quantity: 1 }));
                  dispatch(openDrawer());
                  window.dispatchEvent(new CustomEvent('showToast', {
                    detail: { type: 'success', message: `Added '${dealItem.name}' to cart.` }
                  }));
                };

                return (
                  <div className="w-full max-w-[380px] bg-[#0a5875] text-white rounded-3xl p-5 shadow-2xl relative flex flex-col justify-between overflow-hidden group">
                    {/* Background decorative pattern */}
                    <div className="absolute inset-0 opacity-5 pointer-events-none bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]" />
                    
                    <div>
                      {/* Top Header Row */}
                      <div className="flex items-center justify-between mb-4">
                        <span className="inline-flex items-center gap-1 text-[9px] font-mono font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/10 text-white border border-white/5">
                          {dealOfDay.badge || '⚡ Deal of the day'}
                        </span>
                      </div>

                      {/* Centered Circle Product Image Frame */}
                      <div className="relative w-36 h-36 mx-auto rounded-full bg-white/10 flex items-center justify-center p-3 mb-4 shadow-inner border border-white/10 overflow-hidden">
                        <Link to={dealOfDay.buttonLink || '/products'} className="w-full h-full flex items-center justify-center">
                          <img
                            src={getMediaUrl(dealItem.image)}
                            alt={dealItem.name}
                            className="max-h-full max-w-full object-contain drop-shadow-md group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => { e.target.src = '/favicon.svg'; }}
                          />
                        </Link>
                      </div>

                      {/* Product Name */}
                      <Link to={dealOfDay.buttonLink || '/products'} className="block text-center hover:underline mb-2 shrink-0">
                        <h3 className="font-sans font-bold text-white text-base leading-snug line-clamp-1">
                          {dealItem.name}
                        </h3>
                      </Link>

                      {/* Price display row */}
                      <div className="flex items-baseline justify-center gap-2 mb-4">
                        <span className="font-extrabold text-2xl text-white">
                          ₹{dealItem.price}
                        </span>
                        {dealItem.oldPrice > 0 && (
                          <span className="text-white/60 text-sm line-through font-mono">
                            ₹{dealItem.oldPrice}
                          </span>
                        )}
                        <span className="bg-[#ffd54f] text-[#332200] font-mono font-black text-[9px] px-2 py-0.5 rounded-md uppercase tracking-wider">
                          {dealDiscountText}
                        </span>
                      </div>
                    </div>

                    {/* Timer controls row */}
                    <div className="flex items-center justify-center gap-3 mb-5">
                      <div className="bg-white/10 border border-white/5 text-white w-14 py-1.5 flex flex-col items-center justify-center rounded-2xl shadow-sm">
                        <span className="font-mono font-black text-lg leading-none">{timeLeft.hrs}</span>
                        <span className="text-[8px] font-bold text-white/50 tracking-wider mt-0.5">HRS</span>
                      </div>
                      <div className="bg-white/10 border border-white/5 text-white w-14 py-1.5 flex flex-col items-center justify-center rounded-2xl shadow-sm">
                        <span className="font-mono font-black text-lg leading-none">{timeLeft.min}</span>
                        <span className="text-[8px] font-bold text-white/50 tracking-wider mt-0.5">MIN</span>
                      </div>
                      <div className="bg-white/10 border border-white/5 text-white w-14 py-1.5 flex flex-col items-center justify-center rounded-2xl shadow-sm">
                        <span className="font-mono font-black text-lg leading-none">{timeLeft.sec}</span>
                        <span className="text-[8px] font-bold text-white/50 tracking-wider mt-0.5">SEC</span>
                      </div>
                    </div>

                    {/* Add to Cart button */}
                    <button
                      type="button"
                      onClick={handleAddDealToCart}
                      className="w-full bg-white hover:bg-gray-100 text-[#0a5875] font-black text-xs uppercase tracking-wider py-3 rounded-2xl shadow-lg transition-all duration-200 active:scale-98 flex items-center justify-center"
                    >
                      {dealOfDay.buttonText || 'Add deal to cart'}
                    </button>
                  </div>
                );
              })()}
            </div>

          </div>
        </div>
      </section>

      {/* ════ 2. POPULAR CATEGORIES ════ */}
      <section id="categories" className="py-3 bg-gray-50/60 w-full">
        <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10">
          <div className="flex items-end justify-between mb-2">
            <div>
              <h2 className="section-title">Popular Categories</h2>
              <p className="text-gray-500 text-xs mt-1">Browse microcontrollers, sensors, modules & robotics</p>
            </div>
            {showAllCategories ? (
              <button
                onClick={() => setShowAllCategories(false)}
                className="text-[#005274] font-bold text-xs flex items-center gap-1 hover:text-[#00415c] transition-all"
              >
                Show Less
              </button>
            ) : (
              categories.length > 4 && (
                <button
                  onClick={() => setShowAllCategories(true)}
                  className="text-[#005274] font-bold text-xs flex items-center gap-1 hover:text-[#00415c] transition-all"
                >
                  View All <FiArrowRight />
                </button>
              )
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-6">
              <div className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
            </div>
          ) : (
            <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-10 gap-2 sm:gap-3">
              {categories.map((cat, i) => {
                const color = defaultColors[i % defaultColors.length];
                const icon = defaultIcons[i % defaultIcons.length];

                // CSS-only responsive visibility (no JS breakpoint detection):
                // Mobile (< sm): show only first 4 unless expanded
                // Desktop (>= sm): show first 10 unless expanded
                let visClass = '';
                if (!showAllCategories) {
                  if (i >= 10) {
                    visClass = 'hidden';
                  } else if (i >= 4) {
                    visClass = 'hidden sm:flex';
                  }
                }

                return (
                  <Link
                    key={cat._id}
                    to={`/products?category=${encodeURIComponent(cat.name)}`}
                    className={`group flex-col items-center bg-white rounded-2xl p-3 shadow-xs hover:shadow-md hover:-translate-y-1 transition-all duration-200 text-center border border-gray-100 ${visClass || 'flex'}`}
                  >
                    <div className={`w-11 h-11 bg-gradient-to-br ${color} rounded-2xl flex items-center justify-center mb-2 text-lg shadow-xs group-hover:scale-110 transition-transform`}>
                      {icon}
                    </div>
                    <span className="font-bold text-gray-800 text-xs group-hover:text-primary-600 transition-colors truncate w-full">
                      {cat.name}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ════ 3. BEST SELLERS SLIDER ════ */}
      <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-1">
        <ProductSlider
          title="Best Sellers"
          subtitle="Top rated IoT & robotics components choice of 10,000+ makers"
          products={bestOffers}
          viewAllLink="/offers"
        />
      </div>

      {/* ════ 4. FEATURED PRODUCTS SLIDER ════ */}
      <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-1 bg-gray-50/40 rounded-2xl my-1">
        <ProductSlider
          title="Featured Products"
          subtitle="Handpicked premium boards, shields, and development kits"
          products={featuredProducts}
          viewAllLink="/featured"
        />
      </div>

      {/* ════ 5. TRENDING PRODUCTS SLIDER ════ */}
      <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-1">
        <ProductSlider
          title="Trending Products"
          subtitle="Most popular items currently selling fast across India"
          products={trendingProducts}
          viewAllLink="/products"
        />
      </div>

      {/* ════ 6. NEW ARRIVALS SLIDER ════ */}
      <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10 py-1 mb-2">
        <ProductSlider
          title="New Arrivals"
          subtitle="Fresh stock, latest sensors and diagnostic tools just in store"
          products={newArrivals}
          viewAllLink="/new-arrivals"
        />
      </div>
    </div>
  );
}
