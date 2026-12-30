import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSearch, FiSliders, FiX, FiCheck, FiFilter } from 'react-icons/fi';
import ProductCard from '../components/ui/ProductCard';
import ProductSlider from '../components/ui/ProductSlider';
import RoboLoader from '../components/ui/RoboLoader';
import api from '../lib/api';
import { getSocket } from '../lib/socket';
import { getRecentlyViewed, syncRecentlyViewed, removeRecentlyViewed } from '../lib/recentlyViewed';
import { getEffectiveProductDisplay } from '../utils/searchMatch';

const sortOptions = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'newest', label: 'Newest First' },
  { value: 'discount', label: 'Best Discount' },
];

const BRANDS_LIST = ['All Brands', 'Arduino', 'Espressif', 'Adafruit', 'SparkFun', 'Generic'];

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'All');
  const [selectedBrand, setSelectedBrand] = useState('All Brands');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState('featured');
  const [priceRange, setPriceRange] = useState([0, 10000]);
  const [showFilters, setShowFilters] = useState(false);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [loading, setLoading] = useState(true);

  // Sync state when URL params change
  useEffect(() => {
    const q = searchParams.get('q') || '';
    const cat = searchParams.get('category') || 'All';
    setSearchQuery(q);
    setSelectedCategory(cat);
  }, [searchParams]);

  useEffect(() => {
    setRecentlyViewed(getRecentlyViewed());
    syncRecentlyViewed().then((fresh) => {
      if (Array.isArray(fresh)) setRecentlyViewed(fresh);
    });
    const handleRecentlyViewed = () => setRecentlyViewed(getRecentlyViewed());
    window.addEventListener('recentlyViewedUpdated', handleRecentlyViewed);
    const fetchCategories = async () => {
      try {
        const { data } = await api.get('/categories');
        setCategories(data.categories || []);
      } catch (err) {
        console.error('Failed to fetch categories:', err);
      }
    };
    fetchCategories();
    return () => {
      window.removeEventListener('recentlyViewedUpdated', handleRecentlyViewed);
    };
  }, []);

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedCategory !== 'All') {
          params.append('category', selectedCategory);
        }
        if (searchQuery.trim()) {
          params.append('search', searchQuery.trim());
        }
        params.append('limit', 100);

        const { data } = await api.get(`/products?${params.toString()}`);
        let result = data.products || [];

        // Brand filter
        if (selectedBrand !== 'All Brands') {
          result = result.filter(p => (p.brand || '').toLowerCase() === selectedBrand.toLowerCase() || (p.name || '').toLowerCase().includes(selectedBrand.toLowerCase()));
        }

        // Availability filter
        if (inStockOnly) {
          result = result.filter(p => p.stock !== 'Out of Stock' && (p.stockQty === undefined || p.stockQty > 0));
        }

        // Price range filter
        result = result.filter(p => {
          const effPrice = getEffectiveProductDisplay(p, searchQuery).price;
          return effPrice >= priceRange[0] && effPrice <= priceRange[1];
        });

        // Sorting logic
        switch (sortBy) {
          case 'price-asc':
            result.sort((a, b) => getEffectiveProductDisplay(a, searchQuery).price - getEffectiveProductDisplay(b, searchQuery).price);
            break;
          case 'price-desc':
            result.sort((a, b) => getEffectiveProductDisplay(b, searchQuery).price - getEffectiveProductDisplay(a, searchQuery).price);
            break;
          case 'discount':
            result.sort((a, b) => (b.discount || 0) - (a.discount || 0));
            break;
          case 'newest':
            result.sort((a, b) => (b.isNew ? -1 : 1));
            break;
          default:
            result.sort((a, b) => (b.isFeatured ? 1 : -1));
        }

        setProducts(result);
      } catch (err) {
        console.error('Failed to load catalog products:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();

    const socket = getSocket();
    const handleUpdate = (payload) => {
      fetchProducts();
      if (payload?.action === 'delete' && payload?.productId) {
        setRecentlyViewed(removeRecentlyViewed(payload.productId));
      } else {
        syncRecentlyViewed(true).then((fresh) => {
          if (Array.isArray(fresh)) setRecentlyViewed(fresh);
        });
      }
    };
    socket.on('products_update', handleUpdate);
    return () => {
      socket.off('products_update', handleUpdate);
    };
  }, [selectedCategory, selectedBrand, inStockOnly, searchQuery, sortBy, priceRange]);

  const allCategories = ['All', ...categories.map(c => c.name)];

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedBrand('All Brands');
    setInStockOnly(false);
    setSortBy('featured');
    setPriceRange([0, 10000]);
  };

  const hasActiveFilters = selectedCategory !== 'All' || selectedBrand !== 'All Brands' || inStockOnly || searchQuery || priceRange[1] < 10000;

  return (
    <div className="min-h-screen bg-gray-50/60 pb-12">
      {/* ── HERO BANNER ── */}
      <div className="relative bg-gradient-to-r from-secondary via-blue-900 to-primary-700 text-white py-8 px-4 overflow-hidden">
        <div className="container-fluid relative z-10">
          <span className="inline-block text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs mb-2">
            🛠️ Hardware Catalog
          </span>
          <h1 className="font-display font-black text-3xl sm:text-4xl leading-tight">
            {selectedCategory === 'All' ? 'All Electronics Components' : selectedCategory}
          </h1>
          <p className="text-white/80 text-xs sm:text-sm mt-1 max-w-xl">
            Authentic microcontrollers, sensors, display shields, robotics modules, and power adapters shipped directly across India.
          </p>
        </div>
      </div>

      <div className="container-fluid py-6">
        <div className="flex gap-6">
          {/* ── DESKTOP SIDEBAR FILTERS ── */}
          <aside className="w-64 shrink-0 hidden lg:block">
            <div className="bg-white rounded-3xl p-5 shadow-xs border border-gray-100 sticky top-24 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-gray-900 text-base flex items-center gap-1.5">
                  <FiFilter className="text-primary-600" /> Filters
                </h3>
                {hasActiveFilters && (
                  <button onClick={clearFilters} className="text-xs font-bold text-red-500 hover:underline">
                    Clear All
                  </button>
                )}
              </div>

              {/* Categories */}
              <div>
                <label className="text-[11px] font-extrabold text-gray-400 uppercase tracking-wider mb-2 block">
                  Category
                </label>
                <div className="space-y-1">
                  {allCategories.map(cat => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                        selectedCategory === cat
                          ? 'bg-primary-600 text-white shadow-xs'
                          : 'text-gray-600 hover:bg-gray-50 hover:text-primary-600'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Brands */}
              <div>
                <label className="text-[11px] font-extrabold text-gray-400 uppercase tracking-wider mb-2 block">
                  Brand
                </label>
                <div className="space-y-1">
                  {BRANDS_LIST.map(b => (
                    <button
                      key={b}
                      onClick={() => setSelectedBrand(b)}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        selectedBrand === b ? 'bg-primary-50 text-primary-600 font-bold' : 'text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price Range Slider */}
              <div>
                <label className="text-[11px] font-extrabold text-gray-400 uppercase tracking-wider mb-2 block">
                  Price: ₹{priceRange[0]} – ₹{priceRange[1]}
                </label>
                <input
                  type="range"
                  min={0}
                  max={10000}
                  step={100}
                  value={priceRange[1]}
                  onChange={e => setPriceRange([priceRange[0], Number(e.target.value)])}
                  className="w-full accent-primary-600 cursor-pointer"
                />
              </div>

              {/* Availability */}
              <div className="pt-2 border-t border-gray-100">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={e => setInStockOnly(e.target.checked)}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500/20"
                  />
                  <span className="text-xs font-bold text-gray-700">In Stock Only</span>
                </label>
              </div>
            </div>
          </aside>

          {/* ── PRODUCTS CATALOG GRID & TOOLBAR ── */}
          <div className="flex-1 min-w-0">
            {/* Toolbar */}
            <div className="bg-white rounded-2xl p-4 shadow-xs border border-gray-100 mb-6 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className="lg:hidden flex items-center gap-1.5 text-xs font-bold text-gray-700 border border-gray-200 rounded-xl px-3 py-2 hover:bg-gray-50"
                >
                  <FiSliders /> Filters
                </button>
                <span className="text-xs text-gray-500 font-medium">
                  Showing <strong>{products.length}</strong> items
                </span>
              </div>

              {/* Sorting Dropdown */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-gray-400 hidden sm:inline">Sort By:</span>
                <select
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value)}
                  className="text-xs font-bold border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:border-primary-500"
                >
                  {sortOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Mobile Filters Dropdown */}
            {showFilters && (
              <div className="bg-white rounded-2xl p-4 border border-gray-200 mb-6 lg:hidden space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs uppercase tracking-wider text-gray-700">Mobile Filters</h4>
                  <button onClick={() => setShowFilters(false)} className="text-xs text-gray-400"><FiX /></button>
                </div>
                <div className="flex gap-2 flex-wrap">
                  {allCategories.map(cat => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                        selectedCategory === cat ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Catalog Grid */}
            {loading ? (
              <div className="bg-white rounded-2xl border border-gray-100 py-16 flex items-center justify-center">
                <RoboLoader size="xl" label="Loading products..." />
              </div>
            ) : products.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-gray-100">
                <div className="text-5xl mb-4">🔍</div>
                <h3 className="font-display font-bold text-xl text-gray-800 mb-1">No products found</h3>
                <p className="text-xs text-gray-400 mb-6 max-w-sm mx-auto">
                  No items match your active filter criteria. Try resetting filters to explore all items.
                </p>
                <button onClick={clearFilters} className="btn-primary text-xs font-bold px-6 py-2.5 rounded-xl">
                  Clear All Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-0 border-t border-l border-gray-200 rounded-2xl overflow-hidden bg-white items-stretch">
                {products.map(product => (
                  <ProductCard key={product._id || product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recently Viewed Row */}
        {recentlyViewed.length > 0 && (
          <div className="mt-8">
            <ProductSlider
              title="Recently Viewed"
              subtitle="Products you inspected recently"
              products={recentlyViewed}
              viewAllLink="/products"
            />
          </div>
        )}
      </div>
    </div>
  );
}
