import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion } from 'framer-motion';
import { FiHeart, FiMinus, FiPlus, FiBell, FiCheck } from 'react-icons/fi';
import { addToCart, updateQuantity, openDrawer, getCartItemKey } from '../../store/cartSlice';
import { toggleWishlist, selectIsWishlisted } from '../../store/wishlistSlice';
import { getMediaUrl, handleMediaError } from '../../lib/api';
import { getProductPath } from '../../utils/productUrl';
import { getEffectiveProductDisplay } from '../../utils/searchMatch';
import { useRestockSubscription } from '../../lib/restockNotifications';

export default function ProductCard({ product }) {
  const dispatch = useDispatch();
  const prodId = String(product._id || product.id);
  const productUrl = getProductPath(product);
  const isWishlisted = useSelector(selectIsWishlisted(prodId));
  const { activeSide, activeSubVariant, activePack, price: unitPrice, oldPrice: unitOldPrice, image: displayImage, stockQty: effectiveStockQty } = getEffectiveProductDisplay(product);
  const packLabelText = activePack ? (activePack.label || `Pack of ${activePack.packQty}`) : '';
  const targetCartKey = getCartItemKey({
    _id: prodId,
    side: activeSide?.name,
    subVariant: activeSubVariant?.name,
    pack: packLabelText,
  });
  const cartItems = useSelector(state => state.cart.items);
  const existingInCart = cartItems.find(i => (i.cartKey || getCartItemKey(i)) === targetCartKey);

  const [quantity, setQuantity] = useState(existingInCart ? existingInCart.quantity : 1);
  const [addedToCart, setAddedToCart] = useState(false);

  useEffect(() => {
    if (existingInCart) {
      setQuantity(existingInCart.quantity);
    }
  }, [existingInCart]);

  const maxStock = effectiveStockQty !== undefined ? effectiveStockQty : (product.stock === 'Out of Stock' ? 0 : 9999);
  const isOutOfStock = product.stock === 'Out of Stock' || maxStock <= 0;
  const { subscribed: isNotifySubscribed, submitting: notifySubmitting, requestNotify } = useRestockSubscription(prodId, isOutOfStock);

  const sku = product.sku || (product._id ? `DIS-${product._id.slice(-6).toUpperCase()}` : 'DIS-TFT28');
  
  const currentPrice = Number(unitPrice) * quantity;
  const currentOldPrice = unitOldPrice && unitOldPrice > unitPrice ? Number(unitOldPrice) * quantity : null;
  const formattedPrice = currentPrice.toLocaleString('en-IN');
  const formattedOldPrice = currentOldPrice ? currentOldPrice.toLocaleString('en-IN') : null;

  const badgeText = product.badge || (product.isBestOffer ? 'BESTSELLER' : product.isNew ? 'NEW' : 'BESTSELLER');

  const handleQtyChange = (newQty) => {
    if (isOutOfStock) return;
    if (newQty > maxStock) {
      window.dispatchEvent(new CustomEvent('showToast', {
        detail: { type: 'error', message: `Only ${maxStock} units available in stock!` }
      }));
      setQuantity(maxStock);
      return;
    }
    const qty = Math.max(1, newQty);
    setQuantity(qty);
  };

  const handleAddToCartDirect = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isOutOfStock) return;

    if (existingInCart) {
      dispatch(updateQuantity({ id: existingInCart.cartKey || prodId, cartKey: existingInCart.cartKey, quantity: quantity }));
      setAddedToCart(true);
      setTimeout(() => setAddedToCart(false), 1500);
      dispatch(openDrawer());
      window.dispatchEvent(new CustomEvent('showToast', {
        detail: { type: 'success', message: `Updated '${product.name}' quantity in cart to ${quantity}.` }
      }));
    } else {
      const variantParts = [activeSide?.name, activeSubVariant?.name, packLabelText].filter(Boolean);
      dispatch(addToCart({
        ...product,
        name: variantParts.length > 0 ? `${product.name} (${variantParts.join(' · ')})` : product.name,
        side: activeSide?.name,
        subVariant: activeSubVariant?.name,
        pack: packLabelText || undefined,
        price: unitPrice,
        oldPrice: unitOldPrice,
        image: displayImage,
        stockQty: maxStock,
        quantity: quantity
      }));
      setAddedToCart(true);
      setTimeout(() => setAddedToCart(false), 1500);
      dispatch(openDrawer());
      window.dispatchEvent(new CustomEvent('showToast', {
        detail: { type: 'success', message: `Added '${product.name}' to cart (Quantity: ${quantity}).` }
      }));
    }
  };

  const handleWishlist = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const profile = localStorage.getItem('user_profile');
    if (!profile) {
      window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'error', message: 'Please login first to manage your wishlist.' } }));
      window.dispatchEvent(new CustomEvent('openAuthModal', { detail: { tab: 'login' } }));
      return;
    }
    dispatch(toggleWishlist(product));
  };

  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2 }}
      className="bg-white p-2.5 sm:p-4 flex flex-col justify-between h-full rounded-2xl relative group transition-all duration-300 w-full"
    >
      <div>
        {/* ── TOP SECTION: MINT GREEN IMAGE CONTAINER WITH FLOATING WISHLIST BUTTON ── */}
        <div className="relative w-full aspect-square bg-[#EAF2EC] rounded-2xl flex items-center justify-center p-0 mb-2 sm:mb-3 overflow-hidden">
          {/* Wishlist Floating White Circle Button */}
          <button
            onClick={handleWishlist}
            title="Wishlist"
            aria-label="Wishlist"
            className="absolute top-2 right-2 z-20 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white flex items-center justify-center shadow-xs hover:scale-110 active:scale-95 transition-transform"
          >
            <FiHeart className={`text-xs sm:text-sm ${isWishlisted ? 'fill-rose-500 text-rose-500' : 'fill-black text-black'}`} />
          </button>

          {/* Product Image */}
          <Link to={productUrl} className="w-full h-full flex items-center justify-center">
            <img
              src={getMediaUrl(displayImage) || '/favicon.svg'}
              alt={product.name}
              loading="lazy"
              className="w-full h-full object-cover"
              onError={(e) => handleMediaError(e, displayImage)}
            />
          </Link>

          {/* Out of Stock Centered Image Overlay */}
          {isOutOfStock && (
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center z-10 pointer-events-none px-2">
              <span className="bg-rose-600/95 text-white font-extrabold text-[10px] sm:text-xs uppercase tracking-wider px-2.5 sm:px-3 py-1.5 rounded-lg shadow-md border border-white/20 text-center">
                Out of Stock
              </span>
            </div>
          )}
        </div>

        {/* ── BESTSELLER / BADGE TAG ── */}
        <div className="mb-1">
          <span className="bg-[#FCEBE8] text-[#C85A65] text-[8px] min-[380px]:text-[9px] font-extrabold px-1.5 sm:px-2 py-0.5 rounded-md uppercase tracking-wider inline-block">
            {badgeText}
          </span>
        </div>

        {/* ── PRODUCT TITLE ── */}
        <Link to={productUrl}>
          <h3 className="font-bold text-gray-900 text-[11px] sm:text-sm line-clamp-2 leading-tight sm:leading-snug hover:text-primary-600 transition-colors mb-1 min-h-[2rem]">
            {product.name}
          </h3>
        </Link>

        {/* ── SKU & CATEGORY MONOSPACE LINE ── */}
        <div className="flex items-center justify-between text-[8px] sm:text-[10px] text-gray-400 font-mono mb-2 gap-1">
          <span className="truncate max-w-[50%]">{product.brand || 'ComponentsDukan'}</span>
          <span className="truncate max-w-[50%] text-right">{product.category || product.subcategory || 'Displays'}</span>
        </div>
      </div>

      {/* ── BOTTOM SECTION: STEPPER, PRICE & FULL-WIDTH ADD TO CART BUTTON ── */}
      <div className="mt-auto space-y-2">
        {/* Quantity Stepper & Price Line */}
        <div className="flex items-center justify-between gap-1 flex-wrap">
          {/* Quantity Stepper Pill */}
          <div className="flex items-center bg-[#FAF6F0] rounded-lg px-1 sm:px-1.5 py-0.5 border border-[#F3EFEA] shrink-0">
            <button
              type="button"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleQtyChange(quantity - 1); }}
              disabled={isOutOfStock || quantity <= 1}
              className="w-4 h-4 rounded-md flex items-center justify-center text-gray-700 hover:bg-white active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed font-bold text-[8px] min-[380px]:text-[9px] transition-all"
              title="Decrease Quantity"
            >
              <FiMinus />
            </button>
            <input
              type="number"
              min="1"
              max={maxStock}
              value={quantity}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
              onChange={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const val = Math.max(1, Number(e.target.value) || 1);
                handleQtyChange(val);
              }}
              className="w-5 sm:w-6 text-center text-[9px] sm:text-[10px] font-mono font-bold bg-transparent text-gray-900 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            />
            <button
              type="button"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleQtyChange(quantity + 1); }}
              disabled={isOutOfStock || quantity >= maxStock}
              className="w-4 h-4 rounded-md flex items-center justify-center text-gray-700 hover:bg-white active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed font-bold text-[8px] min-[380px]:text-[9px] transition-all"
              title="Increase Quantity"
            >
              <FiPlus />
            </button>
          </div>

          {/* Price Display */}
          <div className="flex items-baseline gap-1 shrink-0 ml-auto">
            {formattedOldPrice && (
              <span className="text-gray-400 text-[8px] sm:text-[10px] line-through font-mono">
                ₹{formattedOldPrice}
              </span>
            )}
            <span className="font-extrabold text-[#005274] text-[11px] sm:text-sm md:text-base">
              ₹{formattedPrice}
            </span>
          </div>
        </div>

        {/* Full-Width Add to Cart or Notify Me Button */}
        {isOutOfStock ? (
          <button
            type="button"
            disabled={notifySubmitting}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              requestNotify(product);
            }}
            className={`w-full py-1.5 sm:py-2 px-2 sm:px-3 rounded-lg font-bold text-[10px] sm:text-xs transition-all duration-200 active:scale-98 shadow-xs flex items-center justify-center gap-1.5 ${
              isNotifySubscribed
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                : 'bg-amber-500 hover:bg-amber-600 text-white'
            }`}
          >
            {isNotifySubscribed ? (
              <>
                <FiCheck className="text-xs shrink-0" />
                <span>Notified</span>
              </>
            ) : (
              <>
                <FiBell className="text-xs shrink-0" />
                <span>{notifySubmitting ? 'Saving...' : 'Notify'}</span>
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleAddToCartDirect}
            className={`w-full py-1.5 sm:py-2 px-2 sm:px-3 rounded-lg font-bold text-[10px] sm:text-xs transition-all duration-200 active:scale-98 shadow-xs flex items-center justify-center ${
              addedToCart
                ? 'bg-emerald-600 text-white'
                : 'bg-[#005274] hover:bg-[#00415c] text-white'
            }`}
          >
            {addedToCart ? 'Added ✓' : 'Add to cart'}
          </button>
        )}
      </div>
    </motion.div>
  );
}
