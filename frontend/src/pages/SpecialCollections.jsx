import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiGift, FiZap, FiStar } from 'react-icons/fi';
import ProductCard from '../components/ui/ProductCard';
import api from '../lib/api';

const COLLECTION_CONFIGS = {
  offers: {
    title: 'The Best Offers',
    subtitle: 'Big Savings on Maker Gear',
    desc: 'Unbeatable deals and massive discounts on microcontrollers, sensors, development boards, and electronics kits.',
    gradient: 'from-rose-600 via-red-500 to-orange-600',
    icon: FiGift,
    tagline: '🔥 HOTTEST DEALS & BARGAINS',
  },
  'new-arrivals': {
    title: 'New Arrivals',
    subtitle: 'Fresh Electronics for Makers',
    desc: 'Be the first to build with our newest IoT modules, robotics chassis, diagnostic tools, and cutting-edge sensors.',
    gradient: 'from-teal-600 via-emerald-500 to-cyan-600',
    icon: FiZap,
    tagline: '⚡ JUST LANDED IN STORE',
  },
  featured: {
    title: 'Featured Products',
    subtitle: 'Top Picked Maker Tools',
    desc: 'Premium electronic components, high-reliability boards, and advanced robotics toolkits curated by engineering experts.',
    gradient: 'from-indigo-600 via-purple-600 to-pink-600',
    icon: FiStar,
    tagline: '⭐ EXPERT CURATED SELECTION',
  },
};

export default function SpecialCollections({ collectionType }) {
  const config = COLLECTION_CONFIGS[collectionType] || COLLECTION_CONFIGS.featured;
  const CollectionIcon = config.icon;

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch and Filter Products
  useEffect(() => {
    const loadProducts = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (collectionType === 'offers') {
          params.append('isBestOffer', 'true');
        } else if (collectionType === 'new-arrivals') {
          params.append('isNew', 'true');
        } else {
          params.append('featured', 'true');
        }
        params.append('limit', 100);

        const { data } = await api.get(`/products?${params.toString()}`);
        let result = data.products || [];

        // Client-side collection filter safeguard
        if (collectionType === 'offers') {
          result = result.filter(p => p.isBestOffer === true);
        } else if (collectionType === 'new-arrivals') {
          result = result.filter(p => p.isNew === true);
        } else {
          result = result.filter(p => p.isFeatured === true);
        }

        setProducts(result);
      } catch (err) {
        console.error('Failed to fetch products:', err);
      } finally {
        setLoading(false);
      }
    };
    loadProducts();
  }, [collectionType]);

  return (
    <div className="bg-gray-50 min-h-screen">
      
      {/* ── HERO BANNER ── */}
      <div className={`relative overflow-hidden bg-gradient-to-r ${config.gradient} text-white py-4 sm:py-5 px-4`}>
        {/* Decorative elements */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-white/10 rounded-full translate-x-1/3 -translate-y-1/3 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-60 h-60 bg-black/10 rounded-full -translate-x-1/3 translate-y-1/3 blur-2xl pointer-events-none" />
        
        <div className="container-fluid relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="space-y-3.5 max-w-2xl"
          >
            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm border border-white/10">
              <CollectionIcon className="text-sm" /> {config.tagline}
            </span>
            <h1 className="font-display font-black text-3xl sm:text-4xl leading-tight">
              {config.title} <span className="text-white/80 font-normal">| {config.subtitle}</span>
            </h1>
            <p className="text-white/85 text-sm leading-relaxed font-medium">
              {config.desc}
            </p>
          </motion.div>
        </div>
      </div>

      {/* ── MAIN CONTENT AREA ── */}
      <div className="container-fluid py-4 sm:py-6">
        
        {/* Grid Container */}
        {loading ? (
          <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 gap-6">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map(i => (
              <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm animate-pulse space-y-4">
                <div className="bg-gray-100 rounded-xl h-44 w-full" />
                <div className="space-y-2">
                  <div className="h-3 bg-gray-100 rounded w-1/3" />
                  <div className="h-4 bg-gray-100 rounded w-5/6" />
                  <div className="h-4 bg-gray-100 rounded w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-20 bg-white border border-gray-100 rounded-2xl shadow-sm">
            <p className="text-gray-400 font-semibold mb-2">No products found</p>
            <p className="text-xs text-gray-400">Please check back later for newly added items.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7 gap-0 border-t border-l border-gray-200 rounded-2xl overflow-hidden bg-white">
            {products.map(product => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}

      </div>
      
    </div>
  );
}
