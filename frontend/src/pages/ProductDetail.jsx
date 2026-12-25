import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiShoppingCart, FiHeart, FiShare2, FiCheck,
  FiMinus, FiPlus, FiTruck, FiShield, FiRefreshCw,
  FiChevronRight, FiChevronLeft, FiMail, FiZoomIn, FiMapPin, FiClock, FiHelpCircle, FiThumbsUp, FiBell
} from 'react-icons/fi';
import { addToCart, openDrawer } from '../store/cartSlice';
import { toggleWishlist, selectIsWishlisted } from '../store/wishlistSlice';
import ProductCard from '../components/ui/ProductCard';
import ProductSlider from '../components/ui/ProductSlider';
import RoboLoader from '../components/ui/RoboLoader';
import api, { getMediaUrl, handleMediaError } from '../lib/api';
import { addRecentlyViewed, getRecentlyViewed } from '../lib/recentlyViewed';
import { useRestockSubscription } from '../lib/restockNotifications';
import { getProductPath } from '../utils/productUrl';
import { matchesFlexibleSearch } from '../utils/searchMatch';

export default function ProductDetail() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [product, setProduct] = useState(null);
  const isWishlisted = useSelector(selectIsWishlisted(String(product?._id || product?.id || id)));
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [frequentlyBought, setFrequentlyBought] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [loading, setLoading] = useState(true);

  // Gallery & Hover Zoom states
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });

  const handleMouseMove = (e) => {
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - left) / width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - top) / height) * 100));
    setMousePos({ x, y });
  };

  // Quantity & Validation & Side selection
  const [quantity, setQuantity] = useState(1);
  const [selectedSideIndex, setSelectedSideIndex] = useState(0);
  const [qtyError, setQtyError] = useState('');
  const [addedToCart, setAddedToCart] = useState(false);

  // Tabs
  const [activeTab, setActiveTab] = useState('description');

  // Delivery estimation state
  const [pincode, setPincode] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const [checkedPincode, setCheckedPincode] = useState('');
  const [deliveryInfo, setDeliveryInfo] = useState(null);
  const [validationError, setValidationError] = useState('');

  // Helpful reviews counter state
  const [helpfulCounts, setHelpfulCounts] = useState({ 0: 14, 1: 8, 2: 21 });
  const [votedReviews, setVotedReviews] = useState({});

  const hookActiveSide = product?.sides?.length > 0 ? product.sides[selectedSideIndex] : null;
  const hookMaxStock = hookActiveSide && hookActiveSide.stockQty !== undefined
    ? Number(hookActiveSide.stockQty)
    : (product?.stockQty !== undefined ? Number(product.stockQty) : (product?.stock === 'Out of Stock' ? 0 : 9999));
  const hookOutOfStock = Boolean(product && (product.stock === 'Out of Stock' || hookMaxStock <= 0));
  const { subscribed: isNotifySubscribed, submitting: notifySubmitting, requestNotify } = useRestockSubscription(
    product?._id || product?.id || '',
    hookOutOfStock
  );



  const requestedVariant = searchParams.get('variant') || '';

  useEffect(() => {
    window.scrollTo(0, 0);
    const loadProductDetails = async () => {
      setLoading(true);
      try {
        const { data } = await api.get(`/products/${encodeURIComponent(id)}`);
        if (data.success && data.product) {
          const prod = data.product;
          setProduct(prod);
          setSelectedSideIndex(0);
          setActiveMediaIndex(0);

          if (prod.slug && id !== prod.slug) {
            const variantSuffix = requestedVariant ? `?variant=${encodeURIComponent(requestedVariant)}` : '';
            navigate(`${getProductPath(prod)}${variantSuffix}`, { replace: true });
          }

          // Track in recently viewed
          addRecentlyViewed(prod);
          setRecentlyViewed(getRecentlyViewed().filter(p => String(p._id || p.id) !== String(prod._id || prod.id)));

          // Fetch Related & Frequently bought
          try {
            const relRes = await api.get(`/products?category=${encodeURIComponent(prod.category)}&limit=10`);
            const filtered = (relRes.data.products || []).filter(p => String(p._id || p.id) !== String(prod._id || prod.id));
            setRelatedProducts(filtered);
            setFrequentlyBought(filtered.slice(0, 4));
          } catch (error) {
            console.warn('Failed to fetch related products:', error);
          }
        }
      } catch (err) {
        console.error('Failed to fetch product details:', err);
      } finally {
        setLoading(false);
      }
    };
    loadProductDetails();
  }, [id, navigate, requestedVariant]);

  useEffect(() => {
    if (!product) return;

    const sides = Array.isArray(product.sides) ? product.sides : [];
    const sideImages = sides.map((s) => s?.image).filter(Boolean);
    const mergedRaw = [product.image, ...(product.gallery || []), ...sideImages].filter(Boolean);
    const nonPlaceholder = mergedRaw.filter((u) => u !== '/favicon.svg');
    const galleryList = Array.from(
      new Set((nonPlaceholder.length > 0 ? nonPlaceholder : mergedRaw).map(getMediaUrl))
    );

    let targetIdx = 0;
    if (requestedVariant && sides.length > 0) {
      const exactIdx = sides.findIndex(
        (s) => s?.name && s.name.toLowerCase() === requestedVariant.trim().toLowerCase()
      );
      const flexIdx =
        exactIdx !== -1
          ? exactIdx
          : sides.findIndex((s) => s?.name && matchesFlexibleSearch(s.name, requestedVariant));
      if (flexIdx !== -1) targetIdx = flexIdx;
    }

    setSelectedSideIndex(targetIdx);
    const sideImg = sides[targetIdx]?.image;
    if (sideImg) {
      const foundImgIdx = galleryList.indexOf(getMediaUrl(sideImg));
      if (foundImgIdx !== -1) {
        setActiveMediaIndex(foundImgIdx);
        return;
      }
    }
    setActiveMediaIndex(0);
  }, [product, requestedVariant]);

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
        setCheckedPincode(pincode);
        const days = data.zone.deliveryDays || 3;
        const estDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
        const options = { weekday: 'short', day: 'numeric', month: 'short' };

        setDeliveryInfo({
          city: data.zone.city || data.zone.district || data.zone.state,
          dateStr: `Delivery by ${estDate.toLocaleDateString('en-IN', options)}`,
          shippingFee: Number(data.zone.deliveryFee) || 0,
          codAvailable: true,
        });
      }
    } catch {
      setValidationError('Delivery not available for this pincode.');
      setDeliveryInfo(null);
    } finally {
      setIsChecking(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <RoboLoader size="xl" label="Loading product details..." />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="text-6xl mb-4">🤖</div>
          <h2 className="font-display font-bold text-2xl text-gray-800 mb-2">Product Not Found</h2>
          <Link to="/products" className="btn-primary">Browse All Products</Link>
        </div>
      </div>
    );
  }

  const sideImages = (product.sides || []).map((s) => s?.image).filter(Boolean);
  const mergedGallery = [product.image, ...(product.gallery || []), ...sideImages].filter(Boolean);
  const nonPlaceholderImages = mergedGallery.filter((u) => u !== '/favicon.svg');
  const rawImages = Array.from(
    new Set((nonPlaceholderImages.length > 0 ? nonPlaceholderImages : mergedGallery).map(getMediaUrl))
  );
  const images = rawImages.length > 0 ? rawImages : ['/favicon.svg'];

  const activeSide = product.sides && product.sides.length > 0 ? product.sides[selectedSideIndex] : null;

  const maxStock = activeSide && activeSide.stockQty !== undefined
    ? Number(activeSide.stockQty)
    : (product.stockQty !== undefined ? Number(product.stockQty) : (product.stock === 'Out of Stock' ? 0 : 9999));
  const isOutOfStock = product.stock === 'Out of Stock' || maxStock <= 0;

  const displayPrice = activeSide ? Number(activeSide.price) : Number(product.price);
  const displayOldPrice = activeSide ? (activeSide.oldPrice ? Number(activeSide.oldPrice) : null) : (product.oldPrice ? Number(product.oldPrice) : null);


  const addProductToCart = (shouldOpenDrawer = true) => {
    const finalQty = Math.max(1, Number(quantity) || 1);
    if (isOutOfStock) {
      setQtyError(`Out of Stock: '${product.name}' is out of stock.`);
      return false;
    }
    if (finalQty > maxStock) {
      setQtyError(`Only ${maxStock} items available in stock.`);
      return false;
    }
    setQtyError('');
    setQuantity(finalQty);
    const itemToAdd = {
      ...product,
      image: activeSide?.image ? activeSide.image : product.image,
      name: activeSide ? `${product.name} (${activeSide.name})` : product.name,
      price: displayPrice,
      quantity: finalQty
    };
    dispatch(addToCart(itemToAdd));
    if (shouldOpenDrawer) {
      dispatch(openDrawer());
    }
    setAddedToCart(true);
    window.dispatchEvent(new CustomEvent('showToast', {
      detail: { type: 'success', message: 'Product added to cart successfully.' }
    }));
    setTimeout(() => setAddedToCart(false), 2000);
    return true;
  };

  const handleAddToCart = () => {
    addProductToCart(true);
  };

  const handleBuyNow = () => {
    const added = addProductToCart(false);
    if (!added) return;
    const profile = localStorage.getItem('user_profile');
    if (!profile) {
      window.dispatchEvent(new CustomEvent('showToast', {
        detail: { type: 'info', message: 'Please sign in to proceed to checkout.' }
      }));
      window.dispatchEvent(new CustomEvent('openAuthModal', {
        detail: { tab: 'login', redirectTo: '/checkout' }
      }));
    } else {
      navigate('/checkout');
    }
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      window.dispatchEvent(new CustomEvent('showToast', {
        detail: { type: 'success', message: 'Product link copied to clipboard!' }
      }));
    }
  };

  const nextImage = () => setActiveMediaIndex(prev => (prev < images.length - 1 ? prev + 1 : 0));
  const prevImage = () => setActiveMediaIndex(prev => (prev > 0 ? prev - 1 : images.length - 1));

  return (
    <div className="min-h-screen bg-gray-50 py-4 sm:py-6 pb-24 lg:pb-12 w-full">
      <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-10">



        {/* ── Breadcrumb Navigation ── */}
        <nav className="flex items-center gap-1.5 text-xs text-gray-400 mb-4 flex-wrap font-medium">
          <Link to="/" className="hover:text-primary-600 transition">Home</Link>
          <FiChevronRight />
          <Link to="/products" className="hover:text-primary-600 transition">Products</Link>
          <FiChevronRight />
          <Link to={`/products?category=${encodeURIComponent(product.category)}`} className="hover:text-primary-600 transition">
            {product.category}
          </Link>
          <FiChevronRight />
          <span className="text-gray-700 font-semibold truncate max-w-xs">{product.name}</span>
        </nav>

        {/* ════ MAIN PRODUCT SECTION ════ */}
        <div className="bg-white rounded-3xl shadow-xs border border-gray-100 overflow-hidden mb-6 sm:mb-8">
          <div className="grid grid-cols-1 lg:grid-cols-12">

            {/* ── LEFT: Product Image Gallery ── */}
            <div className="lg:col-span-6 p-4 sm:p-6 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-gray-100">
              {/* Main Image Frame with Mouse Hover Magnifier */}
              <div
                onMouseEnter={() => setIsHovered(true)}
                onMouseMove={handleMouseMove}
                onMouseLeave={() => setIsHovered(false)}
                className="relative bg-white rounded-2xl overflow-hidden flex items-center justify-center p-3 sm:p-4 border border-gray-100 min-h-[260px] sm:min-h-[400px] cursor-crosshair group select-none"
              >
                {/* Previous/Next Overlay Arrows */}
                {images.length > 1 && (
                  <>
                    <button
                      onClick={prevImage}
                      className="absolute left-2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/90 shadow-md flex items-center justify-center text-gray-700 hover:bg-[#005274] hover:text-white transition"
                    >
                      <FiChevronLeft className="text-base sm:text-lg" />
                    </button>
                    <button
                      onClick={nextImage}
                      className="absolute right-2 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/90 shadow-md flex items-center justify-center text-gray-700 hover:bg-[#005274] hover:text-white transition"
                    >
                      <FiChevronRight className="text-base sm:text-lg" />
                    </button>
                  </>
                )}

                {/* Main Preview Image with Mouse Hover Lens Zoom */}
                <div className="w-full h-full flex items-center justify-center overflow-hidden relative">
                  <img
                    src={images[activeMediaIndex]}
                    alt={product.name}
                    className="max-h-[260px] sm:max-h-[360px] w-auto object-contain transition-transform duration-100 ease-out"
                    style={{
                      transformOrigin: `${mousePos.x}% ${mousePos.y}%`,
                      transform: isHovered ? 'scale(2.4)' : 'scale(1)'
                    }}
                    onError={(e) => handleMediaError(e, images[activeMediaIndex])}
                  />
                </div>

                {/* Out of Stock Centered Image Overlay */}
                {isOutOfStock && (
                  <div className="absolute inset-0 bg-slate-900/35 backdrop-blur-[1px] flex items-center justify-center z-10 pointer-events-none">
                    <span className="bg-rose-600/95 text-white font-extrabold text-xs sm:text-sm uppercase tracking-wider px-4 py-2 rounded-xl shadow-lg border border-white/25">
                      Out of Stock
                    </span>
                  </div>
                )}

                {/* Zoom Icon Button */}
                <button
                  onClick={() => setZoomed(true)}
                  className="absolute bottom-3 right-3 z-20 p-2 bg-white/90 backdrop-blur-xs rounded-full shadow-md text-gray-600 hover:bg-[#005274] hover:text-white transition"
                  title="Zoom Image"
                >
                  <FiZoomIn className="text-base" />
                </button>
              </div>

              {/* Thumbnails Gallery Managed via Admin Panel */}
              {images.length > 1 && (
                <div className="flex items-center justify-center gap-2 sm:gap-3 mt-3 sm:mt-4 overflow-x-auto no-scrollbar py-1">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveMediaIndex(idx)}
                      className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl border-2 overflow-hidden bg-white p-1 shrink-0 transition-all ${
                        activeMediaIndex === idx
                          ? 'border-[#005274] shadow-md scale-105'
                          : 'border-gray-200 hover:border-gray-300 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt={`Thumbnail ${idx + 1}`} onError={(e) => handleMediaError(e, img)} className="w-full h-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* ── RIGHT: Product Details & Actions ── */}
            <div className="lg:col-span-6 p-4 sm:p-6 lg:p-8 flex flex-col justify-between relative bg-white">
              
              <div>
                {/* Category Subtitle */}
                <p className="text-xs font-semibold text-[#005274] hover:underline cursor-pointer mb-1">
                  {product.category || 'Pro-Range DIY Project Kits'}
                </p>

                {/* Product Title */}
                <h1 className="font-display font-bold text-lg sm:text-2xl text-gray-900 leading-snug mb-2 sm:mb-3">
                  {product.name}
                </h1>

                {/* Price Display */}
                <div className="mb-3">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="font-bold text-xl sm:text-2xl text-[#005274]">
                      ₹{Number(displayPrice).toLocaleString('en-IN')}.00
                    </span>
                    <span className="text-xs text-gray-500 font-medium">(Incl. GST)</span>
                    {displayOldPrice && displayOldPrice > displayPrice && (
                      <span className="text-gray-400 text-xs sm:text-sm line-through ml-1 sm:ml-2">
                        ₹{Number(displayOldPrice).toLocaleString('en-IN')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Desktop-only Info Block (Hidden on mobile) */}
                <div className="hidden sm:block">
                  {/* Availability */}
                  <p className="text-xs text-gray-700 font-medium mb-1">
                    Availability:{' '}
                    {isOutOfStock ? (
                      <span className="text-red-600 font-bold">Out of Stock</span>
                    ) : maxStock <= 10 ? (
                      <span className="text-amber-600 font-bold">⚡ Limited Stock (Only {maxStock} left)</span>
                    ) : (
                      <span className="text-emerald-600 font-bold">In Stock ({maxStock} units available)</span>
                    )}
                  </p>

                  {/* Bulk Orders Note */}
                  <p className="text-xs text-gray-600 font-medium mb-3 sm:mb-4">
                    For bulk orders or B2B inquiries, email us: <a href="mailto:componentsdukan@gmail.com" className="text-[#005274] font-bold underline">componentsdukan@gmail.com</a>
                  </p>

                  {/* Product Specifications List */}
                  <div className="mb-4 sm:mb-5 space-y-1.5 text-xs text-gray-700 bg-gray-50/60 p-3 sm:p-4 rounded-2xl border border-gray-100">
                    {product.specs && Object.keys(product.specs).length > 0 ? (
                      Object.entries(product.specs).slice(0, 8).map(([key, val], idx) => (
                        <p key={idx} className="font-medium">
                          <strong className="text-gray-900 font-bold">{idx + 1}. {key}:</strong> {val}
                        </p>
                      ))
                    ) : (
                      <>
                        <p className="font-medium"><strong className="text-gray-900 font-bold">1. Operating Voltage:</strong> 3.3V - 5V DC</p>
                        <p className="font-medium"><strong className="text-gray-900 font-bold">2. Output Type:</strong> Digital / Analog Output</p>
                        <p className="font-medium"><strong className="text-gray-900 font-bold">3. Detection Range:</strong> 2cm – 30cm (Adjustable)</p>
                        <p className="font-medium"><strong className="text-gray-900 font-bold">4. Pinout Interface:</strong> VCC, GND, OUT</p>
                      </>
                    )}
                  </div>

                  {/* MPN / Brand / Category Meta */}
                  <div className="mb-4 sm:mb-6 space-y-1 text-xs text-gray-600 font-medium">
                    <div className="grid grid-cols-12 gap-2">
                      <span className="col-span-4 sm:col-span-3 text-gray-800 font-bold">MPN</span>
                      <span className="col-span-1">:</span>
                      <span className="col-span-7 sm:col-span-8 text-gray-600">N/A</span>
                    </div>
                    <div className="grid grid-cols-12 gap-2">
                      <span className="col-span-4 sm:col-span-3 text-gray-800 font-bold">Brand</span>
                      <span className="col-span-1">:</span>
                      <span className="col-span-7 sm:col-span-8 text-[#005274] font-bold">ComponentsDukan Pro</span>
                    </div>
                    <div className="grid grid-cols-12 gap-2">
                      <span className="col-span-4 sm:col-span-3 text-gray-800 font-bold">Category</span>
                      <span className="col-span-1">:</span>
                      <span className="col-span-7 sm:col-span-8 text-[#005274] font-bold">{product.category}</span>
                    </div>
                  </div>
                </div>

                {/* Side / Size Variants Selection (Amazon-style swatch grid) */}
                {product.sides && product.sides.length > 0 && (
                  <div className="mb-5 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs sm:text-sm">
                      <span className="text-gray-600 font-semibold">
                        {product.sideLabel || 'Select Side / Size Option'}:
                      </span>
                      <span className="font-bold text-gray-900">
                        {activeSide?.name}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                      {product.sides.map((sideItem, idx) => {
                        const isSelected = selectedSideIndex === idx;
                        const variantRawImg = sideItem.image || product.image;
                        const hasOldPrice = sideItem.oldPrice && Number(sideItem.oldPrice) > Number(sideItem.price);
                        const sideOutOfStock = sideItem.stockQty !== undefined && Number(sideItem.stockQty) <= 0;

                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setSelectedSideIndex(idx);
                              if (sideItem.image) {
                                const resolvedSideImg = getMediaUrl(sideItem.image);
                                const targetIdx = images.indexOf(resolvedSideImg);
                                if (targetIdx !== -1) setActiveMediaIndex(targetIdx);
                              }
                            }}
                            className={`flex flex-col rounded-xl overflow-hidden text-left transition-all bg-white ${
                              isSelected
                                ? 'border-2 border-[#005274] ring-2 ring-[#005274]/15 shadow-sm'
                                : 'border border-gray-200 hover:border-[#005274]/60 hover:shadow-xs'
                            }`}
                          >
                            <div className="w-full h-16 bg-white border-b border-gray-100 flex items-center justify-center p-1.5 overflow-hidden">
                              <img
                                src={getMediaUrl(variantRawImg) || '/favicon.svg'}
                                alt={sideItem.name}
                                onError={(e) => handleMediaError(e, variantRawImg)}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="p-1.5 w-full space-y-0.5">
                              <p className={`text-[11px] font-bold leading-tight line-clamp-1 ${isSelected ? 'text-[#005274]' : 'text-gray-900'}`}>
                                {sideItem.name}
                              </p>
                              <p className="text-xs font-extrabold text-gray-900 leading-tight">
                                ₹{Number(sideItem.price).toLocaleString('en-IN')}
                              </p>
                              {hasOldPrice && (
                                <p className="text-[10px] text-gray-400 line-through leading-tight">
                                  ₹{Number(sideItem.oldPrice).toLocaleString('en-IN')}
                                </p>
                              )}
                              {sideOutOfStock && (
                                <span className="inline-block text-[9px] font-bold text-rose-600 leading-tight">
                                  Out of stock
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Bottom Action Controls Row */}
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-2">
                  {/* Stepper `- [1] +` */}
                  <div className="flex items-center border border-gray-300 rounded-xl px-2.5 py-1 bg-white shrink-0 justify-between">
                    <button
                      type="button"
                      onClick={() => { setQtyError(''); setQuantity(q => Math.max(1, (Number(q) || 1) - 1)); }}
                      className="text-gray-500 hover:text-gray-900 font-bold px-1.5 py-1 text-sm cursor-pointer select-none"
                    >
                      <FiMinus className="text-xs" />
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={quantity}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, '');
                        if (val === '') {
                          setQuantity('');
                          setQtyError('');
                          return;
                        }
                        const num = parseInt(val, 10);
                        if (num > maxStock) {
                          setQuantity(maxStock);
                          setQtyError(`Only ${maxStock} units available in stock! Cannot select ${num} units.`);
                          window.dispatchEvent(new CustomEvent('showToast', {
                            detail: { type: 'error', message: `Only ${maxStock} units available in stock!` }
                          }));
                        } else {
                          setQuantity(num);
                          setQtyError('');
                        }
                      }}
                      onBlur={() => {
                        if (!quantity || Number(quantity) < 1) {
                          setQuantity(1);
                        }
                      }}
                      className="w-8 text-center font-extrabold text-gray-900 text-sm focus:outline-none bg-transparent"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (Number(quantity) >= maxStock) {
                          setQtyError(`Only ${maxStock} units available in stock.`);
                          window.dispatchEvent(new CustomEvent('showToast', {
                            detail: { type: 'error', message: `Only ${maxStock} units available in stock!` }
                          }));
                          return;
                        }
                        setQtyError('');
                        setQuantity(q => Math.max(1, (Number(q) || 0) + 1));
                      }}
                      className="text-gray-500 hover:text-gray-900 font-bold px-1.5 py-1 text-sm cursor-pointer select-none"
                    >
                      <FiPlus className="text-xs" />
                    </button>
                  </div>

                  {/* Wishlist Heart Button */}
                  <button
                    onClick={() => dispatch(toggleWishlist(product))}
                    className={`p-2.5 sm:p-3 rounded-xl border transition-all ${
                      isWishlisted ? 'bg-rose-50 border-rose-200 text-rose-500' : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-50'
                    }`}
                    title={isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
                  >
                    <FiHeart className={`text-base ${isWishlisted ? 'fill-rose-500' : ''}`} />
                  </button>

                  {/* Compare Button */}
                  <button
                    onClick={() => window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'success', message: 'Product added to comparison list!' } }))}
                    className="p-2.5 sm:p-3 rounded-xl border border-gray-300 bg-white text-gray-600 hover:bg-gray-50 transition"
                    title="Compare Product"
                  >
                    <FiRefreshCw className="text-base" />
                  </button>

                  {isOutOfStock ? (
                    <button
                      type="button"
                      disabled={notifySubmitting}
                      onClick={() => requestNotify(product)}
                      className={`flex-1 min-w-[160px] py-2.5 sm:py-3 px-4 font-bold rounded-xl text-center text-xs sm:text-sm transition active:scale-95 cursor-pointer flex items-center justify-center gap-2 shadow-xs ${
                        isNotifySubscribed
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                          : 'bg-amber-500 hover:bg-amber-600 text-white'
                      }`}
                    >
                      {isNotifySubscribed ? <FiCheck className="text-sm" /> : <FiBell className="text-sm" />}
                      <span>{isNotifySubscribed ? 'Notified ✓' : notifySubmitting ? 'Saving...' : 'Notify Me When Restocked'}</span>
                    </button>
                  ) : (
                    <>
                      {/* Add to Cart Button */}
                      <button
                        onClick={handleAddToCart}
                        className="flex-1 min-w-[120px] py-2.5 sm:py-3 px-4 bg-sky-50 hover:bg-sky-100 text-[#005274] border border-sky-100 font-bold rounded-xl text-center text-xs sm:text-sm transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                      >
                        <FiShoppingCart className="text-sm" />
                        {addedToCart ? 'Added ✓' : 'Add to Cart'}
                      </button>

                      {/* Buy Now Button */}
                      <button
                        onClick={handleBuyNow}
                        className="flex-1 min-w-[120px] py-2.5 sm:py-3 px-4 bg-[#005274] hover:bg-[#00415c] text-white font-bold rounded-xl text-center text-xs sm:text-sm transition active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                      >
                        Buy Now
                      </button>
                    </>
                  )}
                </div>

                {qtyError && (
                  <p className="mt-3 text-xs font-semibold text-rose-600 bg-rose-50 px-3 py-1.5 rounded-lg border border-rose-100">
                    {qtyError}
                  </p>
                )}
              </div>

            </div>
          </div>
        </div>

        {/* ════ SPECIFICATIONS & TABS SECTION ════ */}
        <div className="bg-white rounded-3xl shadow-xs border border-gray-100 overflow-hidden mb-10">
          <div className="flex border-b border-gray-100 overflow-x-auto no-scrollbar">
            {['description', 'specs', 'features', 'warranty'].map(t => (
              <button
                key={t}
                onClick={() => setActiveTab(t)}
                className={`px-6 py-4 text-xs font-extrabold uppercase tracking-wider whitespace-nowrap transition border-b-2 -mb-px ${
                  activeTab === t ? 'border-primary-600 text-primary-600 bg-primary-50/40' : 'border-transparent text-gray-500 hover:text-gray-800'
                }`}
              >
                {t === 'specs' ? 'Specifications' : t}
              </button>
            ))}
          </div>

          <div className="p-6 sm:p-8">
            {activeTab === 'description' && (
              <div className="max-w-3xl space-y-4 text-sm text-gray-700 leading-relaxed">
                <p>{product.description || 'No description available.'}</p>
                <p>All items sold on ComponentsDukan are tested for quality before dispatch. Includes standard pins and manufacturer headers.</p>
              </div>
            )}

            {activeTab === 'specs' && (
              <div className="max-w-2xl border border-gray-100 rounded-2xl overflow-hidden divide-y divide-gray-100 text-xs">
                {product.specs && Object.keys(product.specs).length > 0 ? (
                  Object.entries(product.specs).map(([k, v]) => (
                    <div key={k} className="flex px-4 py-3 bg-white odd:bg-gray-50">
                      <span className="w-40 font-bold text-gray-700 shrink-0">{k}</span>
                      <span className="text-gray-600">{v}</span>
                    </div>
                  ))
                ) : (
                  <p className="p-4 text-gray-400 italic">Standard IoT component specs apply.</p>
                )}
              </div>
            )}

            {activeTab === 'features' && (
              <ul className="space-y-2.5 text-xs font-semibold text-gray-700 max-w-xl">
                {product.features && product.features.length > 0 ? (
                  product.features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2 bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100/60">
                      <span className="text-emerald-600 font-bold shrink-0">✓</span>
                      <span className="text-gray-800 font-medium">{feat}</span>
                    </li>
                  ))
                ) : (
                  <>
                    <li className="flex items-center gap-2">✓ High efficiency power regulation</li>
                    <li className="flex items-center gap-2">✓ ESD &amp; Surge protected I/O pins</li>
                    <li className="flex items-center gap-2">✓ Breadboard-friendly pinout pitch</li>
                    <li className="flex items-center gap-2">✓ Arduino &amp; PlatformIO library support</li>
                  </>
                )}
              </ul>
            )}

            {activeTab === 'warranty' && (
              <div className="text-xs text-gray-600 max-w-xl space-y-2">
                <p><strong>Warranty Period:</strong> {product.warranty || '6 Months Manufacturer Defect Warranty'}</p>
                <p>Covers technical hardware failures. Does not cover physical damage or overvoltage burn.</p>
              </div>
            )}
          </div>
        </div>

        {/* ════ SLIDERS ════ */}
        {relatedProducts.length > 0 && (
          <ProductSlider
            title="Similar Products"
            subtitle="Explore other components in this category"
            products={relatedProducts}
            category={product.category}
          />
        )}

        {frequentlyBought.length > 0 && (
          <ProductSlider
            title="Frequently Bought Together"
            subtitle="Makers usually pair these components together"
            products={frequentlyBought}
            viewAllLink="/products"
          />
        )}

        {recentlyViewed.length > 0 && (
          <ProductSlider
            title="Recently Viewed"
            subtitle="Products you inspected recently"
            products={recentlyViewed}
            viewAllLink="/products"
          />
        )}
      </div>

      {/* ════ STICKY MOBILE BOTTOM BAR ════ */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-gray-200 px-3 py-2.5 z-40 flex items-center gap-2.5 shadow-lg">
        {isOutOfStock ? (
          <button
            type="button"
            disabled={notifySubmitting}
            onClick={() => requestNotify(product)}
            className={`flex-1 py-3 font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 ${
              isNotifySubscribed
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-500 hover:bg-amber-600 text-white active:scale-98'
            }`}
          >
            {isNotifySubscribed ? <FiCheck className="text-sm shrink-0" /> : <FiBell className="text-sm shrink-0" />}
            <span>{isNotifySubscribed ? 'Notified ✓' : notifySubmitting ? 'Saving...' : 'Notify Me'}</span>
          </button>
        ) : (
          <>
            <button
              onClick={handleAddToCart}
              className="flex-1 py-3 bg-primary-600 hover:bg-primary-700 active:scale-98 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5"
            >
              <FiShoppingCart className="text-sm shrink-0" />
              <span>{addedToCart ? 'Added ✓' : 'Add to Cart'}</span>
            </button>

            <button
              onClick={handleBuyNow}
              className="flex-1 py-3 bg-secondary hover:bg-slate-900 active:scale-98 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-1"
            >
              <span>{`Buy at ₹${displayPrice ? displayPrice.toLocaleString('en-IN') : product.price}`}</span>
            </button>
          </>
        )}
      </div>

      {/* Image Zoom Modal */}
      <AnimatePresence>
        {zoomed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomed(false)}
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
          >
            <img
              src={images[activeMediaIndex]}
              alt={product.name}
              className="max-h-[85vh] max-w-full object-contain rounded-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
