import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { FiChevronLeft, FiChevronRight, FiArrowRight } from 'react-icons/fi';
import ProductCard from './ProductCard';

export default function ProductSlider({
  title,
  subtitle,
  products = [],
  viewAllLink = '/products',
  category = null,
  maxProducts = 7,
}) {
  const scrollRef = useRef(null);

  // Strictly limit products to maximum 7
  const displayProducts = products.slice(0, maxProducts);

  const scrollByAmount = (direction) => {
    const el = scrollRef.current;
    if (!el) return;
    
    const firstCard = el.firstElementChild;
    const cardWidth = firstCard ? firstCard.clientWidth : 200;
    const scrollAmount = cardWidth * 2; // scroll 2 cards per click

    if (direction === 'left') {
      if (el.scrollLeft <= 10) {
        // If at start, loop smoothly to end
        el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
      }
    } else {
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 15) {
        // If at end, loop smoothly to start
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: scrollAmount, behavior: 'smooth' });
      }
    }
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
        {/* Floating Left Arrow Button - Always Active & Clickable */}
        <button
          type="button"
          onClick={() => scrollByAmount('left')}
          aria-label="Scroll Left"
          className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white text-gray-800 shadow-xl border border-gray-200 flex items-center justify-center transition-all duration-200 hover:bg-primary-600 hover:text-white hover:border-primary-600 hover:scale-110 active:scale-95 cursor-pointer opacity-100"
        >
          <FiChevronLeft className="text-2xl" />
        </button>

        {/* Floating Right Arrow Button - Always Active & Clickable */}
        <button
          type="button"
          onClick={() => scrollByAmount('right')}
          aria-label="Scroll Right"
          className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-white text-gray-800 shadow-xl border border-gray-200 flex items-center justify-center transition-all duration-200 hover:bg-primary-600 hover:text-white hover:border-primary-600 hover:scale-110 active:scale-95 cursor-pointer opacity-100"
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
              className="w-full min-[380px]:w-[calc(100%/2)] sm:w-[calc(100%/3)] md:w-[calc(100%/4)] lg:w-[calc(100%/5)] xl:w-[calc(100%/7)] shrink-0 snap-start flex flex-col"
            >
              <ProductCard product={product} />
            </div>
          ))}

          {/* ── End Card: Click Here For More Options ── */}
          <div className="w-full min-[380px]:w-[calc(100%/2)] sm:w-[calc(100%/3)] md:w-[calc(100%/4)] lg:w-[calc(100%/5)] xl:w-[calc(100%/7)] shrink-0 snap-start flex flex-col justify-center items-center">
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
