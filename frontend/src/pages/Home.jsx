import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination, Navigation, EffectFade } from 'swiper/modules';
import { motion } from 'framer-motion';
import {
  FiArrowRight, FiZap, FiTrendingUp,
  FiShield, FiTruck, FiHeadphones, FiRefreshCw, FiStar, FiMail, FiCheck
} from 'react-icons/fi';
import { MdElectricBolt } from 'react-icons/md';
import 'swiper/css';
import 'swiper/css/pagination';
import 'swiper/css/navigation';
import 'swiper/css/effect-fade';

import ProductCard from '../components/ui/ProductCard';
import ProductSlider from '../components/ui/ProductSlider';
import CountdownTimer from '../components/ui/CountdownTimer';
import api, { getMediaUrl } from '../lib/api';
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
  const [categories, setCategories] = useState([]);
  const [bestOffers, setBestOffers] = useState([]);
  const [newArrivals, setNewArrivals] = useState([]);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [trendingProducts, setTrendingProducts] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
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

  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSubbed, setNewsletterSubbed] = useState(false);

  const loadHomeData = async () => {
    setLoading(true);
    try {
      const [catRes, featRes, newRes, bestRes, allProdRes, contentRes] = await Promise.all([
        api.get('/categories'),
        api.get('/products?featured=true&limit=30'),
        api.get('/products?isNew=true&limit=30'),
        api.get('/products?isBestOffer=true&limit=30'),
        api.get('/products?limit=30'),
        api.get('/admin/content/home')
      ]);

      setCategories(catRes.data.categories || []);
      setFeaturedProducts((featRes.data.products || []).filter(p => p.isFeatured === true));
      setNewArrivals((newRes.data.products || []).filter(p => p.isNew === true));
      setBestOffers((bestRes.data.products || []).filter(p => p.isBestOffer === true));

      const allProds = allProdRes.data.products || [];
      setTrendingProducts(allProds.slice(0, 30));

      setRecentlyViewed(getRecentlyViewed());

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
        detail: { type: 'success', message: 'Thank you for subscribing to Robo-Shop updates!' }
      }));
      setNewsletterEmail('');
    }
  };

  return (
    <div className="bg-white min-h-screen w-full">
      {/* ════ 1. HERO BANNER & PROMO CARDS ════ */}
      <section className="pt-2 pb-2 relative overflow-hidden w-full">
        <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10">
          <div className="flex flex-col lg:flex-row gap-4 items-stretch">
            {/* Swiper Hero Slider */}
            <div className="flex-1 min-w-0 rounded-3xl overflow-hidden relative shadow-2xl h-[440px] md:h-[520px] lg:h-[500px]">
              <Swiper
                key={`swiper-${autoplaySpeed}-${slides.length}`}
                modules={[Autoplay, Pagination, Navigation, EffectFade]}
                effect="fade"
                autoplay={{ delay: autoplaySpeed, disableOnInteraction: false }}
                pagination={{ clickable: true }}
                navigation
                loop
                className="h-full w-full"
              >
                {slides.map(slide => (
                  <SwiperSlide key={slide.id || slide._id}>
                    <div
                      className="h-full w-full flex items-center relative overflow-hidden"
                      style={{
                        backgroundImage: `url(${getMediaUrl(slide.image)})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center right',
                      }}
                    >
                      <div className={`absolute inset-0 bg-gradient-to-r ${slide.bg} opacity-90`} />
                      <div className="relative z-10 flex flex-col md:flex-row items-center w-full px-8 md:px-12 gap-6">
                        <div className="flex-1 text-white">
                          <span
                            className="inline-block text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-3 border"
                            style={{ color: slide.accentColor, borderColor: slide.accentColor, background: `${slide.accentColor}20` }}
                          >
                            {slide.tag}
                          </span>
                          <h1 className="font-display font-black text-4xl md:text-5xl leading-tight mb-3">
                            {slide.title}
                            <br />
                            <span style={{ color: slide.accentColor }}>{slide.subtitle}</span>
                          </h1>
                          <p className="text-white/70 text-xs md:text-sm mb-6 max-w-sm leading-relaxed">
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
                              className="font-display font-black text-xl px-4 py-2 rounded-xl border-2"
                              style={{ color: slide.accentColor, borderColor: `${slide.accentColor}50` }}
                            >
                              {slide.badge}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </SwiperSlide>
                ))}
              </Swiper>
            </div>

            {/* Right Side Promo Cards */}
            <div className="hidden lg:flex lg:flex-col gap-3 lg:w-72 shrink-0">
              {rightPromoCards.map((card, i) => (
                <Link
                  key={i}
                  to={card.link}
                  className={`flex-1 bg-gradient-to-br ${card.bg} rounded-2xl p-4 text-white relative overflow-hidden group hover:scale-[1.02] transition-all duration-200 shadow-sm flex flex-col justify-between`}
                >
                  <div className="absolute -right-3 -bottom-3 text-5xl opacity-20 group-hover:opacity-30 transition-opacity">
                    {card.icon}
                  </div>
                  <div>
                    <span className="text-xl mb-1 block">{card.icon}</span>
                    <div className="font-display font-bold text-sm leading-tight">{card.title}</div>
                    <div className="text-white/70 text-[11px] mt-0.5">{card.subtitle}</div>
                  </div>
                  <div className="mt-2">
                    <span className="text-white font-bold text-xs bg-white/20 rounded-lg px-2.5 py-0.5 inline-block">
                      {card.discount}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Trust Features Bar ── */}
      <section className="py-2 bg-white border-y border-gray-100 w-full">
        <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {features.map(({ icon: Icon, label, sub, link }, i) => (
              <div key={i} className="flex items-center gap-3 p-2 rounded-xl">
                <div className="w-10 h-10 bg-primary-50 text-primary-600 rounded-xl flex items-center justify-center shrink-0">
                  <Icon className="text-lg" />
                </div>
                <div>
                  <h4 className="font-bold text-gray-800 text-xs">{label}</h4>
                  <p className="text-gray-400 text-[11px]">{sub}</p>
                </div>
              </div>
            ))}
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
            <Link to="/products" className="text-primary-600 font-bold text-xs flex items-center gap-1 hover:gap-2 transition-all">
              View All Categories <FiArrowRight />
            </Link>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-6">
              <div className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {categories.map((cat, i) => {
                const color = defaultColors[i % defaultColors.length];
                const icon = defaultIcons[i % defaultIcons.length];
                return (
                  <Link
                    key={cat._id}
                    to={`/products?category=${encodeURIComponent(cat.name)}`}
                    className="group flex flex-col items-center bg-white rounded-2xl p-3 shadow-xs hover:shadow-md hover:-translate-y-1 transition-all duration-200 text-center border border-gray-100"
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
