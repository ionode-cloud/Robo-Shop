import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { FiShoppingCart, FiArrowRight, FiClock, FiCheck } from 'react-icons/fi';
import { getMediaUrl } from '../../lib/api';

function CountdownTile({ value, label }) {
  return (
    <div className="relative w-[52px] py-1.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_6px_12px_rgba(0,0,0,0.18)] flex flex-col items-center justify-center overflow-hidden">
      {/* Subtle flip-clock midpoint line */}
      <div className="absolute inset-x-1.5 top-1/2 h-px bg-black/15 pointer-events-none" />
      <div className="relative h-5 w-full flex items-center justify-center overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            initial={{ y: -8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 8, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="font-mono font-black text-base leading-none text-white tabular-nums drop-shadow-xs"
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="text-[7px] font-bold text-cyan-100/75 tracking-widest uppercase mt-0.5">
        {label}
      </span>
    </div>
  );
}

export default function DealOfTheDayCard({ dealOfDay, timeLeft, onAddToCart }) {
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    if (!addedFeedback) return undefined;
    const timer = setTimeout(() => setAddedFeedback(false), 1600);
    return () => clearTimeout(timer);
  }, [addedFeedback]);

  const dealItem = {
    name: dealOfDay?.name || 'MPU6050 6-axis IMU Sensor',
    price: dealOfDay?.price !== undefined ? dealOfDay.price : 99,
    oldPrice: dealOfDay?.oldPrice !== undefined ? dealOfDay.oldPrice : 179,
    image: dealOfDay?.image || '/favicon.svg'
  };

  const dealDiscountText =
    dealOfDay?.discount ||
    `${
      dealItem.oldPrice
        ? Math.round(((dealItem.oldPrice - dealItem.price) / dealItem.oldPrice) * 100)
        : 45
    }% OFF`;

  const targetLink = dealOfDay?.buttonLink || '/products';

  const handleClickAdd = (e) => {
    setAddedFeedback(true);
    onAddToCart(e, dealItem);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -3 }}
      className="w-full max-w-[330px] rounded-3xl p-4 text-white relative flex flex-col justify-between overflow-hidden group shadow-[0_20px_45px_-12px_rgba(4,54,74,0.55)] border border-white/15 bg-gradient-to-br from-[#084c66] via-[#0a5875] to-[#04364a]"
    >
      {/* Background PCB dot grid */}
      <div className="absolute inset-0 opacity-35 pointer-events-none bg-[radial-gradient(rgba(255,255,255,0.16)_1px,transparent_1px)] [background-size:16px_16px]" />

      {/* Top luminous rim highlight */}
      <div className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/70 to-transparent pointer-events-none" />

      {/* Breathing ambient glow orbs */}
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1, 1.15, 1], opacity: [0.2, 0.35, 0.2] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-cyan-400/30 blur-2xl pointer-events-none"
      />
      <motion.div
        aria-hidden="true"
        animate={{ scale: [1.1, 0.95, 1.1], opacity: [0.12, 0.22, 0.12] }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-14 -left-10 w-40 h-40 rounded-full bg-amber-300/20 blur-2xl pointer-events-none"
      />

      {/* Hover diagonal sheen sweep */}
      <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 ease-out bg-gradient-to-r from-transparent via-white/10 to-transparent -skew-x-12 pointer-events-none" />

      <div className="relative z-10">
        {/* Top Header Row */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 text-[9px] font-mono font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/12 backdrop-blur-md text-white border border-white/15 shadow-xs">
            <span className="relative flex h-1.5 w-1.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-amber-400" />
            </span>
            {dealOfDay?.badge || '⚡ Deal of the day'}
          </span>

          <span className="inline-flex items-center gap-1 text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-400/15 border border-cyan-300/25 text-cyan-100">
            <FiClock className="w-2.5 h-2.5 text-cyan-300" />
            Ends Tonight
          </span>
        </div>

        {/* Centered Orbital Product Showcase */}
        <div className="relative w-44 h-44 mx-auto flex items-center justify-center">
          {/* Outer rotating dashed tech ring */}
          <motion.div
            aria-hidden="true"
            animate={{ rotate: 360 }}
            transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-0 rounded-full border border-dashed border-cyan-200/35 pointer-events-none"
          />

          {/* Inner counter-rotating accent arc */}
          <motion.div
            aria-hidden="true"
            animate={{ rotate: -360 }}
            transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
            className="absolute inset-1.5 rounded-full border border-white/10 border-t-amber-300/75 border-l-cyan-300/40 pointer-events-none"
          />

          {/* Soft glow aura behind product circle */}
          <div className="absolute inset-3 rounded-full bg-cyan-300/25 blur-lg pointer-events-none" />

          {/* Clean white circular product stage */}
          <Link
            to={targetLink}
            aria-label={dealItem.name}
            className="relative z-10 w-[152px] h-[152px] rounded-full bg-gradient-to-b from-white to-slate-50 shadow-[0_10px_24px_rgba(0,0,0,0.3)] ring-2 ring-white/25 flex items-center justify-center p-1.5 overflow-hidden"
          >
            <motion.img
              src={getMediaUrl(dealItem.image)}
              alt={dealItem.name}
              animate={{ y: [0, -3, 0] }}
              transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
              className="w-full h-full object-contain drop-shadow-sm group-hover:scale-110 transition-transform duration-500 ease-out"
              onError={(e) => {
                e.target.src = '/favicon.svg';
              }}
            />
          </Link>
        </div>

        {/* Product Title */}
        <Link
          to={targetLink}
          className="block text-center mt-1.5 mb-1 group/title"
        >
          <h3 className="font-display font-bold text-white text-[15px] leading-snug line-clamp-1 tracking-tight group-hover/title:text-cyan-200 transition-colors">
            {dealItem.name}
          </h3>
        </Link>

        {/* Price Display Row */}
        <div className="flex items-center justify-center gap-2 mb-2.5">
          <span className="font-display font-black text-2xl leading-none text-white tracking-tight">
            ₹{dealItem.price}
          </span>
          {dealItem.oldPrice > 0 && (
            <span className="text-white/55 text-xs line-through font-mono">
              ₹{dealItem.oldPrice}
            </span>
          )}
          <motion.span
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2, type: 'spring', stiffness: 260, damping: 18 }}
            className="relative overflow-hidden bg-gradient-to-r from-[#ffd54f] via-[#ffe082] to-[#ffca28] text-[#2b1c00] font-mono font-black text-[9px] px-2 py-0.5 rounded-md uppercase tracking-wider shadow-[0_4px_12px_rgba(255,213,79,0.35)]"
          >
            <motion.span
              aria-hidden="true"
              animate={{ x: ['-120%', '220%'] }}
              transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 2.5, ease: 'easeInOut' }}
              className="absolute inset-y-0 w-1/2 bg-white/45 -skew-x-12 pointer-events-none"
            />
            <span className="relative z-10">{dealDiscountText}</span>
          </motion.span>
        </div>
      </div>

      {/* Animated Countdown Timer Row */}
      <div className="relative z-10 flex items-center justify-center gap-1.5 mb-3">
        <CountdownTile value={timeLeft.hrs} label="HRS" />
        <motion.span
          animate={{ opacity: [1, 0.25, 1] }}
          transition={{ duration: 1, repeat: Infinity, ease: 'easeInOut' }}
          className="font-mono font-black text-white/60 text-sm -mt-2.5 select-none"
        >
          :
        </motion.span>
        <CountdownTile value={timeLeft.min} label="MIN" />
        <motion.span
          animate={{ opacity: [1, 0.25, 1] }}
          transition={{ duration: 1, repeat: Infinity, ease: 'easeInOut' }}
          className="font-mono font-black text-white/60 text-sm -mt-2.5 select-none"
        >
          :
        </motion.span>
        <CountdownTile value={timeLeft.sec} label="SEC" />
      </div>

      {/* Animated CTA Button */}
      <motion.button
        type="button"
        onClick={handleClickAdd}
        whileHover={{ scale: 1.015 }}
        whileTap={{ scale: 0.97 }}
        className="relative z-10 w-full bg-white hover:bg-cyan-50 text-[#074761] font-extrabold text-[11px] uppercase tracking-wider py-2.5 rounded-xl shadow-[0_10px_22px_-6px_rgba(0,0,0,0.4)] transition-colors duration-200 flex items-center justify-center gap-2 overflow-hidden group/btn"
      >
        {/* Subtle periodic button sheen */}
        <motion.span
          aria-hidden="true"
          animate={{ x: ['-120%', '220%'] }}
          transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 3.2, ease: 'easeInOut' }}
          className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-cyan-200/45 to-transparent -skew-x-12 pointer-events-none"
        />
        <AnimatePresence mode="wait" initial={false}>
          {addedFeedback ? (
            <motion.span
              key="added"
              initial={{ y: 8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -8, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="relative z-10 flex items-center gap-2 text-emerald-700"
            >
              <FiCheck className="w-4 h-4 stroke-[3]" />
              Added to Cart
            </motion.span>
          ) : (
            <motion.span
              key="default"
              initial={{ y: 8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -8, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="relative z-10 flex items-center gap-2"
            >
              <FiShoppingCart className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:-translate-x-0.5" />
              <span>{dealOfDay?.buttonText || 'Add deal to cart'}</span>
              <FiArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/btn:translate-x-1" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </motion.div>
  );
}
