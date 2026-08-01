import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiSearch, FiSliders, FiX } from 'react-icons/fi';
import ProductCard from '../components/ui/ProductCard';
import api from '../lib/api';
import { getSocket } from '../lib/socket';

const sortOptions = [
  { value: 'featured', label: 'Featured' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Best Rating' },
  { value: 'newest', label: 'Newest First' },
  { value: 'discount', label: 'Best Discount' },
];

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'All');
  const [sortBy, setSortBy] = useState('featured');
  const [priceRange, setPriceRange] = useState([0, 10000]);
  const [showFilters, setShowFilters] = useState(false);

  // Sync state when URL search params change (e.g. from navbar search)
  useEffect(() => {
    const q = searchParams.get('q') || '';
    const cat = searchParams.get('category') || 'All';
    setSearchQuery(q);
    setSelectedCategory(cat);
  }, [searchParams]);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Fetch Categories from Database
  useEffect(() => {
    const loadCategories = async () => {
      try {
        const { data } = await api.get('/categories');
        setCategories(data.categories || []);
      } catch (err) {
        console.error('Failed to fetch categories:', err);
      }
    };
    loadCategories();
  }, []);

  // Fetch Products from Database
  useEffect(() => {
    const loadProducts = async () => {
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

        // Apply Price Filter on Client-Side
        result = result.filter(p => p.price >= priceRange[0] && p.price <= priceRange[1]);

        // Sorting
        switch (sortBy) {
          case 'price-asc':
            result.sort((a, b) => a.price - b.price);
            break;
          case 'price-desc':
            result.sort((a, b) => b.price - a.price);
            break;
          case 'rating':
            result.sort((a, b) => b.rating - a.rating);
            break;
          case 'discount':
            result.sort((a, b) => b.discount - a.discount);
            break;
          case 'newest':
            result.sort((a, b) => (b.isNew ? -1 : 1));
            break;
          default:
            result.sort((a, b) => (b.isFeatured ? 1 : -1));
        }

        setProducts(result);
      } catch (err) {
        console.error('Failed to fetch products:', err);
      } finally {
        setLoading(false);
      }
    };
    loadProducts();

    const socket = getSocket();
    const handleUpdate = () => loadProducts();
    socket.on('products_update', handleUpdate);
    return () => {
      socket.off('products_update', handleUpdate);
    };
  }, [selectedCategory, searchQuery, sortBy, priceRange]);

  const allCategories = ['All', ...categories.map(c => c.name)];

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSortBy('featured');
    setPriceRange([0, 10000]);
  };

  const hasFilters = selectedCategory !== 'All' || searchQuery || sortBy !== 'featured' || priceRange[1] < 10000;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* ── HERO BANNER ── */}
      <div className="relative overflow-hidden bg-gradient-to-r from-primary-700 via-primary-600 to-cyan-600 text-white py-4 sm:py-5 px-4">
        {/* Decorative elements */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-white/10 rounded-full translate-x-1/3 -translate-y-1/3 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-60 h-60 bg-black/10 rounded-full -translate-x-1/3 translate-y-1/3 blur-2xl pointer-events-none" />
        
        <div className="container-custom relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="space-y-3.5 max-w-2xl"
          >
            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm border border-white/10">
              🛠️ ROBOTICS & IoT CATALOG
            </span>
            <h1 className="font-display font-black text-3xl sm:text-4xl leading-tight">
              All Products <span className="text-white/80 font-normal">| Maker Store</span>
            </h1>
            <p className="text-white/85 text-sm leading-relaxed font-medium font-sans">
              Browse our complete range of high-performance microcontrollers, diagnostic modules, IoT adapters, robotics gears, and sensors.
            </p>
          </motion.div>
        </div>
      </div>

      <div className="container-custom py-3 sm:py-4">
        <div className="flex gap-6">
          {/* Sidebar Filters */}
          <aside className={`w-64 flex-shrink-0 hidden lg:block`}>
            <div className="bg-white rounded-2xl shadow-card p-5 sticky top-28">
              <div className="flex items-center justify-between mb-5">
                <h3 className="font-display font-bold text-gray-800">Filters</h3>
                {hasFilters && (
                  <button
                    onClick={clearFilters}
                    className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1"
                  >
                    <FiX /> Clear All
                  </button>
                )}
              </div>

              {/* Search */}
              <div className="mb-5">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2 block">
                  Search
                </label>
                <div className="relative">
                  <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search products..."
                    className="input-field pl-9 text-sm py-2"
                  />
                </div>
              </div>

              {/* Categories */}
              <div className="mb-5">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 block">
                  Category
                </label>
                <div className="space-y-1">
                  {allCategories.map(cat => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`w-full text-left px-3 py-2 rounded-xl text-sm transition-all ${
                        selectedCategory === cat
                          ? 'bg-primary-600 text-white font-semibold'
                          : 'text-gray-600 hover:bg-gray-50 hover:text-primary-600'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price Range */}
              <div className="mb-5">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3 block">
                  Price Range: ₹{priceRange[0]} – ₹{priceRange[1]}
                </label>
                <input
                  type="range"
                  min={0}
                  max={10000}
                  step={100}
                  value={priceRange[1]}
                  onChange={e => setPriceRange([priceRange[0], Number(e.target.value)])}
                  className="w-full accent-primary-600"
                />
                <div className="flex justify-between text-xs text-gray-400 mt-1">
                  <span>₹0</span>
                  <span>₹10,000</span>
                </div>
              </div>
            </div>
          </aside>

          {/* Products Grid */}
          <div className="flex-1 min-w-0">
            {/* Toolbar */}
            <div className="bg-white rounded-2xl shadow-card px-4 py-3 mb-5 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className="lg:hidden flex items-center gap-2 text-sm font-semibold text-gray-700 border border-gray-200 rounded-xl px-3 py-2 hover:border-primary-500 hover:text-primary-600 transition"
                >
                  <FiSliders /> Filters
                </button>
                <span className="text-sm text-gray-500 hidden sm:block">
                  Showing <strong>{products.length}</strong> results
                </span>
              </div>

              <div className="flex items-center gap-3">
                <select
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value)}
                  className="text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:border-primary-500 bg-white"
                >
                  {sortOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Mobile Filters */}
            {showFilters && (
              <div className="bg-white rounded-2xl shadow-card p-5 mb-5 lg:hidden">
                <div className="flex gap-2 flex-wrap mb-3">
                  {allCategories.map(cat => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-xl text-sm font-medium transition-all ${
                        selectedCategory === cat
                          ? 'bg-primary-600 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Grid */}
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4 animate-pulse">
                {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
                  <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm space-y-4 flex flex-col h-[320px]">
                    <div className="bg-gray-200 rounded-xl h-44 w-full" />
                    <div className="space-y-3 flex-grow">
                      <div className="h-3 bg-gray-200 rounded w-1/3" />
                      <div className="h-4 bg-gray-200 rounded w-5/6" />
                      <div className="h-4 bg-gray-200 rounded w-2/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="text-center py-20">
                <div className="text-6xl mb-4">🔍</div>
                <h3 className="font-display font-bold text-xl text-gray-700 mb-2">No products found</h3>
                <p className="text-gray-500 text-sm mb-4">Try adjusting your filters or search term</p>
                <button onClick={clearFilters} className="btn-primary">Clear Filters</button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
                {products.map((product, i) => (
                  <motion.div
                    key={product._id || product.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(i * 0.04, 0.4) }}
                  >
                    <ProductCard product={product} />
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
