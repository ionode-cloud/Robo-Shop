import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { FiBell, FiShoppingCart, FiX, FiArrowRight, FiCheckCircle } from 'react-icons/fi';
import { addToCart, openDrawer } from '../../store/cartSlice';
import { getMediaUrl } from '../../lib/api';
import { getProductPath } from '../../utils/productUrl';

export default function RestockPopup({ alerts = [], onClose }) {
  const dispatch = useDispatch();

  if (!alerts || alerts.length === 0) return null;

  const handleAddToCart = (product) => {
    if (!product) return;
    dispatch(addToCart({ ...product, quantity: 1 }));
    dispatch(openDrawer());
    window.dispatchEvent(
      new CustomEvent('showToast', {
        detail: {
          type: 'success',
          message: `Added '${product.name}' to cart.`,
        },
      })
    );
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9998] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 16 }}
          transition={{ duration: 0.22 }}
          className="bg-white rounded-3xl shadow-2xl border border-gray-100 w-full max-w-lg overflow-hidden"
        >
          {/* Header */}
          <div
            className="px-6 py-4 text-white flex items-center justify-between"
            style={{ background: 'linear-gradient(135deg, #005274 0%, #2563EB 60%, #06B6D4 100%)' }}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-xs flex items-center justify-center shrink-0">
                <FiBell className="text-lg text-white" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-cyan-100">
                  <FiCheckCircle className="text-xs" /> Restock Alert
                </span>
                <h2 className="font-display font-black text-base sm:text-lg leading-tight">
                  {alerts.length === 1 ? 'Product Back in Stock!' : `${alerts.length} Products Back in Stock!`}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close restock notification"
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
            >
              <FiX className="text-base" />
            </button>
          </div>

          {/* Body */}
          <div className="p-5 sm:p-6 max-h-[65vh] overflow-y-auto space-y-4">
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              Good news! The out-of-stock item{alerts.length > 1 ? 's' : ''} you requested notification for {alerts.length > 1 ? 'are' : 'is'} now available again.
            </p>

            <div className="space-y-3">
              {alerts.map((alert) => {
                const product = alert.product;
                if (!product) return null;
                const productUrl = getProductPath(product);
                return (
                  <div
                    key={alert._id || product._id}
                    className="flex flex-col sm:flex-row sm:items-center gap-3.5 p-3.5 rounded-2xl border border-gray-100 bg-slate-50/70"
                  >
                    <Link
                      to={productUrl}
                      onClick={onClose}
                      className="w-20 h-20 rounded-xl bg-white border border-gray-100 flex items-center justify-center p-1.5 shrink-0 mx-auto sm:mx-0 overflow-hidden"
                    >
                      <img
                        src={getMediaUrl(product.image) || '/favicon.svg'}
                        alt={product.name}
                        className="w-full h-full object-contain"
                        onError={(e) => { e.target.src = '/favicon.svg'; }}
                      />
                    </Link>

                    <div className="flex-1 min-w-0 text-center sm:text-left">
                      <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 mb-1">
                        In Stock ({product.stockQty} left)
                      </span>
                      <Link
                        to={productUrl}
                        onClick={onClose}
                        className="block font-bold text-sm text-gray-900 hover:text-primary-600 line-clamp-2 leading-snug"
                      >
                        {product.name}
                      </Link>
                      <div className="flex items-baseline justify-center sm:justify-start gap-2 mt-1">
                        <span className="font-extrabold text-[#005274] text-base">
                          ₹{Number(product.price || 0).toLocaleString('en-IN')}
                        </span>
                        {product.oldPrice && product.oldPrice > product.price && (
                          <span className="text-xs text-gray-400 line-through">
                            ₹{Number(product.oldPrice).toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex sm:flex-col gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAddToCart(product)}
                        className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-[#005274] hover:bg-[#00415c] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-all"
                      >
                        <FiShoppingCart className="text-xs" /> Add to Cart
                      </button>
                      <Link
                        to={productUrl}
                        onClick={onClose}
                        className="flex-1 sm:flex-none px-3.5 py-2 rounded-xl bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 text-xs font-bold flex items-center justify-center gap-1 transition-all"
                      >
                        View <FiArrowRight className="text-xs" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-gray-200/80 hover:bg-gray-300/80 text-gray-800 text-xs font-bold transition-colors"
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
