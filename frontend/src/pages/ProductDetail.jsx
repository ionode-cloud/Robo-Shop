import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiShoppingCart, FiHeart, FiShare2, FiStar, FiCheck,
  FiMinus, FiPlus, FiTruck, FiShield, FiRefreshCw,
  FiChevronRight, FiMail, FiZoomIn
} from 'react-icons/fi';
import { addToCart } from '../store/cartSlice';
import { toggleWishlist, selectIsWishlisted } from '../store/wishlistSlice';
import ProductCard from '../components/ui/ProductCard';
import api, { getMediaUrl } from '../lib/api';

/* ─── Star Rating ─────────────────────────────────────────── */
function StarRow({ rating, reviews, size = 'sm' }) {
  const px = size === 'sm' ? 'text-xs' : 'text-sm';
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map(s => (
          <FiStar
            key={s}
            className={`${px} ${s <= Math.floor(rating) ? 'star-filled fill-amber-400 text-amber-400' : 'star-empty text-gray-300'}`}
          />
        ))}
      </div>
      <span className={`${px} text-amber-500 font-semibold`}>{rating}</span>
      {reviews !== undefined && (
        <span className={`${px} text-gray-400`}>({reviews} customer reviews)</span>
      )}
    </div>
  );
}

/* ─── Main Component ──────────────────────────────────────── */
export default function ProductDetail() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const isWishlisted = useSelector(selectIsWishlisted(id));

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [quantity, setQuantity] = useState(1);
  const [qtyError, setQtyError] = useState('');
  const [activeTab, setActiveTab] = useState('description');
  const [addedToCart, setAddedToCart] = useState(false);
  const [activeMedia, setActiveMedia] = useState({ type: 'image', index: 0 });
  const [zoomed, setZoomed] = useState(false);

  // Delivery Estimation State
  const [pincode, setPincode] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const [checkedPincode, setCheckedPincode] = useState('');
  const [deliveryInfo, setDeliveryInfo] = useState(null);
  const [expressSelected, setExpressSelected] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [settings, setSettings] = useState(null);

  // Fetch Product details & related products
  useEffect(() => {
    const loadProductDetails = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/products/${id}`);
        if (data.success && data.product) {
          setProduct(data.product);
          // Set initial media
          setActiveMedia({ type: 'image', index: 0 });
          
          // Load related products from the same category
          try {
            const relRes = await api.get(`/products?category=${data.product.category}&limit=5`);
            const relFiltered = (relRes.data.products || []).filter(p => p._id !== data.product._id);
            setRelatedProducts(relFiltered.slice(0, 4));
          } catch (relErr) {
            console.error('Failed to load related products:', relErr);
          }
        }
      } catch (err) {
        console.error('Failed to load product details:', err);
      } finally {
        setLoading(false);
      }
    };
    loadProductDetails();
  }, [id]);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const { data } = await api.get('/delivery-settings');
        if (data.success && data.settings) {
          setSettings(data.settings);
        }
      } catch (err) {
        console.error('Failed to load delivery settings:', err);
      }
    };
    loadSettings();
    
    const savedPin = localStorage.getItem('user_pincode');
    if (savedPin) {
      setPincode(savedPin);
      setCheckedPincode(savedPin);
    }
  }, []);

  const handleCheckDelivery = async () => {
    if (!pincode || pincode.length !== 6) {
      setValidationError('PIN code must be 6 digits');
      return;
    }
    setIsChecking(true);
    setValidationError('');
    try {
      const { data } = await api.get(`/delivery-zones/match/${pincode}`);
      if (data.success && data.zone) {
        localStorage.setItem('user_pincode', pincode);
        setCheckedPincode(pincode);
        
        const zone = data.zone;
        const currentSettings = settings || {
          standardDeliveryDays: 5,
          expressDeliveryDays: 2,
          freeDeliveryMinOrder: 500,
          shippingCharge: 40,
          codAvailable: true
        };

        const standardDays = zone.deliveryDays;
        const expressDays = currentSettings.expressDeliveryDays;
        const days = expressSelected ? expressDays : standardDays;
        const estDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
        
        const options = { weekday: 'long', day: 'numeric', month: 'long' };
        const dateStr = `Delivery by ${estDate.toLocaleDateString('en-IN', options)}`;
        
        const productPrice = product?.price || 0;
        const shippingFee = productPrice >= currentSettings.freeDeliveryMinOrder ? 0 : currentSettings.shippingCharge;
        
        setDeliveryInfo({
          city: zone.city,
          state: zone.state,
          days,
          dateStr,
          shippingFee,
          codAvailable: currentSettings.codAvailable,
          expressAvailable: standardDays > expressDays
        });
      }
    } catch (err) {
      setValidationError(err.response?.data?.message || 'Delivery not available for this PIN code');
      setDeliveryInfo(null);
    } finally {
      setIsChecking(false);
    }
  };

  useEffect(() => {
    if (checkedPincode && settings) {
      handleCheckDelivery();
    }
  }, [expressSelected, checkedPincode, settings, product]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 py-3 sm:py-5 animate-pulse">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb Skeleton */}
          <div className="flex gap-2 mb-5">
            <div className="h-4 bg-gray-200 rounded w-16" />
            <div className="h-4 bg-gray-200 rounded w-4" />
            <div className="h-4 bg-gray-200 rounded w-16" />
            <div className="h-4 bg-gray-200 rounded w-4" />
            <div className="h-4 bg-gray-200 rounded w-32" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
            {/* Left Column: Media Skeleton */}
            <div className="lg:col-span-6 space-y-4">
              <div className="bg-gray-200 rounded-2xl h-80 sm:h-96 w-full" />
              <div className="flex gap-2">
                {[1, 2, 3, 4].map(x => (
                  <div key={x} className="bg-gray-200 rounded-xl h-16 w-16 shrink-0" />
                ))}
              </div>
            </div>

            {/* Right Column: Text & Actions Skeleton */}
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-3">
                <div className="h-4 bg-gray-200 rounded w-20" />
                <div className="h-8 bg-gray-200 rounded w-3/4" />
                <div className="h-5 bg-gray-200 rounded w-1/3" />
              </div>
              <hr className="border-gray-100" />
              <div className="space-y-2">
                <div className="h-6 bg-gray-200 rounded w-1/4" />
                <div className="h-4 bg-gray-200 rounded w-1/3" />
              </div>
              <div className="space-y-2">
                <div className="h-4 bg-gray-200 rounded w-full" />
                <div className="h-4 bg-gray-200 rounded w-5/6" />
                <div className="h-4 bg-gray-200 rounded w-2/3" />
              </div>
              <hr className="border-gray-100" />
              <div className="flex gap-4">
                <div className="h-12 bg-gray-200 rounded-xl w-32" />
                <div className="h-12 bg-gray-200 rounded-xl flex-grow" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-6xl mb-4">😕</div>
          <h2 className="font-display font-bold text-2xl text-gray-700 mb-2">Product Not Found</h2>
          <Link to="/products" className="btn-primary">Browse Products</Link>
        </div>
      </div>
    );
  }

  const images = [product.image, ...(product.gallery || [])].filter(Boolean).map(getMediaUrl);
  const videos = product.videos || [];
  
  const handleAddToCart = () => {
    const token = localStorage.getItem('user_token');
    if (!token) {
      window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'error', message: 'Please login first to add items to your cart.' } }));
      window.dispatchEvent(new CustomEvent('openAuthModal', { detail: { tab: 'login' } }));
      return;
    }
    for (let i = 0; i < quantity; i++) dispatch(addToCart(product));
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 2000);
  };

  const gstPrice = Math.round(product.price * 1.18);
  const skuId = `SKU-${String(product._id || product.id).slice(-6).toUpperCase()}`;
  const badgeColors = { red: 'bg-red-500', blue: 'bg-primary-600', green: 'bg-green-500' };

  return (
    <div className="min-h-screen bg-gray-50 py-3 sm:py-5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* ── Breadcrumb ── */}
        <nav className="flex items-center gap-1.5 text-xs text-gray-400 mb-5 flex-wrap">
          <Link to="/" className="hover:text-primary-600 transition">Home</Link>
          <FiChevronRight className="text-gray-300 text-xs" />
          <Link to="/products" className="hover:text-primary-600 transition">Shop</Link>
          <FiChevronRight className="text-gray-300 text-xs" />
          <Link to={`/products?category=${product.category}`} className="hover:text-primary-600 transition">
            {product.category}
          </Link>
          <FiChevronRight className="text-gray-300 text-xs" />
          <span className="text-gray-600 font-medium truncate max-w-xs">{product.name}</span>
        </nav>

        {/* ── Category label ── */}
        <p className="text-xs text-gray-400 mb-4">
          {product.category}, Best Prices
        </p>

        {/* ══════════════════════════════════════════════════════
            MAIN PRODUCT CARD
        ══════════════════════════════════════════════════════ */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-4">
          <div className="flex flex-col lg:flex-row">

            {/* ── LEFT: Image & Video Gallery ─────────────────── */}
            <div className="lg:w-2/5 p-6 border-b lg:border-b-0 lg:border-r border-gray-100">
              {/* Main Preview Container */}
              <div
                className="relative bg-transparent rounded-xl overflow-hidden flex items-center justify-center mb-4"
                style={{ height: 340 }}
              >
                {product.badge && (
                  <span className={`absolute top-3 left-3 z-10 text-white text-xs font-bold px-2.5 py-1 rounded-full ${badgeColors[product.badgeColor] || badgeColors.blue}`}>
                    {product.badge}
                  </span>
                )}
                {product.discount > 0 && (
                  <span className="absolute top-3 right-3 z-10 bg-red-500 text-white text-xs font-bold px-2.5 py-1 rounded-full">
                    -{product.discount}% OFF
                  </span>
                )}

                {activeMedia.type === 'image' ? (
                  <motion.img
                    key={`img-${activeMedia.index}`}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.25 }}
                    src={images[activeMedia.index]}
                    alt={product.name}
                    className="max-h-64 w-auto object-contain drop-shadow-lg cursor-zoom-in transition-transform duration-300 hover:scale-105"
                    onClick={() => setZoomed(true)}
                  />
                ) : (
                  <video
                    key={`vid-${activeMedia.index}`}
                    src={videos[activeMedia.index]}
                    controls
                    className="max-h-64 w-full object-contain"
                  />
                )}

                {activeMedia.type === 'image' && (
                  <div
                    onClick={() => setZoomed(true)}
                    className="absolute bottom-3 right-3 bg-white/80 backdrop-blur-sm rounded-full p-1.5 text-gray-500 cursor-pointer hover:bg-white transition-all shadow-sm"
                  >
                    <FiZoomIn className="text-sm" />
                  </div>
                )}
              </div>

              {/* Thumbnails Container */}
              <div className="flex gap-2 justify-center flex-wrap">
                {/* Images */}
                {images.map((img, i) => (
                  <button
                    key={`img-${i}`}
                    onClick={() => setActiveMedia({ type: 'image', index: i })}
                    className={`w-16 h-16 rounded-lg border-2 overflow-hidden bg-transparent flex items-center justify-center transition-all duration-200 ${
                      activeMedia.type === 'image' && activeMedia.index === i
                        ? 'border-primary-500 shadow-md scale-105'
                        : 'border-gray-200 hover:border-primary-300'
                    }`}
                  >
                    <img src={img} alt={`View ${i + 1}`} className="w-full h-full object-contain p-1" />
                  </button>
                ))}

                {/* Videos */}
                {videos.map((vid, i) => (
                  <button
                    key={`vid-${i}`}
                    onClick={() => setActiveMedia({ type: 'video', index: i })}
                    className={`w-16 h-16 rounded-lg border-2 overflow-hidden bg-black flex items-center justify-center transition-all duration-200 relative ${
                      activeMedia.type === 'video' && activeMedia.index === i
                        ? 'border-purple-500 shadow-md scale-105'
                        : 'border-gray-200 hover:border-purple-300'
                    }`}
                  >
                    <video src={vid} className="w-full h-full object-cover p-0.5 opacity-80" />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                      <span className="text-[9px] text-white font-bold bg-purple-600/80 px-1 rounded">PLAY</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* ── RIGHT: Product Info ─────────────────────────── */}
            <div className="lg:w-3/5 p-6 lg:p-8">
              {/* Category */}
              <p className="text-xs font-semibold text-primary-600 uppercase tracking-widest mb-1">
                {product.category}, Best Prices
              </p>

              {/* Name */}
              <h1 className="font-display font-black text-xl md:text-2xl text-gray-900 mb-2 leading-tight">
                {product.name}
              </h1>

              {/* Rating */}
              <div className="mb-3">
                <StarRow rating={product.rating || 5} reviews={product.reviews || 0} />
              </div>

              {/* SKU */}
              <p className="text-xs text-gray-400 mb-4">
                <span className="font-semibold text-gray-600">SKU:</span> {skuId}
              </p>

              {/* Price block */}
              <div className="bg-gradient-to-r from-primary-50 to-blue-50 rounded-xl p-4 mb-4 border border-primary-100">
                <div className="flex items-baseline gap-3 flex-wrap">
                  <span className="font-display font-black text-3xl text-primary-600">
                    ₹{product.price.toLocaleString('en-IN')}.00
                  </span>
                  {product.oldPrice && (
                    <span className="text-gray-400 text-lg line-through">
                      ₹{product.oldPrice.toLocaleString('en-IN')}
                    </span>
                  )}
                  {product.discount > 0 && (
                    <span className="bg-green-100 text-green-700 text-xs font-bold px-2.5 py-0.5 rounded-full">
                      Save {product.discount}%
                    </span>
                  )}
                </div>
              </div>

              {/* Availability */}
              <div className="flex items-center gap-2 mb-3">
                <span className="text-sm text-gray-600 font-medium">Availability:</span>
                <span className={`flex items-center gap-1 text-sm font-semibold capitalize ${
                  product.stock === 'In Stock' ? 'text-green-600' : 'text-amber-600'
                }`}>
                  <FiCheck className="text-xs" />
                  {product.stock}
                </span>
              </div>

              {/* Bulk order */}
              <div className="flex items-center gap-2 mb-4 text-xs text-gray-500">
                <FiMail className="text-gray-400" />
                <span>For bulk orders or B2B inquiries, email us: <a href="mailto:sales@roboshop.in" className="text-primary-600 font-semibold hover:underline">sales@roboshop.in</a></span>
              </div>
              {/* Specs Table */}
              {product.specs && Object.keys(product.specs).length > 0 && (
                <div className="border border-gray-100 rounded-xl overflow-hidden mb-5 max-h-48 overflow-y-auto">
                  {Object.entries(product.specs).map(([k, v], i) => (
                    <div key={k} className={`flex text-sm ${i % 2 === 0 ? 'bg-gray-50' : 'bg-white'}`}>
                      <div className="w-36 px-4 py-2 font-semibold text-gray-700 border-r border-gray-100 shrink-0">
                        {k}
                      </div>
                      <div className="px-4 py-2 text-gray-600 flex items-center gap-2">
                        <span className="text-gray-400 mr-1">:</span>
                        {v}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Quantity + CTA */}
              <div className="flex flex-col gap-1.5 mb-4">
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center border-2 border-gray-200 rounded-xl overflow-hidden bg-white">
                    <button
                      onClick={() => {
                        setQtyError('');
                        setQuantity(q => Math.max(1, q - 1));
                      }}
                      className="px-3.5 py-2.5 hover:bg-gray-50 transition text-gray-600 font-bold text-lg"
                    >
                      <FiMinus />
                    </button>
                    <span className="px-5 py-2.5 font-bold text-gray-800 min-w-10 text-center text-lg">
                      {quantity}
                    </span>
                    <button
                      onClick={() => {
                        const maxStock = product.stockQty !== undefined ? product.stockQty : 100;
                        if (product.stock === 'Out of Stock' || maxStock <= 0) {
                          setQtyError(`Out of Stock: Product '${product.name}' is out of stock.`);
                          return;
                        }
                        if (quantity >= 10) {
                          setQtyError('Maximum 10 units can be purchased per product.');
                          return;
                        }
                        if (quantity >= maxStock) {
                          setQtyError(`Only ${maxStock} items are available in stock.`);
                          return;
                        }
                        setQtyError('');
                        setQuantity(q => q + 1);
                      }}
                      className="px-3.5 py-2.5 hover:bg-gray-50 transition text-gray-600 font-bold text-lg"
                    >
                      <FiPlus />
                    </button>
                  </div>

                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => {
                      const maxStock = product.stockQty !== undefined ? product.stockQty : 100;
                      if (product.stock === 'Out of Stock' || maxStock <= 0) {
                        setQtyError(`Out of Stock: Product '${product.name}' is out of stock.`);
                        return;
                      }
                      if (quantity > 10) {
                        setQtyError('Maximum 10 units can be purchased per product.');
                        return;
                      }
                      if (quantity > maxStock) {
                        setQtyError(`Only ${maxStock} items are available in stock.`);
                        return;
                      }
                      setQtyError('');
                      dispatch(addToCart({ ...product, quantity }));
                      setAddedToCart(true);
                      setTimeout(() => setAddedToCart(false), 2000);
                    }}
                    disabled={product.stock === 'Out of Stock' || (product.stockQty !== undefined && product.stockQty <= 0)}
                    className={`flex-1 min-w-40 flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed ${
                      addedToCart
                        ? 'bg-green-500 text-white shadow-lg'
                        : 'bg-primary-600 hover:bg-primary-700 text-white hover:shadow-lg'
                    }`}
                  >
                    <FiShoppingCart className={addedToCart ? 'animate-bounce' : ''} />
                    {product.stock === 'Out of Stock' || (product.stockQty !== undefined && product.stockQty <= 0) ? 'Out of Stock' : addedToCart ? '✓ Added to Cart!' : 'Add to Cart'}
                  </motion.button>

                  <button
                    onClick={() => {
                      const token = localStorage.getItem('user_token');
                      if (!token) {
                        window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'error', message: 'Please login first to manage your wishlist.' } }));
                        window.dispatchEvent(new CustomEvent('openAuthModal', { detail: { tab: 'login' } }));
                        return;
                      }
                      dispatch(toggleWishlist(product));
                    }}
                    className={`p-3 rounded-xl border-2 transition-all ${
                      isWishlisted
                        ? 'bg-red-50 border-red-300 text-red-500'
                        : 'border-gray-200 text-gray-400 hover:border-red-300 hover:text-red-500'
                    }`}
                  >
                    <FiHeart className={isWishlisted ? 'fill-red-500' : ''} />
                  </button>
                </div>
                {qtyError && (
                  <p className="text-xs font-semibold text-rose-600 mt-1">
                    ⚠️ {qtyError}
                  </p>
                )}
              </div>

              {/* ── Delivery Estimation Widget ── */}
              <div className="border border-gray-100 rounded-2xl p-4 bg-gray-50/50 my-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wide">Approx Delivery</span>
                  {deliveryInfo && (
                    <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-bold">
                      In Stock
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter PIN Code"
                    maxLength={6}
                    value={pincode}
                    onChange={e => setPincode(e.target.value.replace(/\D/g, ''))}
                    className="flex-1 px-3.5 py-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  />
                  <button
                    onClick={handleCheckDelivery}
                    disabled={isChecking || pincode.length !== 6}
                    className="px-4 py-2 bg-gray-800 hover:bg-gray-900 text-white rounded-lg text-xs font-bold transition-all disabled:opacity-60"
                  >
                    {isChecking ? 'Checking...' : 'Check'}
                  </button>
                </div>

                {validationError && (
                  <p className="text-[10px] text-red-500 font-semibold">{validationError}</p>
                )}

                {deliveryInfo && (
                  <div className="space-y-2.5 pt-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Deliver to:</span>
                      <span className="font-bold text-gray-800 capitalize">
                        {deliveryInfo.city ? `${deliveryInfo.city}, ${deliveryInfo.state}` : 'PIN ' + checkedPincode}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Estimated Delivery:</span>
                      <span className="font-extrabold text-blue-600">
                        {deliveryInfo.dateStr}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Delivery Charge:</span>
                      <span className={`font-bold ${deliveryInfo.shippingFee === 0 ? 'text-green-600' : 'text-gray-800'}`}>
                        {deliveryInfo.shippingFee === 0 ? 'FREE Delivery' : `₹${deliveryInfo.shippingFee}`}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-gray-500">Cash on Delivery:</span>
                      <span className={`font-bold ${deliveryInfo.codAvailable ? 'text-green-600' : 'text-amber-600'}`}>
                        {deliveryInfo.codAvailable ? 'Available' : 'Not Available'}
                      </span>
                    </div>

                    {deliveryInfo.expressAvailable && (
                      <div className="border-t border-gray-100 pt-2 flex items-center justify-between">
                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={expressSelected}
                            onChange={e => setExpressSelected(e.target.checked)}
                            className="rounded border-gray-300 text-primary-600 focus:ring-primary-500/20"
                          />
                          <span className="text-[10px] font-bold text-gray-700">Upgrade to Express Shipping</span>
                        </label>
                        <span className="text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-bold uppercase">
                          Fastest
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Trust badges */}
              <div className="grid grid-cols-3 gap-2 mt-2">
                {[
                  { icon: FiTruck, label: 'Free Delivery', sub: 'Above ₹999' },
                  { icon: FiShield, label: 'Warranty', sub: product.warranty || '1 Year' },
                  { icon: FiRefreshCw, label: 'Easy Return', sub: product.easyReturn || '7 Days' },
                ].map(({ icon: Icon, label, sub }) => (
                  <div key={label} className="flex items-center gap-2 bg-gray-50 rounded-xl p-2.5 border border-gray-100">
                    <Icon className="text-primary-600 shrink-0 text-sm" />
                    <div>
                      <div className="text-xs font-semibold text-gray-700">{label}</div>
                      <div className="text-xs text-gray-400">{sub}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ─── TABS: Description / Specs / Reviews ─────────── */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-10">
          <div className="flex border-b border-gray-100 overflow-x-auto">
            {['description', 'specs', 'reviews'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-4 text-sm font-semibold capitalize whitespace-nowrap transition-all border-b-2 -mb-px ${
                  activeTab === tab
                    ? 'border-primary-600 text-primary-600 bg-primary-50/30'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab === 'reviews' ? `Reviews (${product.reviews || 0})` : tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="p-6"
            >
              {activeTab === 'description' && (
                <div className="max-w-3xl">
                  <p className="text-gray-600 leading-relaxed mb-4">
                    {product.description || 'No description available.'} This product is sourced directly from authorized distributors and comes with full manufacturer support. Suitable for both beginners and experienced makers.
                  </p>
                  {product.tags && product.tags.length > 0 && (
                    <>
                      <h3 className="font-semibold text-gray-800 mb-3">Key Features</h3>
                      <ul className="space-y-2">
                        {product.tags.map(tag => (
                          <li key={tag} className="flex items-center gap-2 text-gray-600 text-sm">
                            <span className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                              <FiCheck className="text-green-600 text-xs" />
                            </span>
                            <span className="capitalize">{tag.replace('-', ' ')}</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'specs' && (
                <div className="max-w-2xl">
                  <div className="border border-gray-100 rounded-xl overflow-hidden">
                    {product.specs && Object.keys(product.specs).length > 0 ? (
                      Object.entries(product.specs).map(([key, value], i) => (
                        <div key={key} className={`flex items-start text-sm ${i % 2 === 0 ? 'bg-gray-50' : 'bg-white'}`}>
                          <div className="w-48 px-4 py-3 font-semibold text-gray-700 border-r border-gray-100 shrink-0">
                            {key}
                          </div>
                          <div className="px-4 py-3 text-gray-600">{value}</div>
                        </div>
                      ))
                    ) : (
                      <p className="p-4 text-xs text-gray-400 italic">No technical specifications listed.</p>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'reviews' && (
                <div className="space-y-4 max-w-2xl">
                  <div className="flex items-center gap-6 bg-gray-50 rounded-xl p-4 mb-6">
                    <div className="text-center">
                      <div className="text-4xl font-black text-gray-800">{product.rating || 5}</div>
                      <StarRow rating={product.rating || 5} reviews={product.reviews || 0} size="sm" />
                      <div className="text-xs text-gray-400 mt-1">out of 5</div>
                    </div>
                    <div className="flex-1 space-y-1.5">
                      {[5, 4, 3, 2, 1].map(star => (
                        <div key={star} className="flex items-center gap-2 text-xs">
                          <span className="w-4 text-gray-500 text-right">{star}</span>
                          <FiStar className="text-amber-400 fill-amber-400 text-xs shrink-0" />
                          <div className="flex-1 bg-gray-200 rounded-full h-1.5">
                            <div
                              className="bg-amber-400 h-1.5 rounded-full"
                              style={{ width: `${star === 5 ? 75 : star === 4 ? 15 : star === 3 ? 8 : 2}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {[
                    { name: 'Arjun K.', rating: 5, date: 'June 15, 2026', text: 'Excellent quality! Works perfectly for my home automation project. Fast delivery and well-packaged.' },
                    { name: 'Priya M.', rating: 4, date: 'June 10, 2026', text: 'Good product, easy to setup. The documentation could be more detailed but overall very satisfied.' },
                    { name: 'Ravi S.', rating: 5, date: 'June 5, 2026', text: 'Best price for this quality. I have ordered multiple times and always received genuine products.' },
                  ].map((r, i) => (
                    <div key={i} className="bg-gray-50 rounded-xl p-5 border border-gray-100">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 bg-gradient-to-br from-primary-500 to-primary-700 rounded-full flex items-center justify-center text-white font-bold text-sm shrink-0">
                            {r.name[0]}
                          </div>
                          <div>
                            <div className="font-semibold text-gray-800 text-sm">{r.name}</div>
                            <div className="flex gap-0.5 mt-0.5">
                              {[1, 2, 3, 4, 5].map(s => (
                                <FiStar key={s} className={`text-xs ${s <= r.rating ? 'star-filled fill-amber-400 text-amber-400' : 'text-gray-300'}`} />
                              ))}
                            </div>
                          </div>
                        </div>
                        <span className="text-xs text-gray-400">{r.date}</span>
                      </div>
                      <p className="text-gray-600 text-sm leading-relaxed">{r.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* ── Related Products ─────────────────────────────── */}
        {relatedProducts.length > 0 && (
          <div className="mb-10">
            <div className="flex items-center justify-between mb-5">
              <h2 className="section-title">Related Products</h2>
              <Link to={`/products?category=${product.category}`} className="text-sm text-primary-600 hover:underline font-medium">
                View All →
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {relatedProducts.map(p => (
                <ProductCard key={p._id || p.id} product={p} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Image Zoom Modal ── */}
      <AnimatePresence>
        {zoomed && activeMedia.type === 'image' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
            onClick={() => setZoomed(false)}
          >
            <motion.img
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.8 }}
              src={images[activeMedia.index]}
              alt={product.name}
              className="max-w-lg max-h-[80vh] object-contain drop-shadow-2xl"
              onClick={e => e.stopPropagation()}
            />
            <button
              className="absolute top-5 right-5 text-white text-2xl font-bold bg-white/20 rounded-full w-10 h-10 flex items-center justify-center hover:bg-white/30"
              onClick={() => setZoomed(false)}
            >✕</button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
