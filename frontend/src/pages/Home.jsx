import { useRef, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination, Navigation, EffectFade } from 'swiper/modules';
import { motion } from 'framer-motion';
import {
  FiArrowRight, FiZap, FiTrendingUp,
  FiShield, FiTruck, FiHeadphones, FiRefreshCw
} from 'react-icons/fi';
import { MdElectricBolt } from 'react-icons/md';
import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/navigation';
import 'swiper/css/effect-fade';

import ProductCard from '../components/ui/ProductCard';
import CountdownTimer from '../components/ui/CountdownTimer';
import api, { getMediaUrl } from '../lib/api';
import { getSocket } from '../lib/socket';

/* ── Hero Slides Data ── */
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

/* ── Right Promo Cards ── */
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

/* ── Feature Badges ── */
const features = [
  { icon: FiTruck, label: 'Free Shipping', sub: 'Orders above ₹299', link: null },
  { icon: FiShield, label: 'Secure Payment', sub: '100% Protected', link: null },
  { icon: FiRefreshCw, label: 'Easy Returns', sub: '7-day policy', link: null },
  { icon: FiHeadphones, label: '24/7 Support', sub: 'Always here for you', link: '/contact' },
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
  const [categories, setCategories] = useState([]);
  const [bestOffers, setBestOffers] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Dynamic Site Config settings states
  const [slides, setSlides] = useState(heroSlides);
  const [autoplaySpeed, setAutoplaySpeed] = useState(5000);
  const [rightPromoCards, setRightPromoCards] = useState(promoCards);
  const [megaSale, setMegaSale] = useState({
    tag: 'Limited Time Offer',
    title: 'Robo-Shop Mega Sale',
    description: 'Get huge discounts on IoT Components, Microcontrollers & Robotics Kits!',
    startDate: '2026-07-06T00:00:00',
    endDate: '2026-12-31T23:59:59',
    ctaText: 'Shop Now — Save Big!',
    ctaLink: '/products'
  });
  const [brands, setBrands] = useState([]);

  useEffect(() => {
    const loadHomeData = async () => {
      setLoading(true);
      try {
        const [catRes, featRes, newRes, bestRes, contentRes] = await Promise.all([
          api.get('/categories'),
          api.get('/products?featured=true&limit=10'),
          api.get('/products?isNew=true&limit=10'),
          api.get('/products?isBestOffer=true&limit=10'),
          api.get('/admin/content/home')
        ]);

        setCategories(catRes.data.categories || []);
        setFeaturedProducts((featRes.data.products || []).filter(p => p.isFeatured === true));
        setNewArrivals((newRes.data.products || []).filter(p => p.isNew === true));
        setBestOffers((bestRes.data.products || []).filter(p => p.isBestOffer === true));

        // Load site configurations
        const dbHomeData = contentRes?.data?.data || {};
        if (dbHomeData.slides && dbHomeData.slides.length > 0) {
          setSlides(dbHomeData.slides);
        }
        if (dbHomeData.autoplaySpeed) {
          setAutoplaySpeed(dbHomeData.autoplaySpeed);
        }
        if (dbHomeData.promoCards && dbHomeData.promoCards.length > 0) {
          const mergedPromos = promoCards.map((staticPromo, index) => {
            const dbPromo = dbHomeData.promoCards[index];
            if (!dbPromo) return staticPromo;
            return {
              ...staticPromo,
              title: dbPromo.title || staticPromo.title,
              subtitle: dbPromo.subtitle || staticPromo.subtitle,
              discount: dbPromo.discount || staticPromo.discount,
              icon: dbPromo.icon || staticPromo.icon,
              link: dbPromo.link || staticPromo.link,
              bg: dbPromo.bg || staticPromo.bg
            };
          });
          setRightPromoCards(mergedPromos);
        }
        if (dbHomeData.megaSale) {
          setMegaSale({
            tag: dbHomeData.megaSale.tag || '',
            title: dbHomeData.megaSale.title || '',
            description: dbHomeData.megaSale.description || '',
            startDate: dbHomeData.megaSale.startDate || '2026-07-06T00:00:00',
            endDate: dbHomeData.megaSale.endDate || '2026-12-31T23:59:59',
            ctaText: dbHomeData.megaSale.ctaText || '',
            ctaLink: dbHomeData.megaSale.ctaLink || ''
          });
        }
        if (dbHomeData.brands && dbHomeData.brands.length > 0) {
          setBrands(dbHomeData.brands);
        } else {
          setBrands([
            { name: 'Arduino', icon: '♾️', color: 'from-teal-500 to-cyan-600', desc: 'Microcontrollers & Shields', items: 24 },
            { name: 'Espressif', icon: '🔲', color: 'from-blue-500 to-indigo-600', desc: 'ESP32 & ESP8266 Chips', items: 15 },
            { name: 'Adafruit', icon: '🌸', color: 'from-pink-500 to-rose-600', desc: 'Sensors & Breakouts', items: 18 },
            { name: 'SparkFun', icon: '🔥', color: 'from-red-500 to-orange-600', desc: 'Prototyping boards', items: 12 },
            { name: 'Generic', icon: '⚙️', color: 'from-gray-500 to-gray-700', desc: 'Essential IoT spares', items: 42 },
          ]);
        }
      } catch (err) {
        console.error('Failed to load home page data:', err);
      } finally {
        setLoading(false);
      }
    };
    loadHomeData();

    const socket = getSocket();
    const handleUpdate = () => loadHomeData();
    socket.on('products_update', handleUpdate);
    socket.on('categories_update', handleUpdate);
    socket.on('site_content_update', handleUpdate);
    return () => {
      socket.off('products_update', handleUpdate);
      socket.off('categories_update', handleUpdate);
      socket.off('site_content_update', handleUpdate);
    };
  }, []);

  if (loading) {
    return (
      <div className="bg-white min-h-screen animate-pulse">
        {/* Hero Section Skeleton */}
        <section className="pt-3 pb-6">
          <div className="w-full px-4 lg:px-6">
            <div className="flex flex-col lg:flex-row gap-4 items-stretch">
              <div className="flex-1 rounded-3xl bg-gray-200 h-[480px] md:h-[560px] lg:h-[520px]" />
              <div className="w-full lg:w-[380px] flex flex-col gap-4">
                <div className="bg-gray-200 rounded-3xl h-[252px] lg:h-[252px]" />
                <div className="bg-gray-200 rounded-3xl h-[252px] lg:h-[252px]" />
              </div>
            </div>
          </div>
        </section>

        {/* Feature Badges Skeleton */}
        <section className="py-8 bg-gray-50 border-y border-gray-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map(x => (
                <div key={x} className="flex items-center gap-3">
                  <div className="w-10.5 h-10.5 bg-gray-200 rounded-full shrink-0" />
                  <div className="space-y-1.5 flex-grow">
                    <div className="h-4 bg-gray-200 rounded w-2/3" />
                    <div className="h-3 bg-gray-200 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Categories Section Skeleton */}
        <section className="py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="h-6 bg-gray-200 rounded w-48 mb-8" />
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {[1, 2, 3, 4, 5, 6].map(x => (
                <div key={x} className="bg-gray-200 rounded-2xl h-24" />
              ))}
            </div>
          </div>
        </section>

        {/* Featured Products Section Skeleton */}
        <section className="py-12 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="h-6 bg-gray-200 rounded w-48 mb-8" />
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map(x => (
                <div key={x} className="bg-white border border-gray-100 rounded-2xl p-5 h-[320px] space-y-4">
                  <div className="bg-gray-200 rounded-xl h-44 w-full" />
                  <div className="space-y-2">
                    <div className="h-3 bg-gray-200 rounded w-1/3" />
                    <div className="h-4 bg-gray-200 rounded w-3/4" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen">
      {/* ── HERO & PROMO SECTION ── */}
      <section className=" pt-3 pb-6 relative overflow-hidden">
        <div className="w-full max-w-full px-4 lg:px-6">
          <div className="flex flex-col lg:flex-row gap-4 items-stretch">
            {/* Swiper Slider */}
            <div className="flex-1 min-w-0 rounded-3xl overflow-hidden relative shadow-2xl h-[480px] md:h-[560px] lg:h-[520px]">
              <Swiper
                key={`swiper-${autoplaySpeed}-${slides.length}`}
                modules={[Autoplay, Pagination, Navigation, EffectFade]}
                effect="fade"
                autoplay={{ delay: autoplaySpeed, disableOnInteraction: false }}
                pagination={{ clickable: true, el: '.swiper-custom-pagination' }}
                navigation
                loop
                className="h-full w-full"
              >
                {slides.map(slide => (
                  <SwiperSlide key={slide.id || slide._id}>
                    {/* Full background image + dark gradient overlay */}
                    <div
                      className="h-full w-full flex items-center relative overflow-hidden"
                      style={{
                        backgroundImage: `url(${getMediaUrl(slide.image)})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center right',
                      }}
                    >
                      {/* Dark gradient overlay so text stays readable */}
                      <div className={`absolute inset-0 bg-gradient-to-r ${slide.bg} opacity-90`} />

                      {/* Subtle glow orb */}
                      <div className="absolute top-0 right-0 w-96 h-96 bg-white/10 rounded-full blur-3xl pointer-events-none" />

                      {/* Content */}
                      <div className="relative z-10 flex flex-col md:flex-row items-center w-full px-8 md:px-12 gap-6">
                        <div className="flex-1 text-white">
                          <motion.div
                            initial={{ opacity: 0, x: -30 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.7 }}
                          >
                            <span
                              className="inline-block text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-3 border"
                              style={{ color: slide.accentColor, borderColor: slide.accentColor, background: `${slide.accentColor}20` }}
                            >
                              {slide.tag}
                            </span>
                            <h1 className="font-display font-black text-5xl md:text-6xl leading-tight mb-3">
                              {slide.title}
                              <br />
                              <span style={{ color: slide.accentColor }}>{slide.subtitle}</span>
                            </h1>
                            <p className="text-white/70 text-sm md:text-base mb-6 max-w-sm leading-relaxed">
                              {slide.description}
                            </p>
                            <div className="flex items-center gap-3">
                              <Link
                                to={slide.ctaLink}
                                className="inline-flex items-center gap-2 font-bold px-6 py-3 rounded-xl transition-all hover:-translate-y-0.5 hover:shadow-lg text-sm"
                                style={{ background: slide.accentColor, color: '#0F172A' }}
                              >
                                {slide.cta} <FiArrowRight />
                              </Link>
                              <span
                                className="font-display font-black text-2xl px-4 py-2 rounded-xl border-2"
                                style={{ color: slide.accentColor, borderColor: `${slide.accentColor}50` }}
                              >
                                {slide.badge}
                              </span>
                            </div>
                          </motion.div>
                        </div>

                        {/* Floating Product Image (foreground, right side) */}
                        <div className="hidden md:block flex-shrink-0">
                          <motion.div
                            animate={{ y: [0, -12, 0] }}
                            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                            className="relative"
                          >
                            <div
                              className="absolute inset-0 rounded-full blur-2xl opacity-50 scale-75"
                              style={{ background: slide.accentColor }}
                            />
                            <img
                              src={getMediaUrl(slide.image)}
                              alt={slide.title}
                              className="relative w-72 h-72 object-contain drop-shadow-2xl"
                            />
                          </motion.div>
                        </div>
                      </div>
                    </div>
                  </SwiperSlide>
                ))}
              </Swiper>
            </div>

            {/* Right Promo Cards */}
            <div className="hidden lg:flex lg:flex-col gap-3 lg:w-64 h-full">
              {rightPromoCards.map((card, i) => (
                <Link
                  key={i}
                  to={card.link}
                  className={`flex-1 bg-gradient-to-br ${card.bg} rounded-2xl p-4 text-white relative overflow-hidden group hover:scale-105 transition-all duration-300 shadow-md`}
                >
                  <div className="absolute -right-3 -bottom-3 text-5xl opacity-20 group-hover:opacity-30 transition-opacity">
                    {card.icon}
                  </div>
                  <span className="text-2xl mb-2 block">{card.icon}</span>
                  <div className="font-display font-bold text-base leading-tight">{card.title}</div>
                  <div className="text-white/70 text-xs mt-0.5">{card.subtitle}</div>
                  <div className="text-white font-bold text-sm mt-2 bg-white/20 rounded-lg px-2 py-0.5 inline-block">
                    {card.discount}
                  </div>
                  <div className="flex items-center gap-1 mt-2 text-xs text-white/80 font-medium">
                    Shop Now <FiArrowRight className="text-xs" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── FEATURE BADGES ── */}
      <section className="py-6 bg-white border-y border-gray-100">
        <div className="container-custom">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {features.map(({ icon: Icon, label, sub, link }, i) => {
              const CardContent = (
                <>
                  <div className="w-10 h-10 bg-primary-50 group-hover:bg-primary-100 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors">
                    <Icon className="text-primary-600 text-lg" />
                  </div>
                  <div>
                    <div className="font-semibold text-gray-800 text-sm">{label}</div>
                    <div className="text-gray-400 text-xs">{sub}</div>
                  </div>
                </>
              );

              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                >
                  {link ? (
                    <Link to={link} className="flex items-center gap-3 p-3 rounded-xl hover:bg-primary-50 transition-colors group cursor-pointer w-full text-left">
                      {CardContent}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 p-3 rounded-xl hover:bg-primary-50 transition-colors group w-full text-left">
                      {CardContent}
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── POPULAR CATEGORIES ── */}
      <section id="categories" className="py-6 bg-gray-50">
        <div className="container-custom">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="flex items-end justify-between mb-4"
          >
            <div>
              <h2 className="section-title">Popular Categories</h2>
              <p className="text-gray-500 text-sm mt-2">Browse by product category</p>
            </div>
            <Link to="/products" className="text-primary-600 font-semibold text-sm flex items-center gap-1 hover:gap-2 transition-all">
              View All <FiArrowRight />
            </Link>
          </motion.div>

          {loading ? (
            <div className="flex items-center justify-center py-10">
              <div className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
            </div>
          ) : categories.length === 0 ? (
            <p className="text-center text-xs text-gray-400 italic py-6">No categories added yet.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 sm:gap-3">
              {categories.map((cat, i) => {
                const color = defaultColors[i % defaultColors.length];
                const icon = defaultIcons[i % defaultIcons.length];
                return (
                  <motion.div
                    key={cat._id}
                    initial={{ opacity: 0, scale: 0.9 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.05 }}
                  >
                    <Link
                      to={`/products?category=${cat.name}`}
                      className="group flex flex-col items-center bg-white rounded-2xl p-4 shadow-card hover:shadow-card-hover hover:-translate-y-1.5 transition-all duration-300 text-center"
                    >
                      <div className={`w-14 h-14 bg-gradient-to-br ${color} rounded-2xl flex items-center justify-center mb-3 text-2xl shadow-md group-hover:scale-110 transition-transform duration-300`}>
                        {icon}
                      </div>
                      <span className="font-semibold text-gray-800 text-xs group-hover:text-primary-600 transition-colors truncate w-full">
                        {cat.name}
                      </span>
                      <span className="text-gray-400 text-[10px] mt-0.5">{cat.subcategories?.length || 0} subcats</span>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ── BEST OFFERS ── */}
      <section className="py-6 bg-white">
        <div className="container-custom">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="flex items-end justify-between mb-4"
          >
            <div>
              <h2 className="section-title">The Best Offers</h2>
              <p className="text-gray-500 text-sm mt-2">Grab the best deals before they're gone</p>
            </div>
            <Link to="/products" className="text-primary-600 font-semibold text-sm flex items-center gap-1 hover:gap-2 transition-all">
              View All <FiArrowRight />
            </Link>
          </motion.div>

          {loading ? (
            <div className="flex items-center justify-center py-10">
              <div className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
            </div>
          ) : bestOffers.length === 0 ? (
            <p className="text-center text-xs text-gray-400 italic py-6">No offers available.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-4">
              {bestOffers.slice(0, 10).map((product, i) => (
                <motion.div
                  key={product._id || product.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.07 }}
                >
                  <ProductCard product={product} />
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── NEW ARRIVALS ── */}
      <section className="py-6 bg-gray-50">
        <div className="container-custom">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="flex items-end justify-between mb-4"
          >
            <div>
              <h2 className="section-title">New Arrivals</h2>
              <p className="text-gray-500 text-sm mt-2">Just landed — fresh stock for makers</p>
            </div>
            <Link to="/products" className="text-primary-600 font-semibold text-sm flex items-center gap-1 hover:gap-2 transition-all">
              View All <FiArrowRight />
            </Link>
          </motion.div>

          <div className="flex flex-col lg:flex-row gap-4">
            {/* Left Promo Banner */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="lg:w-64 flex-shrink-0 bg-gradient-to-br from-secondary via-blue-900 to-primary-700 rounded-2xl p-8 flex flex-col justify-between min-h-64 relative overflow-hidden shadow-xl"
            >
              <div className="absolute inset-0 opacity-10">
                <img src="/images/prod-esp32.png" alt="" className="w-full h-full object-cover" />
              </div>
              <div className="relative z-10">
                <span className="text-xs text-accent font-bold uppercase tracking-widest bg-accent/20 px-3 py-1 rounded-full">
                  Just Arrived
                </span>
                <h3 className="font-display font-black text-white text-2xl mt-4 leading-tight">
                  ESP32
                  <br />
                  Development
                  <br />
                  Boards
                </h3>
                <p className="text-white/60 text-sm mt-2">
                  Latest IoT hardware for your next big project
                </p>
              </div>
              <Link
                to="/products?category=ESP32"
                className="relative z-10 inline-flex items-center gap-2 bg-accent hover:bg-cyan-500 text-secondary font-bold px-5 py-2.5 rounded-xl transition-all text-sm w-fit mt-4"
              >
                Shop Now <FiArrowRight />
              </Link>
            </motion.div>

            {/* Products Grid */}
            {loading ? (
              <div className="flex-1 flex items-center justify-center py-10">
                <div className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
              </div>
            ) : newArrivals.length === 0 ? (
              <p className="flex-1 text-center text-xs text-gray-400 italic py-6">No new arrivals available.</p>
            ) : (
              <div className="flex-1 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
                {newArrivals.slice(0, 4).map((product, i) => (
                  <motion.div
                    key={product._id || product.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.1 }}
                  >
                    <ProductCard product={product} />
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── MID PROMO BANNER ── */}
      <section className="py-7 bg-gradient-to-r from-secondary via-blue-900 to-primary-600 relative overflow-hidden">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute top-0 left-0 w-72 h-72 bg-accent rounded-full -translate-x-1/2 -translate-y-1/2 blur-3xl" />
          <div className="absolute bottom-0 right-0 w-72 h-72 bg-primary-300 rounded-full translate-x-1/2 translate-y-1/2 blur-3xl" />
        </div>

        <div className="container-custom relative z-10 text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <span className="inline-flex items-center gap-2 text-accent text-xs font-bold uppercase tracking-widest bg-accent/20 border border-accent/30 px-3.5 py-1 rounded-full mb-3">
              <MdElectricBolt /> {megaSale.tag}
            </span>
            <h2 className="font-display font-black text-white text-4xl sm:text-3.5xl md:text-4.5xl mb-2.5">
              {megaSale.title}
            </h2>
            <p className="text-white/70 text-xs sm:text-sm md:text-base mb-5 max-w-lg mx-auto">
              {megaSale.description}
            </p>

            <div className="flex justify-center mb-5">
              <CountdownTimer startDate={megaSale.startDate} endDate={megaSale.endDate} />
            </div>

          </motion.div>
        </div>

        <div className="container-custom mt-6 relative z-10">
          <div className="flex justify-end mb-4 ">
            
            <Link 
              to={megaSale.ctaLink} 
              className="text-accent border border-accent/20 hover:border-white px-3 py-1.5 rounded-xl font-bold text-[10px] sm:text-xs flex items-center gap-1 transition-all duration-300 group bg-white backdrop-blur-xs"
            >
              <span>{megaSale.ctaText || 'View All'}</span>
              <FiArrowRight className="group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-6">
              <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
            </div>
          ) : bestOffers.length === 0 ? (
            <p className="text-center text-xs text-white/50 italic">No offers loaded.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 sm:gap-3.5">
              {bestOffers.slice(4, 9).map((product, i) => {
                const discountPercent = product.oldPrice
                  ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
                  : product.discount || null;

                return (
                  <motion.div
                    key={product._id || product.id}
                    initial={{ opacity: 0, y: 15 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.05 }}
                  >
                    <Link
                      to={`/products/${product._id || product.id}`}
                      className="bg-white rounded-2xl p-2 sm:p-3 flex flex-col hover:shadow-lg transition-all duration-300 group relative border border-white"
                    >
                      {/* Discount Badge */}
                      {discountPercent > 0 && (
                        <span className="absolute top-2 left-2 z-10 bg-red-500 text-white text-[8px] sm:text-[9px] font-extrabold px-1.5 py-0.5 rounded-full shadow-sm">
                          -{discountPercent}% OFF
                        </span>
                      )}

                      {/* Image Frame */}
                      <div className="w-full h-20 sm:h-24 bg-gray-50 rounded-xl flex items-center justify-center p-1.5 sm:p-2 mb-2 overflow-hidden">
                        <img
                          src={getMediaUrl(product.image)}
                          alt={product.name}
                          className="h-full w-auto object-contain drop-shadow-sm group-hover:scale-108 transition-transform duration-300"
                          onError={e => { e.target.src = '/favicon.svg'; }}
                        />
                      </div>

                      {/* Info */}
                      <div className="flex-1 flex flex-col text-left">
                        <span className="text-[8px] sm:text-[9px] font-bold text-primary-500 uppercase tracking-wide mb-0.5 block truncate">
                          {product.category}
                        </span>
                        <h4 className="text-gray-800 text-[10px] sm:text-[11px] font-bold line-clamp-2 leading-snug group-hover:text-primary-600 transition-colors mb-2 min-h-[2rem]">
                          {product.name}
                        </h4>

                        <div className="flex items-center gap-1.5 mt-auto">
                          <span className="text-xs sm:text-sm font-black text-gray-900">
                            ₹{product.price.toLocaleString('en-IN')}
                          </span>
                          {product.oldPrice && (
                            <span className="text-[9px] sm:text-[10px] text-gray-400 line-through">
                              ₹{product.oldPrice.toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ── FEATURED PRODUCTS ── */}
      <section className="py-6 bg-white">
        <div className="container-custom">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="flex items-end justify-between mb-4"
          >
            <div>
              <h2 className="section-title">Featured Products</h2>
              <p className="text-gray-500 text-sm mt-2">Handpicked best-sellers from our catalog</p>
            </div>
            <Link to="/products" className="text-primary-600 font-semibold text-sm flex items-center gap-1 hover:gap-2 transition-all">
              View All <FiArrowRight />
            </Link>
          </motion.div>

          {loading ? (
            <div className="flex items-center justify-center py-10">
              <div className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
            </div>
          ) : featuredProducts.length === 0 ? (
            <p className="text-center text-xs text-gray-400 italic py-6">No featured products available.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-4">
              {featuredProducts.slice(0, 10).map((product, i) => (
                <motion.div
                  key={product._id || product.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08 }}
                >
                  <ProductCard product={product} />
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── BRAND PROMOTION ── */}
      <section className="py-6 bg-gray-50">
        <div className="container-custom">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-4"
          >
            <h2 className="section-title inline-block mx-auto after:mx-auto">Top Brands</h2>
            <p className="text-gray-500 text-sm mt-3">
              Authorized dealers of world-class IoT brands
            </p>
          </motion.div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4">
            {brands.map((brand, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                whileHover={{ y: -4 }}
              >
                <Link
                  to={`/products?brand=${brand.name}`}
                  className="bg-white rounded-2xl p-6 shadow-card hover:shadow-card-hover transition-all group text-center block"
                >
                  <div className={`w-14 h-14 ${brand.color} rounded-2xl flex items-center justify-center text-2xl mx-auto mb-3 group-hover:scale-110 transition-transform shadow-md`}>
                    {brand.icon}
                  </div>
                  <h3 className="font-display font-bold text-gray-800 text-sm group-hover:text-primary-600 transition-colors">
                    {brand.name}
                  </h3>
                  <p className="text-gray-400 text-xs mt-1">{brand.desc}</p>
                  <span className="inline-block mt-2 text-xs font-semibold text-primary-600 bg-primary-50 px-3 py-1 rounded-full">
                    {brand.items} Products
                  </span>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
