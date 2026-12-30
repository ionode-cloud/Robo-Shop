import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiShoppingCart, FiHeart, FiShare2, FiCheck,
  FiMinus, FiPlus, FiTruck, FiShield, FiRefreshCw,
  FiChevronRight, FiChevronLeft, FiChevronDown, FiMail, FiZoomIn, FiMapPin, FiClock, FiHelpCircle, FiThumbsUp, FiBell,
  FiX, FiCopy, FiExternalLink
} from 'react-icons/fi';
import { addToCart, openDrawer } from '../store/cartSlice';
import { toggleWishlist, selectIsWishlisted } from '../store/wishlistSlice';
import ProductCard from '../components/ui/ProductCard';
import ProductSlider from '../components/ui/ProductSlider';
import RoboLoader from '../components/ui/RoboLoader';
import api, { getMediaUrl, handleMediaError } from '../lib/api';
import { getSocket } from '../lib/socket';
import { addRecentlyViewed, getRecentlyViewed, removeRecentlyViewed, syncRecentlyViewed } from '../lib/recentlyViewed';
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
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [sharingViaApp, setSharingViaApp] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });

  const handleMouseMove = (e) => {
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - left) / width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - top) / height) * 100));
    setMousePos({ x, y });
  };

  // Quantity & Validation & Side/Sub-Variant/Pack selection
  const [quantity, setQuantity] = useState(1);
  const [selectedSideIndex, setSelectedSideIndex] = useState(0);
  const [selectedSubVariantIndex, setSelectedSubVariantIndex] = useState(0);
  const [selectedPackIndex, setSelectedPackIndex] = useState(0);
  const [openDropdown, setOpenDropdown] = useState(null);
  const dropdownGroupRef = useRef(null);
  const [qtyError, setQtyError] = useState('');

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (dropdownGroupRef.current && !dropdownGroupRef.current.contains(event.target)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);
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
  const hookActiveSubVariants = Array.isArray(hookActiveSide?.subVariants) ? hookActiveSide.subVariants : [];
  const hookActiveSubVariant = hookActiveSubVariants.length > 0
    ? (hookActiveSubVariants[selectedSubVariantIndex] || hookActiveSubVariants[0])
    : null;
  const hookActivePacks =
    hookActiveSubVariant && Array.isArray(hookActiveSubVariant.packs) && hookActiveSubVariant.packs.length > 0
      ? hookActiveSubVariant.packs
      : hookActiveSide && Array.isArray(hookActiveSide.packs) && hookActiveSide.packs.length > 0
        ? hookActiveSide.packs
        : (product?.packs || []);
  const hookActivePack = hookActivePacks.length > 0 ? (hookActivePacks[selectedPackIndex] || hookActivePacks[0]) : null;
  const hookMaxStock = hookActivePack && hookActivePack.stockQty !== undefined
    ? Number(hookActivePack.stockQty)
    : hookActiveSubVariant && hookActiveSubVariant.stockQty !== undefined
      ? Number(hookActiveSubVariant.stockQty)
      : hookActiveSide && hookActiveSide.stockQty !== undefined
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
          setSelectedSubVariantIndex(0);
          setSelectedPackIndex(0);
          setOpenDropdown(null);
          setActiveMediaIndex(0);

          if (prod.slug && id !== prod.slug) {
            const variantSuffix = requestedVariant ? `?variant=${encodeURIComponent(requestedVariant)}` : '';
            navigate(`${getProductPath(prod)}${variantSuffix}`, { replace: true });
          }

          // Track in recently viewed (remove if product was deleted/deactivated)
          if (prod.isActive === false) {
            removeRecentlyViewed(prod._id || prod.id);
          } else {
            addRecentlyViewed(prod);
          }
          const currentId = String(prod._id || prod.id);
          setRecentlyViewed(getRecentlyViewed().filter(p => String(p._id || p.id) !== currentId));
          syncRecentlyViewed().then((fresh) => {
            if (Array.isArray(fresh)) {
              setRecentlyViewed(fresh.filter(p => String(p._id || p.id) !== currentId));
            }
          });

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
    const socket = getSocket();
    const handleProductsUpdate = (payload) => {
      const currentId = String(product?._id || product?.id || '');
      if (payload?.action === 'delete' && payload?.productId) {
        const updated = removeRecentlyViewed(payload.productId);
        setRecentlyViewed(updated.filter((p) => String(p._id || p.id) !== currentId));
        return;
      }
      syncRecentlyViewed(true).then((fresh) => {
        if (Array.isArray(fresh)) {
          setRecentlyViewed(fresh.filter((p) => String(p._id || p.id) !== currentId));
        }
      });
    };
    socket.on('products_update', handleProductsUpdate);
    return () => {
      socket.off('products_update', handleProductsUpdate);
    };
  }, [product?._id, product?.id]);

  useEffect(() => {
    if (!product) return;

    const sides = Array.isArray(product.sides) ? product.sides : [];
    const sideImages = sides.flatMap((s) => [
      s?.image,
      ...(Array.isArray(s?.images) ? s.images : []),
      ...(Array.isArray(s?.subVariants)
        ? s.subVariants.flatMap((sv) => [sv?.image, ...(Array.isArray(sv?.images) ? sv.images : [])])
        : []),
    ]).filter(Boolean);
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
    const sideImg = sides[targetIdx]?.images?.[0] || sides[targetIdx]?.image;
    if (sideImg) {
      const foundImgIdx = galleryList.indexOf(getMediaUrl(sideImg));
      if (foundImgIdx !== -1) {
        setActiveMediaIndex(foundImgIdx);
        return;
      }
    }
    setActiveMediaIndex(0);
  }, [product, requestedVariant]);

  // Keep dynamic Open Graph & Twitter preview tags synced for shared links (1st Image -> Details -> Link)
  useEffect(() => {
    if (!product) return undefined;

    const sides = Array.isArray(product.sides) ? product.sides : [];
    const currentSide = sides.length > 0 ? (sides[selectedSideIndex] || sides[0]) : null;
    const subVariants = Array.isArray(currentSide?.subVariants) ? currentSide.subVariants : [];
    const currentSub = subVariants.length > 0 ? (subVariants[selectedSubVariantIndex] || subVariants[0]) : null;
    const packs =
      currentSub && Array.isArray(currentSub.packs) && currentSub.packs.length > 0
        ? currentSub.packs
        : currentSide && Array.isArray(currentSide.packs) && currentSide.packs.length > 0
          ? currentSide.packs
          : (product.packs || []);
    const currentPack = packs.length > 0 ? (packs[selectedPackIndex] || packs[0]) : null;

    const metaPrice = currentPack
      ? Number(currentPack.price)
      : currentSub
        ? Number(currentSub.price)
        : currentSide
          ? Number(currentSide.price)
          : Number(product.price || 0);
    const metaOldPrice = currentPack
      ? (currentPack.oldPrice ? Number(currentPack.oldPrice) : null)
      : currentSub
        ? (currentSub.oldPrice ? Number(currentSub.oldPrice) : null)
        : currentSide
          ? (currentSide.oldPrice ? Number(currentSide.oldPrice) : null)
          : (product.oldPrice ? Number(product.oldPrice) : null);

    const rawImg =
      currentSub?.images?.[0] ||
      currentSub?.image ||
      currentSide?.images?.[0] ||
      currentSide?.image ||
      product.image ||
      '/images/componentsdukan-icon.png';
    const resolvedImg = getMediaUrl(rawImg);
    const absImg = /^https?:\/\//i.test(resolvedImg)
      ? resolvedImg
      : `${window.location.origin}${resolvedImg.startsWith('/') ? '' : '/'}${resolvedImg}`;

    const canonicalUrl = `${window.location.origin}${getProductPath(product)}`;
    const priceLabel = metaOldPrice && metaOldPrice > metaPrice
      ? `₹${metaPrice.toLocaleString('en-IN')} (MRP ₹${metaOldPrice.toLocaleString('en-IN')})`
      : `₹${metaPrice.toLocaleString('en-IN')}`;
    const metaTitle = `${product.name} - ${priceLabel} | ComponentsDukan`;
    const metaDesc = [
      `Price: ${priceLabel}`,
      `Brand: ${product.brand?.trim() || 'ComponentsDukan Pro'}`,
      `Category: ${product.category || 'Components'}`,
      `MPN: ${product.mpn?.trim() || 'N/A'}`,
      String(currentSub?.description || currentSide?.description || product.description || '').replace(/\s+/g, ' ').trim().slice(0, 140),
    ].filter(Boolean).join(' | ');

    const prevTitle = document.title;
    document.title = metaTitle;

    const setMetaTag = (attrName, attrValue, content) => {
      let tag = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attrName, attrValue);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    };

    setMetaTag('property', 'og:type', 'product');
    setMetaTag('property', 'og:image', absImg);
    setMetaTag('property', 'og:image:alt', product.name);
    setMetaTag('property', 'og:title', metaTitle);
    setMetaTag('property', 'og:description', metaDesc);
    setMetaTag('property', 'og:url', canonicalUrl);
    setMetaTag('name', 'twitter:card', 'summary_large_image');
    setMetaTag('name', 'twitter:image', absImg);
    setMetaTag('name', 'twitter:title', metaTitle);
    setMetaTag('name', 'twitter:description', metaDesc);

    return () => {
      document.title = prevTitle || 'ComponentsDukan';
    };
  }, [product, selectedSideIndex, selectedSubVariantIndex, selectedPackIndex]);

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

  const sideImages = (product.sides || [])
    .flatMap((s) => [
      s?.image,
      ...(Array.isArray(s?.images) ? s.images : []),
      ...(Array.isArray(s?.subVariants)
        ? s.subVariants.flatMap((sv) => [sv?.image, ...(Array.isArray(sv?.images) ? sv.images : [])])
        : []),
    ])
    .filter(Boolean);
  const mergedGallery = [product.image, ...(product.gallery || []), ...sideImages].filter(Boolean);
  const nonPlaceholderImages = mergedGallery.filter((u) => u !== '/favicon.svg');
  const rawImages = Array.from(
    new Set((nonPlaceholderImages.length > 0 ? nonPlaceholderImages : mergedGallery).map(getMediaUrl))
  );
  const images = rawImages.length > 0 ? rawImages : ['/favicon.svg'];

  const activeSide = product.sides && product.sides.length > 0 ? product.sides[selectedSideIndex] : null;
  const activeSubVariants = Array.isArray(activeSide?.subVariants) ? activeSide.subVariants : [];
  const activeSubVariant = activeSubVariants.length > 0
    ? (activeSubVariants[selectedSubVariantIndex] || activeSubVariants[0])
    : null;
  const activePacks =
    activeSubVariant && Array.isArray(activeSubVariant.packs) && activeSubVariant.packs.length > 0
      ? activeSubVariant.packs
      : activeSide && Array.isArray(activeSide.packs) && activeSide.packs.length > 0
        ? activeSide.packs
        : (product.packs || []);
  const activePack = activePacks.length > 0 ? (activePacks[selectedPackIndex] || activePacks[0]) : null;
  const activePackSectionLabel =
    (activeSubVariant && Array.isArray(activeSubVariant.packs) && activeSubVariant.packs.length > 0
      ? activeSubVariant.packLabel
      : activeSide && Array.isArray(activeSide.packs) && activeSide.packs.length > 0
        ? activeSide.packLabel
        : product.packLabel) || 'Pack size';
  const activePackLabel = activePack ? (activePack.label || `Pack of ${activePack.packQty}`) : '';

  const maxStock = activePack && activePack.stockQty !== undefined
    ? Number(activePack.stockQty)
    : activeSubVariant && activeSubVariant.stockQty !== undefined
      ? Number(activeSubVariant.stockQty)
      : activeSide && activeSide.stockQty !== undefined
        ? Number(activeSide.stockQty)
        : (product.stockQty !== undefined ? Number(product.stockQty) : (product.stock === 'Out of Stock' ? 0 : 9999));
  const isOutOfStock = product.stock === 'Out of Stock' || maxStock <= 0;

  const displayPrice = activePack
    ? Number(activePack.price)
    : activeSubVariant
      ? Number(activeSubVariant.price)
      : activeSide
        ? Number(activeSide.price)
        : Number(product.price);
  const displayOldPrice = activePack
    ? (activePack.oldPrice ? Number(activePack.oldPrice) : null)
    : activeSubVariant
      ? (activeSubVariant.oldPrice ? Number(activeSubVariant.oldPrice) : null)
      : activeSide
        ? (activeSide.oldPrice ? Number(activeSide.oldPrice) : null)
        : (product.oldPrice ? Number(product.oldPrice) : null);

  const displayDescription = activeSubVariant?.description && String(activeSubVariant.description).trim()
    ? activeSubVariant.description
    : activeSide?.description && String(activeSide.description).trim()
      ? activeSide.description
      : product.description;
  const displaySpecs = activeSubVariant?.specs && Object.keys(activeSubVariant.specs).length > 0
    ? activeSubVariant.specs
    : activeSide?.specs && Object.keys(activeSide.specs).length > 0
      ? activeSide.specs
      : product.specs;
  const displayFeatures = Array.isArray(activeSubVariant?.features) && activeSubVariant.features.length > 0
    ? activeSubVariant.features
    : Array.isArray(activeSide?.features) && activeSide.features.length > 0
      ? activeSide.features
      : product.features;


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
    const variantTags = [activeSide?.name, activeSubVariant?.name, activePackLabel].filter(Boolean);
    const selectedVariantImg =
      activeSubVariant?.images?.[0] ||
      activeSubVariant?.image ||
      activeSide?.images?.[0] ||
      activeSide?.image;
    const itemToAdd = {
      ...product,
      image: selectedVariantImg ? selectedVariantImg : product.image,
      name: variantTags.length > 0 ? `${product.name} (${variantTags.join(' · ')})` : product.name,
      side: activeSide?.name,
      subVariant: activeSubVariant?.name,
      pack: activePackLabel || undefined,
      price: displayPrice,
      oldPrice: displayOldPrice,
      stockQty: maxStock,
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

  const buildSharePayload = () => {
    const productPath = getProductPath(product);
    const variantParam = activeSide?.name ? `?variant=${encodeURIComponent(activeSide.name)}` : '';
    const productUrl = `${window.location.origin}${productPath}${variantParam}`;
    const rawPreviewImg =
      activeSubVariant?.images?.[0] ||
      activeSubVariant?.image ||
      activeSide?.images?.[0] ||
      activeSide?.image ||
      images[0] ||
      '/images/componentsdukan-icon.png';
    const mediaUrl = getMediaUrl(rawPreviewImg);
    const imageUrl = /^https?:\/\//i.test(mediaUrl)
      ? mediaUrl
      : `${window.location.origin}${mediaUrl.startsWith('/') ? '' : '/'}${mediaUrl}`;

    const variantLine = [activeSide?.name, activeSubVariant?.name, activePackLabel]
      .filter(Boolean)
      .join(' · ');
    const discountPct =
      displayOldPrice && displayOldPrice > displayPrice
        ? Math.round(((displayOldPrice - displayPrice) / displayOldPrice) * 100)
        : 0;
    const priceText =
      displayOldPrice && displayOldPrice > displayPrice
        ? `₹${Number(displayPrice).toLocaleString('en-IN')} (MRP: ₹${Number(displayOldPrice).toLocaleString('en-IN')}${discountPct > 0 ? ` • ${discountPct}% OFF` : ''})`
        : `₹${Number(displayPrice).toLocaleString('en-IN')}`;
    const stockText = isOutOfStock
      ? 'Out of Stock'
      : maxStock <= 10
        ? `Limited Stock (${maxStock} left)`
        : `In Stock (${maxStock} available)`;
    const shortDesc = String(displayDescription || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 160);

    const detailLines = [
      `*${product.name}*${variantLine ? ` (${variantLine})` : ''}`,
      `Price: ${priceText}`,
      `Brand: ${product.brand?.trim() || 'ComponentsDukan Pro'} | Category: ${product.category || 'Components'}`,
      `MPN: ${product.mpn?.trim() || 'N/A'} | Availability: ${stockText}`,
      shortDesc || null,
    ].filter(Boolean);

    const detailsText = detailLines.join('\n');
    const fullShareText = `${detailsText}\n\nProduct Link:\n${productUrl}`;

    return {
      productUrl,
      imageUrl,
      variantLine,
      priceText,
      stockText,
      shortDesc,
      detailsText,
      fullShareText,
    };
  };

  const handleShare = () => {
    setShareModalOpen(true);
  };

  const shareViaSystemApps = async () => {
    const { productUrl, imageUrl, fullShareText } = buildSharePayload();
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      copyShareDetailsAndLink();
      return;
    }

    setSharingViaApp(true);
    try {
      let imageFile = null;
      if (typeof navigator.canShare === 'function' && imageUrl) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 3000);
          const resp = await fetch(imageUrl, { mode: 'cors', signal: controller.signal });
          clearTimeout(timer);
          if (resp.ok) {
            const blob = await resp.blob();
            if (blob && blob.type.startsWith('image/')) {
              const ext = blob.type.split('/')[1]?.split('+')[0] || 'png';
              const candidate = new File([blob], `${product.slug || 'product'}.${ext}`, { type: blob.type });
              if (navigator.canShare({ files: [candidate] })) {
                imageFile = candidate;
              }
            }
          }
        } catch {
          // Proceed cleanly with details + link if image fetch/CORS is unavailable
        }
      }

      if (imageFile) {
        await navigator.share({
          files: [imageFile],
          title: product.name,
          text: fullShareText,
        });
      } else {
        await navigator.share({
          title: product.name,
          text: fullShareText,
          url: productUrl,
        });
      }
      setShareModalOpen(false);
    } catch (err) {
      if (err?.name !== 'AbortError') {
        copyShareDetailsAndLink();
      }
    } finally {
      setSharingViaApp(false);
    }
  };

  const copyShareDetailsAndLink = async () => {
    const { fullShareText } = buildSharePayload();
    try {
      await navigator.clipboard.writeText(fullShareText);
      window.dispatchEvent(new CustomEvent('showToast', {
        detail: { type: 'success', message: 'Product details & link copied!' }
      }));
    } catch {
      // Clipboard blocked
    }
  };

  const copyShareLinkOnly = async () => {
    const { productUrl } = buildSharePayload();
    try {
      await navigator.clipboard.writeText(productUrl);
      window.dispatchEvent(new CustomEvent('showToast', {
        detail: { type: 'success', message: 'Product link copied to clipboard!' }
      }));
    } catch {
      // Clipboard blocked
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
        <div className="bg-white rounded-3xl shadow-xs border border-gray-100 mb-6 sm:mb-8">
          <div className="grid grid-cols-1 lg:grid-cols-12">

            {/* ── LEFT: Product Image Gallery ── */}
            <div className="lg:col-span-6 p-4 sm:p-6 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-gray-100 rounded-t-3xl lg:rounded-tr-none lg:rounded-l-3xl">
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
                  <div className="mb-4 sm:mb-6 space-y-1.5 text-xs text-gray-700 bg-gray-50/60 p-3 sm:p-4 rounded-2xl border border-gray-100">
                    {displaySpecs && Object.keys(displaySpecs).length > 0 ? (
                      Object.entries(displaySpecs).slice(0, 8).map(([key, val], idx) => (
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
                </div>

                {/* Side / Sub-Variant / Pack Size Dropdown Selectors in One Row */}
                {((product.sides && product.sides.length > 0 && activeSide) || activeSubVariants.length > 0 || activePacks.length > 0) && (() => {
                  const renderOptionDropdown = ({ dropdownKey, label, items, selectedIdx, onSelect, showImage = false }) => {
                    if (!items || items.length === 0) return null;
                    const safeIdx = Math.min(selectedIdx, items.length - 1);
                    const selectedItem = items[safeIdx];
                    const isOpen = openDropdown === dropdownKey;
                    const selectedHasOld = selectedItem.oldPrice && Number(selectedItem.oldPrice) > Number(selectedItem.price);
                    const selectedOut = selectedItem.stockQty !== undefined && Number(selectedItem.stockQty) <= 0;

                    return (
                      <div className="flex-1 min-w-0 space-y-1.5 relative">
                        <p className="text-[11px] font-bold text-gray-600 truncate" title={label}>
                          {label}
                        </p>

                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenDropdown(prev => (prev === dropdownKey ? null : dropdownKey))}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white text-left transition-all cursor-pointer border ${
                            isOpen
                              ? 'border-[#005274] ring-2 ring-[#005274]/20 shadow-sm'
                              : 'border-gray-300 hover:border-[#005274]/70'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {showImage && (
                              <div className="w-9 h-9 rounded-lg border border-gray-200 bg-gray-50 flex items-center justify-center p-0.5 shrink-0 overflow-hidden">
                                <img
                                  src={getMediaUrl(selectedItem.thumb) || '/favicon.svg'}
                                  alt={selectedItem.title}
                                  onError={(e) => handleMediaError(e, selectedItem.thumb)}
                                  className="w-full h-full object-contain"
                                />
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-gray-900 truncate">
                                {selectedItem.title}
                              </p>
                              <div className="flex items-baseline gap-1.5 mt-0.5 flex-wrap">
                                <span className="text-[11px] font-extrabold text-[#005274]">
                                  ₹{Number(selectedItem.price || 0).toLocaleString('en-IN')}
                                </span>
                                {selectedHasOld && (
                                  <span className="text-[10px] text-gray-400 line-through">
                                    ₹{Number(selectedItem.oldPrice).toLocaleString('en-IN')}
                                  </span>
                                )}
                                {selectedOut && (
                                  <span className="text-[9px] font-bold text-rose-600">
                                    Out of stock
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <FiChevronDown
                            className={`text-gray-500 text-base shrink-0 transition-transform duration-200 ${
                              isOpen ? 'rotate-180 text-[#005274]' : ''
                            }`}
                          />
                        </button>

                        {isOpen && (
                          <div className="absolute left-0 right-0 w-full mt-1.5 bg-white border border-gray-200 rounded-2xl shadow-2xl z-50 max-h-64 overflow-y-auto divide-y divide-gray-100 py-1">
                            {items.map((opt, idx) => {
                              const isSelected = safeIdx === idx;
                              const optHasOld = opt.oldPrice && Number(opt.oldPrice) > Number(opt.price);
                              const optOut = opt.stockQty !== undefined && Number(opt.stockQty) <= 0;

                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => {
                                    onSelect(idx, opt);
                                    setOpenDropdown(null);
                                  }}
                                  className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-left transition-colors cursor-pointer ${
                                    isSelected ? 'bg-sky-50/70' : 'hover:bg-gray-50'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    {showImage && (
                                      <div className="w-9 h-9 rounded-lg border border-gray-200 bg-white flex items-center justify-center p-0.5 shrink-0 overflow-hidden">
                                        <img
                                          src={getMediaUrl(opt.thumb) || '/favicon.svg'}
                                          alt={opt.title}
                                          onError={(e) => handleMediaError(e, opt.thumb)}
                                          className="w-full h-full object-contain"
                                        />
                                      </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <p className={`text-xs font-bold truncate ${isSelected ? 'text-[#005274]' : 'text-gray-900'}`}>
                                        {opt.title}
                                      </p>
                                      <div className="flex items-baseline gap-1.5 mt-0.5 flex-wrap">
                                        <span className="text-[11px] font-extrabold text-gray-900">
                                          ₹{Number(opt.price || 0).toLocaleString('en-IN')}
                                        </span>
                                        {optHasOld && (
                                          <span className="text-[10px] text-gray-400 line-through">
                                            ₹{Number(opt.oldPrice).toLocaleString('en-IN')}
                                          </span>
                                        )}
                                        {optOut && (
                                          <span className="text-[9px] font-bold text-rose-600">
                                            Out of stock
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  {isSelected && (
                                    <FiCheck className="text-[#005274] text-sm shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  };

                  const sideItems = (product.sides || []).map((sideItem) => ({
                    title: sideItem.name,
                    price: sideItem.price,
                    oldPrice: sideItem.oldPrice,
                    stockQty: sideItem.stockQty,
                    thumb: (sideItem.images?.[0] || sideItem.image) || product.image,
                    rawImg: sideItem.images?.[0] || sideItem.image,
                  }));

                  const subItems = activeSubVariants.map((subItem) => ({
                    title: subItem.name,
                    price: subItem.price,
                    oldPrice: subItem.oldPrice,
                    stockQty: subItem.stockQty,
                    thumb: (subItem.images?.[0] || subItem.image) || (activeSide?.images?.[0] || activeSide?.image) || product.image,
                    rawImg: subItem.images?.[0] || subItem.image,
                  }));

                  const packItems = activePacks.map((packItem) => ({
                    title: packItem.label || `Pack of ${packItem.packQty}`,
                    price: packItem.price,
                    oldPrice: packItem.oldPrice,
                    stockQty: packItem.stockQty,
                    thumb: (activeSubVariant?.images?.[0] || activeSubVariant?.image) || (activeSide?.images?.[0] || activeSide?.image) || product.image,
                  }));

                  return (
                    <div ref={dropdownGroupRef} className="mb-5 flex flex-col sm:flex-row items-stretch gap-2.5">
                      {sideItems.length > 0 && renderOptionDropdown({
                        dropdownKey: 'side',
                        label: product.sideLabel || 'Select Side / Size Option',
                        items: sideItems,
                        selectedIdx: selectedSideIndex,
                        showImage: true,
                        onSelect: (idx, opt) => {
                          setSelectedSideIndex(idx);
                          setSelectedSubVariantIndex(0);
                          setSelectedPackIndex(0);
                          setQtyError('');
                          if (opt.rawImg) {
                            const resolved = getMediaUrl(opt.rawImg);
                            const targetIdx = images.indexOf(resolved);
                            if (targetIdx !== -1) setActiveMediaIndex(targetIdx);
                          }
                        },
                      })}

                      {subItems.length > 0 && renderOptionDropdown({
                        dropdownKey: 'sub',
                        label: activeSide?.subVariantLabel || 'Select Option',
                        items: subItems,
                        selectedIdx: selectedSubVariantIndex,
                        showImage: true,
                        onSelect: (idx, opt) => {
                          setSelectedSubVariantIndex(idx);
                          setSelectedPackIndex(0);
                          setQtyError('');
                          if (opt.rawImg) {
                            const resolved = getMediaUrl(opt.rawImg);
                            const targetIdx = images.indexOf(resolved);
                            if (targetIdx !== -1) setActiveMediaIndex(targetIdx);
                          }
                        },
                      })}

                      {packItems.length > 0 && renderOptionDropdown({
                        dropdownKey: 'pack',
                        label: activePackSectionLabel,
                        items: packItems,
                        selectedIdx: selectedPackIndex,
                        showImage: true,
                        onSelect: (idx) => {
                          setSelectedPackIndex(idx);
                          setQtyError('');
                        },
                      })}
                    </div>
                  );
                })()}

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

                  {/* Share Button */}
                  <button
                    type="button"
                    onClick={handleShare}
                    className="p-2.5 sm:p-3 rounded-xl border border-gray-300 bg-white text-gray-600 hover:bg-blue-50 hover:text-[#005274] hover:border-blue-200 transition"
                    title="Share Product"
                    aria-label="Share Product"
                  >
                    <FiShare2 className="text-base" />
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
              <div className="max-w-3xl space-y-5 text-sm text-gray-700 leading-relaxed">
                <p>{displayDescription || 'No description available.'}</p>
                <p>All items sold on ComponentsDukan are tested for quality before dispatch. Includes standard pins and manufacturer headers.</p>

                {/* MPN / Brand / Category Meta */}
                <div className="max-w-md bg-gray-50/70 border border-gray-100 rounded-2xl p-4 space-y-2 text-xs text-gray-600 font-medium">
                  <div className="grid grid-cols-12 gap-2">
                    <span className="col-span-4 text-gray-800 font-bold">MPN</span>
                    <span className="col-span-1">:</span>
                    <span className="col-span-7 text-gray-600">{product.mpn?.trim() || 'N/A'}</span>
                  </div>
                  <div className="grid grid-cols-12 gap-2">
                    <span className="col-span-4 text-gray-800 font-bold">Brand</span>
                    <span className="col-span-1">:</span>
                    <span className="col-span-7 text-[#005274] font-bold">{product.brand?.trim() || 'ComponentsDukan Pro'}</span>
                  </div>
                  <div className="grid grid-cols-12 gap-2">
                    <span className="col-span-4 text-gray-800 font-bold">Category</span>
                    <span className="col-span-1">:</span>
                    <span className="col-span-7 text-[#005274] font-bold">{product.category}</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'specs' && (
              <div className="max-w-2xl border border-gray-100 rounded-2xl overflow-hidden divide-y divide-gray-100 text-xs">
                {displaySpecs && Object.keys(displaySpecs).length > 0 ? (
                  Object.entries(displaySpecs).map(([k, v]) => (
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
                {displayFeatures && displayFeatures.length > 0 ? (
                  displayFeatures.map((feat, idx) => (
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

      {/* Share Product Modal (1st Image -> 2nd Details -> 3rd Product Link) */}
      <AnimatePresence>
        {shareModalOpen && (() => {
          const {
            productUrl,
            imageUrl,
            variantLine,
            priceText,
            stockText,
            shortDesc,
            fullShareText,
          } = buildSharePayload();
          const waUrl = `https://wa.me/?text=${encodeURIComponent(fullShareText)}`;
          const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(productUrl)}&text=${encodeURIComponent(fullShareText)}`;

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShareModalOpen(false)}
              className="fixed inset-0 bg-black/55 backdrop-blur-xs z-50 flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 12 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-white rounded-2xl border border-gray-100 shadow-2xl w-full max-w-md overflow-hidden"
              >
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50/70">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-blue-50 text-[#005274] flex items-center justify-center">
                      <FiShare2 />
                    </span>
                    <div>
                      <h3 className="font-display font-bold text-sm text-gray-900">Share Product</h3>
                      <p className="text-[11px] text-gray-500">Shares image, details, and product link</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShareModalOpen(false)}
                    className="w-8 h-8 rounded-xl bg-gray-100 text-gray-500 hover:bg-gray-200 flex items-center justify-center transition-colors"
                  >
                    <FiX />
                  </button>
                </div>

                <div className="p-5 space-y-4">
                  {/* Preview Card: 1st Image -> 2nd Details -> 3rd Product Link */}
                  <div className="rounded-2xl border border-gray-200 bg-gray-50/60 overflow-hidden">
                    <div className="bg-white p-3 flex items-center justify-center border-b border-gray-100">
                      <img
                        src={imageUrl}
                        alt={product.name}
                        onError={(e) => handleMediaError(e, imageUrl)}
                        className="h-36 w-full object-contain"
                      />
                    </div>
                    <div className="p-3.5 space-y-1.5 text-xs">
                      <p className="font-bold text-gray-900 text-sm leading-snug">
                        {product.name}
                        {variantLine && <span className="text-gray-500 font-semibold"> ({variantLine})</span>}
                      </p>
                      <p className="font-extrabold text-[#005274]">{priceText}</p>
                      <p className="text-gray-600 font-medium">
                        Brand: {product.brand?.trim() || 'ComponentsDukan Pro'} • Category: {product.category || 'Components'}
                      </p>
                      <p className="text-gray-500">
                        MPN: {product.mpn?.trim() || 'N/A'} • {stockText}
                      </p>
                      {shortDesc && (
                        <p className="text-gray-500 line-clamp-2 pt-0.5">{shortDesc}</p>
                      )}
                      <div className="pt-2 border-t border-gray-200/70">
                        <p className="text-[11px] font-mono text-blue-700 truncate">{productUrl}</p>
                      </div>
                    </div>
                  </div>

                  {/* Share Actions */}
                  <div className="space-y-2.5">
                    {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                      <button
                        type="button"
                        onClick={shareViaSystemApps}
                        disabled={sharingViaApp}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#005274] hover:bg-[#00415c] text-white text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-xs disabled:opacity-60"
                      >
                        <FiShare2 className="text-sm" />
                        <span>{sharingViaApp ? 'Preparing Image & Details...' : 'Share via Any App (Image + Details + Link)'}</span>
                      </button>
                    )}

                    <div className="grid grid-cols-2 gap-2.5">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <FiExternalLink className="text-xs" />
                        <span>WhatsApp</span>
                      </a>
                      <a
                        href={tgUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <FiExternalLink className="text-xs" />
                        <span>Telegram</span>
                      </a>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={copyShareDetailsAndLink}
                        className="py-2 px-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <FiCopy className="text-xs" />
                        <span>Copy Details &amp; Link</span>
                      </button>
                      <button
                        type="button"
                        onClick={copyShareLinkOnly}
                        className="py-2 px-3 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <FiCopy className="text-xs" />
                        <span>Copy Link Only</span>
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
