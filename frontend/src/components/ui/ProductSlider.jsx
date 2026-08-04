import { useRef, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiChevronLeft, FiChevronRight, FiArrowRight } from 'react-icons/fi';
import ProductCard from './ProductCard';

export default function ProductSlider({
  title,
  subtitle,
  products = [],
  viewAllLink = '/products',
  category = null,
  maxProducts = 30,
}) {
  const scrollRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  // Strictly limit products to maximum 30
  const displayProducts = products.slice(0, maxProducts);

  const checkScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
  };

  useEffect(() => {
    checkScroll();
    const el = scrollRef.current;
    if (!el) return;
    el.addEventListener('scroll', checkScroll, { passive: true });
    window.addEventListener('resize', checkScroll);
    return () => {
      el.removeEventListener('scroll', checkScroll);
      window.removeEventListener('resize', checkScroll);
    };
  }, [displayProducts]);

  const scrollByAmount = (direction) => {
    const el = scrollRef.current;
    if (!el) return;
    const scrollAmount = el.clientWidth * 0.75;
    el.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  };

  if (!products || products.length === 0) return null;

  const targetLink = category ? `/products?category=${encodeURIComponent(category)}` : viewAllLink;

  return (
    <div className="py-2 relative group w-full">
      {/* ── Header ── */}
      {(title || subtitle) && (
        <div className="flex items-end justify-between mb-2">
          <div>
            {title && <h2 className="section-title">{title}</h2>}
            {subtitle && <p className="text-gray-500 text-sm mt-1">{subtitle}</p>}
          </div>
          <Link
            to={targetLink}
            className="text-primary-600 font-bold text-xs sm:text-sm flex items-center gap-1 hover:gap-2 transition-all"
          >
            <span>View All ({products.length > 30 ? '30+' : products.length})</span> <FiArrowRight />
          </Link>
        </div>
      )}

      {/* ── Slider Container with Left/Right Buttons ── */}
      <div className="relative w-full">
        {/* Floating Left Arrow Button - Always Visible */}
        <button
          onClick={() => scrollByAmount('left')}
          disabled={!canScrollLeft}
          aria-label="Scroll Left"
          className={`absolute left-2 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white text-gray-800 shadow-xl border border-gray-200 flex items-center justify-center transition-all duration-200 ${
            canScrollLeft
              ? 'hover:bg-primary-600 hover:text-white hover:border-primary-600 hover:scale-110 active:scale-95 opacity-100 cursor-pointer'
              : 'opacity-40 cursor-not-allowed'
          }`}
        >
          <FiChevronLeft className="text-2xl" />
        </button>

        {/* Floating Right Arrow Button - Always Visible */}
        <button
          onClick={() => scrollByAmount('right')}
          disabled={!canScrollRight}
          aria-label="Scroll Right"
          className={`absolute right-2 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white text-gray-800 shadow-xl border border-gray-200 flex items-center justify-center transition-all duration-200 ${
            canScrollRight
              ? 'hover:bg-primary-600 hover:text-white hover:border-primary-600 hover:scale-110 active:scale-95 opacity-100 cursor-pointer'
              : 'opacity-40 cursor-not-allowed'
          }`}
        >
          <FiChevronRight className="text-2xl" />
        </button>

        {/* Horizontally Scrollable Track */}
        <div
          ref={scrollRef}
          className="flex items-stretch gap-0 border-t border-l border-gray-200 rounded-2xl overflow-hidden bg-white no-scrollbar scroll-smooth snap-x snap-mandatory py-0 px-0"
        >
          {displayProducts.map((product, idx) => (
            <div
              key={product._id || product.id || idx}
              className="w-[240px] sm:w-[260px] md:w-[280px] shrink-0 snap-start flex flex-col"
            >
              <ProductCard product={product} />
            </div>
          ))}

          {/* ── End Card: Click Here For More Options ── */}
          <div className="w-[200px] sm:w-[220px] shrink-0 snap-start flex flex-col justify-center items-center">
            <Link
              to={targetLink}
              className="w-full h-full min-h-[300px] bg-gradient-to-br from-primary-50 via-white to-blue-50/60 rounded-2xl border-2 border-dashed border-primary-200 p-6 flex flex-col items-center justify-center text-center hover:border-primary-600 hover:shadow-xl transition-all duration-300 group/endcard cursor-pointer"
            >
              <div className="w-14 h-14 rounded-full bg-primary-600 text-white flex items-center justify-center mb-4 group-hover/endcard:scale-110 transition-transform shadow-md">
                <FiArrowRight className="text-2xl" />
              </div>
              <h3 className="font-display font-black text-gray-800 text-base leading-tight mb-2 group-hover/endcard:text-primary-600 transition-colors">
                Click Here For More Options
              </h3>
              <p className="text-xs text-gray-500 font-medium">
                Explore all items in this collection →
              </p>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
