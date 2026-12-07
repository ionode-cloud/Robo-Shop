import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiMapPin, FiPlus, FiEdit2, FiCheck, FiChevronRight,
  FiNavigation, FiHome, FiBriefcase, FiMoreHorizontal,
  FiLoader, FiShield, FiTruck, FiPackage, FiAlertCircle
} from 'react-icons/fi';
import { selectCartItems, selectCartSubtotal, selectCartDiscount, selectCoupon, clearCart } from '../store/cartSlice';
import api, { getMediaUrl } from '../lib/api';

/* ───────────────────────────────────────────
   STEP INDICATOR
─────────────────────────────────────────── */
const STEPS = [
  { id: 1, label: 'Cart' },
  { id: 2, label: 'Address & Payment' },
  { id: 3, label: 'Review' },
];

function StepBar({ current, orderDone = false, onStepClick }) {
  return (
    <div className="bg-[#005274] text-white px-3 sm:px-5 py-2.5 sm:py-3">
      <div className="max-w-6xl mx-auto flex items-center gap-0">
        {STEPS.map((step, i) => {
          const isCompleted = step.id < current;
          const isCurrent = step.id === current;
          const canGoBack = !orderDone && isCompleted && typeof onStepClick === 'function';

          return (
            <div key={step.id} className="flex items-center flex-1 last:flex-none min-w-0">
              {canGoBack ? (
                <button
                  type="button"
                  onClick={() => onStepClick(step.id)}
                  title={`Back to ${step.label}`}
                  className="flex items-center gap-1.5 sm:gap-2 opacity-100 hover:opacity-85 transition cursor-pointer group focus:outline-none shrink-0"
                >
                  <div className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] sm:text-xs font-bold border-2 shrink-0 bg-white border-white text-[#005274] group-hover:scale-105 transition-transform">
                    <FiCheck className="text-[10px]" />
                  </div>
                  <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wide text-white group-hover:underline whitespace-nowrap">
                    {step.label}
                  </span>
                </button>
              ) : (
                <div className={`flex items-center gap-1.5 sm:gap-2 shrink-0 ${isCurrent || isCompleted ? 'opacity-100' : 'opacity-50'}`}>
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] sm:text-xs font-bold border-2 shrink-0 ${isCompleted || isCurrent
                    ? 'bg-white border-white text-[#005274]'
                    : 'border-white/60 text-white/60'
                    }`}>
                    {isCompleted ? <FiCheck className="text-[10px]" /> : step.id}
                  </div>
                  <span className={`text-[10px] sm:text-xs font-bold uppercase tracking-wide whitespace-nowrap ${isCurrent || isCompleted ? 'text-white' : 'text-white/60'}`}>
                    {step.label}
                  </span>
                </div>
              )}
              {i < STEPS.length - 1 && (
                <div className={`flex-1 h-[1px] mx-2 sm:mx-3 min-w-[12px] ${isCompleted ? 'bg-white' : 'bg-white/30'}`} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────
   ADDRESS FORM
─────────────────────────────────────────── */
function AddressForm({ initial = {}, onSave, onCancel }) {
  const [form, setForm] = useState({
    name: initial.name || '',
    phone: initial.phone || '',
    altPhone: initial.altPhone || '',
    flat: initial.flat || '',
    area: initial.area || '',
    landmark: initial.landmark || '',
    pincode: initial.pincode || '',
    city: initial.city || '',
    state: initial.state || '',
    type: initial.type || 'Home',
  });
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [errors, setErrors] = useState({});

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  /* Fetch address from coordinates using reverse geocoding (OpenStreetMap Nominatim - free, no API key) */
  const fetchLocation = () => {
    if (!navigator.geolocation) {
      setLocError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setLocError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`,
            { headers: { 'Accept-Language': 'en' } }
          );
          const data = await res.json();
          const addr = data.address || {};
          setForm(f => ({
            ...f,
            area: [
              addr.road,
              addr.suburb || addr.neighbourhood || addr.quarter,
              addr.village || addr.town || addr.city_district
            ].filter(Boolean).join(', '),
            city: addr.city || addr.town || addr.county || '',
            state: addr.state || '',
            pincode: addr.postcode || '',
            landmark: addr.amenity || addr.building || '',
          }));
        } catch {
          setLocError('Could not fetch address. Please fill manually.');
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        setLocating(false);
        if (err.code === 1) setLocError('Location access denied. Please allow location or fill manually.');
        else setLocError('Unable to get your location. Please fill manually.');
      },
      { timeout: 10000 }
    );
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!form.phone.trim() || !/^\d{10}$/.test(form.phone)) e.phone = 'Enter valid 10-digit mobile';
    if (!form.flat.trim()) e.flat = 'Flat/House/Building name is required';
    if (!form.area.trim()) e.area = 'Area / Sector / Locality is required';
    if (!form.pincode.trim() || !/^\d{6}$/.test(form.pincode)) e.pincode = 'Enter valid 6-digit pincode';
    if (!form.city.trim()) e.city = 'City is required';
    if (!form.state.trim()) e.state = 'State is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = () => {
    if (validate()) onSave(form);
  };

  return (
    <div className="space-y-4">
      {/* Use Current Location */}
      <div className="border border-dashed border-[#005274] rounded-lg p-4 bg-sky-50/40">
        <p className="text-sm font-semibold text-gray-700 mb-1">
          📍 Where do you want us to deliver the order?
        </p>
        <p className="text-xs text-gray-500 mb-3">
          Use your current location to auto-fill the address, or fill manually below.
        </p>
        <button
          onClick={fetchLocation}
          disabled={locating}
          className="flex items-center gap-2 bg-[#005274] hover:bg-[#00415c] disabled:bg-[#005274]/40 text-white text-xs font-bold px-5 py-2.5 rounded-lg transition"
        >
          {locating ? (
            <>
              <FiLoader className="animate-spin text-sm" /> Detecting location...
            </>
          ) : (
            <>
              <FiNavigation className="text-sm" /> Use Current Location
            </>
          )}
        </button>
        {locError && (
          <p className="text-xs text-red-500 font-medium mt-2 flex items-center gap-1">
            <FiAlertCircle className="shrink-0" /> {locError}
          </p>
        )}
      </div>

      {/* Personal Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Full Name <span className="text-red-500">*</span>
          </label>
          <input
            value={form.name}
            onChange={e => set('name', e.target.value)}
            placeholder="Enter your full name"
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#005274] ${errors.name ? 'border-red-400' : 'border-gray-300'}`}
          />
          {errors.name && <p className="text-xs text-red-500 mt-0.5">{errors.name}</p>}
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            10-digit Mobile Number <span className="text-red-500">*</span>
          </label>
          <input
            value={form.phone}
            onChange={e => set('phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="e.g. 9876543210"
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#005274] ${errors.phone ? 'border-red-400' : 'border-gray-300'}`}
          />
          {errors.phone && <p className="text-xs text-red-500 mt-0.5">{errors.phone}</p>}
        </div>
      </div>

      {/* Pincode, City, State */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Pincode <span className="text-red-500">*</span>
          </label>
          <input
            value={form.pincode}
            onChange={e => set('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="6-digit pincode"
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#005274] ${errors.pincode ? 'border-red-400' : 'border-gray-300'}`}
          />
          {errors.pincode && <p className="text-xs text-red-500 mt-0.5">{errors.pincode}</p>}
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            City / District <span className="text-red-500">*</span>
          </label>
          <input
            value={form.city}
            onChange={e => set('city', e.target.value)}
            placeholder="City"
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#005274] ${errors.city ? 'border-red-400' : 'border-gray-300'}`}
          />
          {errors.city && <p className="text-xs text-red-500 mt-0.5">{errors.city}</p>}
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            State <span className="text-red-500">*</span>
          </label>
          <input
            value={form.state}
            onChange={e => set('state', e.target.value)}
            placeholder="State"
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#005274] ${errors.state ? 'border-red-400' : 'border-gray-300'}`}
          />
          {errors.state && <p className="text-xs text-red-500 mt-0.5">{errors.state}</p>}
        </div>
      </div>

      {/* Flat + Area */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">
          Flat / House No. / Building Name <span className="text-red-500">*</span>
        </label>
        <input
          value={form.flat}
          onChange={e => set('flat', e.target.value)}
          placeholder="Flat no., building name"
          className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#005274] ${errors.flat ? 'border-red-400' : 'border-gray-300'}`}
        />
        {errors.flat && <p className="text-xs text-red-500 mt-0.5">{errors.flat}</p>}
      </div>

      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">
          Area / Sector / Locality <span className="text-red-500">*</span>
        </label>
        <input
          value={form.area}
          onChange={e => set('area', e.target.value)}
          placeholder="Area, sector, locality"
          className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#005274] ${errors.area ? 'border-red-400' : 'border-gray-300'}`}
        />
        {errors.area && <p className="text-xs text-red-500 mt-0.5">{errors.area}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Landmark (Optional)
          </label>
          <input
            value={form.landmark}
            onChange={e => set('landmark', e.target.value)}
            placeholder="Nearby landmark"
            className="w-full text-sm px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-[#005274]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Alternate Phone (Optional)
          </label>
          <input
            value={form.altPhone}
            onChange={e => set('altPhone', e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="Alternate number"
            className="w-full text-sm px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-[#005274]"
          />
        </div>
      </div>

      {/* Address Type */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-2">Type of Address</label>
        <div className="flex flex-wrap gap-2.5 sm:gap-3">
          {['Home', 'Work', 'Other'].map(t => (
            <button
              type="button"
              key={t}
              onClick={() => set('type', t)}
              className={`flex items-center gap-1.5 text-xs font-semibold px-4 py-2 border rounded-lg transition ${form.type === t
                ? 'border-[#005274] text-[#005274] bg-sky-50'
                : 'border-gray-300 text-gray-600 hover:border-gray-400'
                }`}
            >
              {t === 'Home' ? <FiHome className="text-sm" /> : t === 'Work' ? <FiBriefcase className="text-sm" /> : <FiMoreHorizontal className="text-sm" />}
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 pt-2">
        <button
          type="button"
          onClick={handleSave}
          className="bg-[#005274] hover:bg-[#00415c] text-white font-bold text-sm px-8 py-3 rounded-lg transition uppercase tracking-wide w-full sm:w-auto"
        >
          Save Address
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-sm font-semibold text-gray-500 hover:text-gray-700 px-4 py-3 border border-gray-300 rounded-lg transition w-full sm:w-auto"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────
   SAVED ADDRESS CARD
─────────────────────────────────────────── */
function AddressCard({ address, selected, onSelect, onEdit }) {
  const TypeIcon = address.type === 'Work' ? FiBriefcase : FiHome;
  return (
    <div
      onClick={onSelect}
      className={`border rounded-lg px-3 py-2.5 cursor-pointer transition-all ${selected
        ? 'border-[#005274] bg-sky-50/40'
        : 'border-gray-200 hover:border-gray-300 bg-white'
        }`}
    >
      <div className="flex items-start gap-2">
        <div className={`mt-0.5 w-3.5 h-3.5 rounded-full border-2 shrink-0 flex items-center justify-center ${selected ? 'border-[#005274]' : 'border-gray-300'}`}>
          {selected && <div className="w-1.5 h-1.5 rounded-full bg-[#005274]" />}
        </div>
        <div className="flex-1 min-w-0 break-words">
          <div className="flex items-center gap-1.5 flex-wrap mb-0.5">
            <span className="text-xs sm:text-sm font-bold text-gray-800">{address.name}</span>
            <span className="text-[11px] text-gray-500">{address.phone}</span>
            <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 border border-gray-300 rounded text-gray-500 uppercase">
              <TypeIcon className="text-[9px]" /> {address.type}
            </span>
          </div>
          <p className="text-xs text-gray-600 leading-snug break-words">
            {address.flat}, {address.area}
            {address.landmark ? `, ${address.landmark}` : ''}, {address.city}, {address.state} — <span className="font-semibold">{address.pincode}</span>
          </p>
          {address.altPhone && (
            <p className="text-[11px] text-gray-400 mt-0.5">Alt: {address.altPhone}</p>
          )}
        </div>
        <button
          type="button"
          onClick={e => { e.stopPropagation(); onEdit(); }}
          className="shrink-0 flex items-center gap-1 text-xs font-bold text-[#005274] hover:underline"
        >
          <FiEdit2 className="text-[11px]" /> Edit
        </button>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────
   ORDER SUMMARY SIDEBAR
─────────────────────────────────────────── */
function OrderSummary({ items, subtotal, couponDiscount, shipping = 0, delZone = '' }) {
  const couponAmt = couponDiscount;
  const itemCount = items.reduce((s, i) => s + i.quantity, 0);
  const mrpTotal = items.reduce((s, i) => s + (i.oldPrice || i.price) * i.quantity, 0);
  const productDiscount = items.reduce((s, i) => s + ((i.oldPrice ? i.oldPrice - i.price : 0) * i.quantity), 0);
  const totalSavings = productDiscount + couponAmt;
  const total = subtotal - couponAmt + shipping;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200/70 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-50/90 border-b border-gray-200/70">
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 bg-[#005274] text-white">
            ₹
          </span>
          <h3 className="text-xs sm:text-sm font-bold text-slate-800 uppercase tracking-wide">
            Price Details
          </h3>
        </div>
        <span className="text-[11px] font-bold bg-white border border-gray-200 text-slate-600 px-2.5 py-0.5 rounded-full">
          {itemCount} {itemCount === 1 ? 'Item' : 'Items'}
        </span>
      </div>

      {/* Breakdown */}
      <div className="p-4 space-y-2.5 text-xs sm:text-sm">
        <div className="flex items-center justify-between text-gray-600">
          <span>Subtotal ({itemCount} {itemCount === 1 ? 'item' : 'items'})</span>
          <span className="font-semibold text-gray-900 tabular-nums">
            ₹{mrpTotal.toLocaleString('en-IN')}
          </span>
        </div>

        {productDiscount > 0 && (
          <div className="flex items-center justify-between text-emerald-600">
            <span>Product Discount</span>
            <span className="font-semibold tabular-nums">
              − ₹{productDiscount.toLocaleString('en-IN')}
            </span>
          </div>
        )}

        {couponAmt > 0 && (
          <div className="flex items-center justify-between text-emerald-600">
            <span>Coupon Discount</span>
            <span className="font-semibold tabular-nums">
              − ₹{couponAmt.toLocaleString('en-IN')}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between text-gray-600">
          <div className="flex flex-col">
            <span>Delivery Charges</span>
            {delZone && delZone !== 'Rest of India' && (
              <span className="text-[10px] text-gray-400 font-medium">Zone: {delZone}</span>
            )}
          </div>
          {shipping === 0 ? (
            <span className="text-[11px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              FREE
            </span>
          ) : (
            <span className="font-semibold text-gray-900 tabular-nums">
              ₹{shipping.toLocaleString('en-IN')}
            </span>
          )}
        </div>

        {/* Total Highlight Box */}
        <div className="mt-2 pt-3 border-t border-dashed border-gray-200">
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-3.5 py-2.5 flex items-center justify-between">
            <div>
              <span className="font-bold text-sm text-slate-900 block leading-tight">Total Amount</span>
              <span className="text-[10px] text-slate-500 font-medium">Inclusive of all taxes</span>
            </div>
            <span className="font-black text-lg text-slate-900 tabular-nums">
              ₹{total.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Savings Pill */}
        {totalSavings > 0 && (
          <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200/80 text-emerald-700 rounded-lg px-3 py-2 text-xs font-bold">
            <FiCheck className="text-sm shrink-0" />
            <span>You save ₹{totalSavings.toLocaleString('en-IN')} on this order</span>
          </div>
        )}
      </div>

      {/* Secure Footer */}
      <div className="bg-gray-50/80 border-t border-gray-100 px-4 py-2.5 flex items-center gap-2">
        <FiShield className="text-emerald-600 text-sm shrink-0" />
        <span className="text-[11px] text-gray-500 font-medium">100% Safe &amp; Encrypted Payments</span>
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────
   MAIN CHECKOUT
─────────────────────────────────────────── */
const ADDR_STORAGE_KEY = 'robo_shop_addresses';

function loadAddresses() {
  try {
    return JSON.parse(localStorage.getItem(ADDR_STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveAddresses(list) {
  localStorage.setItem(ADDR_STORAGE_KEY, JSON.stringify(list));
}

export default function Checkout() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const items = useSelector(selectCartItems);
  const subtotal = useSelector(selectCartSubtotal);
  const couponDiscount = useSelector(selectCartDiscount);
  const coupon = useSelector(selectCoupon);
  const [user] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem('user_profile') ||
        localStorage.getItem('user_data') ||
        localStorage.getItem('user') ||
        'null'
      );
    } catch {
      return null;
    }
  });

  const [addresses, setAddresses] = useState(loadAddresses);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showAddForm, setShowAddForm] = useState(addresses.length === 0);
  const [showAllAddresses, setShowAllAddresses] = useState(false);
  const [editingIdx, setEditingIdx] = useState(null);
  const [placing, setPlacing] = useState(false);
  const [orderDone, setOrderDone] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [deliveryFee, setDeliveryFee] = useState(100);
  const [isExpress, setIsExpress] = useState(false);
  const [estDays, setEstDays] = useState(4);
  const [delZone, setDelZone] = useState('');
  const [paymentMode, setPaymentMode] = useState('Razorpay'); // 'Razorpay' | 'COD'

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  useEffect(() => {
    const fetchCalculatedFee = async () => {
      const selectedAddress = addresses[selectedIdx];
      if (!selectedAddress) return;
      try {
        // Fetch Settings & Zone Details
        const [settingsRes, zoneRes] = await Promise.allSettled([
          api.get('/delivery-settings'),
          api.get(`/delivery-zones/match/${selectedAddress.pincode}`)
        ]);

        let fee = 40;
        let days = 4;
        let zone = 'Rest of India';
        let freeMin = 500;

        if (settingsRes.status === 'fulfilled') {
          const s = settingsRes.value.data.settings;
          fee = s.shippingCharge;
          days = s.standardDeliveryDays;
          freeMin = s.freeDeliveryMinOrder;
          if (isExpress) {
            days = s.expressDeliveryDays;
          }
        }

        if (zoneRes.status === 'fulfilled' && zoneRes.value.data?.zone) {
          const z = zoneRes.value.data.zone;
          zone = z.district ? `${z.district}, ${z.state}` : (z.city ? `${z.city}, ${z.state}` : z.state);
          if (z.deliveryFee !== undefined && z.deliveryFee !== null) {
            fee = z.deliveryFee;
          }
          if (!isExpress) {
            days = z.deliveryDays;
          }
        }

        // Apply Free Delivery rule
        if (subtotal >= freeMin) {
          setDeliveryFee(0);
        } else {
          setDeliveryFee(fee);
        }
        setEstDays(days);
        setDelZone(zone);
      } catch (err) {
        console.error('Failed to calculate delivery details:', err);
        setDeliveryFee(40);
        setEstDays(4);
      }
    };

    fetchCalculatedFee();
  }, [selectedIdx, addresses, subtotal, isExpress]);

  const shipping = deliveryFee;
  const couponAmt = couponDiscount;
  const productDiscount = items.reduce((s, i) => s + ((i.oldPrice ? i.oldPrice - i.price : 0) * i.quantity), 0);
  const total = subtotal - couponAmt + shipping;

  /* Redirect if cart empty */
  useEffect(() => {
    if (items.length === 0 && !orderDone) navigate('/cart');
  }, [items, orderDone, navigate]);

  const handleSaveAddress = (addressData) => {
    let updated;
    if (editingIdx !== null) {
      const rest = addresses.filter((_, i) => i !== editingIdx);
      updated = [addressData, ...rest];
      setEditingIdx(null);
    } else {
      updated = [addressData, ...addresses];
    }
    setSelectedIdx(0);
    setAddresses(updated);
    saveAddresses(updated);
    setShowAddForm(false);
    setShowAllAddresses(false);
  };

  const handleSelectRecentAddress = (idx) => {
    if (idx === 0) {
      setSelectedIdx(0);
      setShowAllAddresses(false);
      return;
    }
    const chosen = addresses[idx];
    const updated = [chosen, ...addresses.filter((_, i) => i !== idx)];
    setAddresses(updated);
    saveAddresses(updated);
    setSelectedIdx(0);
    setShowAllAddresses(false);
  };

  const handleDeleteAddress = (idx) => {
    const updated = addresses.filter((_, i) => i !== idx);
    setAddresses(updated);
    saveAddresses(updated);
    setSelectedIdx(Math.max(0, idx - 1));
  };

  const handlePlaceOrder = async () => {
    const selectedAddress = addresses[selectedIdx];
    if (!selectedAddress || showAddForm || editingIdx !== null) {
      alert('Please save and select a delivery address before placing your order.');
      return;
    }
    setPlacing(true);
    try {
      for (const item of items) {
        if (item.stockQty !== undefined && item.quantity > item.stockQty) {
          alert(`Only ${item.stockQty} items are available in stock for '${item.name}'.`);
          setPlacing(false);
          return;
        }
      }

      const token = localStorage.getItem('user_token');

      const payloadBase = {
        items: items.map(item => ({
          product: item._id || item.id,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          image: item.image,
        })),
        shippingAddress: {
          fullName: selectedAddress.name,
          mobile: selectedAddress.phone,
          addressLine: `${selectedAddress.flat}, ${selectedAddress.area}${selectedAddress.landmark ? `, Landmark: ${selectedAddress.landmark}` : ''}`,
          city: selectedAddress.city,
          state: selectedAddress.state,
          pincode: selectedAddress.pincode,
        },
        couponCode: coupon || '',
        isExpress: isExpress,
      };

      if (paymentMode === 'Razorpay') {
        // 1. Create Razorpay order on backend
        const { data: orderRes } = await api.post('/payment/razorpay-order', { amount: total });
        if (!orderRes.success) {
          alert('Failed to initiate Razorpay order');
          setPlacing(false);
          return;
        }

        // 2. Load SDK script
        const isLoaded = await loadRazorpayScript();
        if (!isLoaded) {
          alert('Razorpay SDK failed to load. Please check internet connection.');
          setPlacing(false);
          return;
        }

        // 3. Open Razorpay Popup
        const options = {
          key: orderRes.key_id,
          amount: orderRes.amount,
          currency: orderRes.currency,
          name: 'Robo-Shop',
          description: 'Autonomous Store Order Payment',
          order_id: orderRes.orderId,
          handler: async function (response) {
            try {
              // Verify Signature
              await api.post('/payment/verify-payment', response);

              // Place order on backend as Paid
              const finalPayload = {
                ...payloadBase,
                paymentMethod: 'Razorpay',
                paymentStatus: 'Paid',
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              };

              let resOrder;
              if (token) {
                const { data } = await api.post('/orders', finalPayload, {
                  headers: { Authorization: `Bearer ${token}` }
                });
                resOrder = data.order;
              } else {
                resOrder = { _id: Math.random().toString(36).substr(2, 6) };
              }

              setOrderId(resOrder?.orderNumber || `RoBo-IND-${resOrder?._id?.slice(-6).toUpperCase()}`);
              dispatch(clearCart());
              setOrderDone(true);
            } catch (vErr) {
              alert(vErr.response?.data?.message || 'Payment verification failed.');
            } finally {
              setPlacing(false);
            }
          },
          prefill: {
            name: selectedAddress.name,
            contact: selectedAddress.phone,
            email: (user && user.email) ? user.email : 'customer@robo-shop.in'
          },
          theme: {
            color: '#005274'
          },
          modal: {
            ondismiss: function () {
              setPlacing(false);
            }
          }
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
        return;
      }

      // COD Flow
      const finalPayload = {
        ...payloadBase,
        paymentMethod: 'COD',
        paymentStatus: 'Pending',
      };

      if (token) {
        const { data } = await api.post('/orders', finalPayload, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setOrderId(data.order?.orderNumber || `RoBo-IND-${data.order?._id?.slice(-6).toUpperCase()}` || 'RoBo-IND-XXXXXX');
      } else {
        // Guest order
        setOrderId(`RoBo-IND-${Math.random().toString(36).substr(2, 6).toUpperCase()}`);
      }

      dispatch(clearCart());
      setOrderDone(true);
    } catch (err) {
      console.error('Order Error:', err);
      alert(err.response?.data?.message || 'Failed to place order.');
    } finally {
      setPlacing(false);
    }
  };

  /* ── ORDER SUCCESS ── */
  if (orderDone) {
    return (
      <>
        <StepBar current={3} orderDone={true} />
        <div className="min-h-[70vh] bg-[#f1f3f6] flex items-center justify-center py-10 px-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-lg shadow-sm max-w-md w-full px-5 sm:px-8 py-8 sm:py-10 text-center"
          >
            <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-5">
              <FiCheck className="text-4xl text-green-600" strokeWidth={3} />
            </div>
            <h2 className="text-xl font-bold text-gray-800 mb-2">Order Placed Successfully!</h2>
            <p className="text-sm text-gray-500 mb-4">
              Your order has been confirmed. You'll receive an update soon.
            </p>
            <div className="bg-gray-50 rounded-lg px-4 py-3 mb-6 inline-block">
              <p className="text-xs text-gray-400 uppercase tracking-wide font-semibold">Order ID</p>
              <p className="text-lg font-bold text-[#005274] font-mono">{orderId}</p>
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3 text-sm text-gray-600 bg-gray-50 rounded-lg px-4 py-3">
                <FiPackage className="text-[#005274] text-lg shrink-0" />
                <span>Payment Mode: <strong>{paymentMode === 'Razorpay' ? 'Razorpay Online (Paid)' : 'Cash on Delivery (COD)'}</strong></span>
              </div>
              <div className="flex items-center gap-3 text-sm text-gray-600 bg-gray-50 rounded-lg px-4 py-3">
                <FiTruck className="text-[#388E3C] text-lg shrink-0" />
                <span>Expected delivery in <strong>3-5 business days</strong></span>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 mt-6">
              <button
                onClick={() => navigate('/profile?tab=orders')}
                className="flex-1 text-sm font-bold text-[#005274] border-2 border-[#005274] py-3 rounded-lg hover:bg-sky-50 transition"
              >
                View Orders
              </button>
              <button
                onClick={() => navigate('/products')}
                className="flex-1 text-sm font-bold text-white bg-[#005274] hover:bg-[#00415c] py-3 rounded-lg transition"
              >
                Continue Shopping
              </button>
            </div>
          </motion.div>
        </div>
      </>
    );
  }

  const handleStepClick = (stepId) => {
    if (orderDone || placing) return;
    if (stepId === 1) {
      navigate('/cart');
    }
  };

  const activeAddress = addresses[selectedIdx] || null;
  const isAddressReady = Boolean(activeAddress) && !showAddForm && editingIdx === null;

  return (
    <>
      <StepBar current={2} orderDone={orderDone} onStepClick={handleStepClick} />
      <div className="min-h-screen bg-[#f1f3f6] py-5 pb-24 lg:pb-8">
        <div className="max-w-6xl mx-auto px-3 sm:px-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">

            {/* ════ 1. DELIVERY ADDRESS ════ */}
            <div className="lg:col-span-8 lg:col-start-1 lg:row-start-1 bg-white rounded-xl shadow-sm border border-gray-200/70 overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-50/90 border-b border-gray-200/70">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 bg-[#005274] text-white">
                      <FiMapPin className="text-[11px]" />
                    </span>
                    <span className="text-xs sm:text-sm font-bold uppercase tracking-wide text-slate-800">
                      Delivery Address
                    </span>
                  </div>

                  {!showAddForm && (
                    <button
                      type="button"
                      disabled={placing}
                      onClick={() => {
                        setShowAddForm(true);
                        setEditingIdx(null);
                        setShowAllAddresses(false);
                      }}
                      className="flex items-center gap-1 text-[11px] sm:text-xs font-bold bg-white text-[#005274] border border-[#005274]/30 px-2.5 py-1 rounded-md hover:bg-[#005274] hover:text-white disabled:opacity-50 transition shrink-0"
                    >
                      <FiPlus className="text-xs" /> Add New
                    </button>
                  )}
                </div>

                {/* Body */}
                <div className="px-3.5 sm:px-4 py-3 space-y-2.5">
                  {/* Recently used address (no dropdown) */}
                  {activeAddress && !showAddForm && editingIdx === null && (
                    <div className="space-y-2">
                      {addresses.length > 1 && (
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                            Recently Used
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowAllAddresses((prev) => !prev)}
                            className="text-[11px] font-bold text-[#005274] hover:underline"
                          >
                            {showAllAddresses ? 'Hide other addresses' : `Other saved (${addresses.length - 1})`}
                          </button>
                        </div>
                      )}

                      <AddressCard
                        address={activeAddress}
                        selected={true}
                        onSelect={() => { }}
                        onEdit={() => {
                          setEditingIdx(selectedIdx);
                          setShowAddForm(false);
                        }}
                      />

                      {showAllAddresses && addresses.length > 1 && (
                        <div className="pt-2 space-y-2 border-t border-gray-100">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                            Saved Addresses
                          </p>
                          {addresses.map((addr, idx) =>
                            idx === selectedIdx ? null : (
                              <AddressCard
                                key={idx}
                                address={addr}
                                selected={false}
                                onSelect={() => handleSelectRecentAddress(idx)}
                                onEdit={() => {
                                  setEditingIdx(idx);
                                  setShowAddForm(false);
                                  setShowAllAddresses(false);
                                }}
                              />
                            )
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Edit form for existing address */}
                  {editingIdx !== null && (
                    <div className="border border-[#005274] rounded-lg p-3.5 sm:p-5 bg-sky-50/30">
                      <h4 className="text-sm font-bold text-gray-700 mb-4 flex items-center gap-2">
                        <FiEdit2 className="text-[#005274]" /> Edit Address
                      </h4>
                      <AddressForm
                        initial={addresses[editingIdx]}
                        onSave={handleSaveAddress}
                        onCancel={() => setEditingIdx(null)}
                      />
                    </div>
                  )}

                  {/* Add new address form */}
                  {showAddForm && editingIdx === null && (
                    <div className="border border-[#005274] rounded-lg p-3.5 sm:p-5 bg-sky-50/30">
                      <h4 className="text-sm font-bold text-gray-700 mb-4 flex items-center gap-2">
                        <FiPlus className="text-[#005274]" /> Add New Address
                      </h4>
                      <AddressForm
                        onSave={handleSaveAddress}
                        onCancel={addresses.length > 0 ? () => setShowAddForm(false) : undefined}
                      />
                    </div>
                  )}
                </div>
            </div>

            {/* ════ 2. ORDER SUMMARY SIDEBAR (PRICE DETAILS) ════ */}
            <div className="lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-36 space-y-3">
              <OrderSummary
                items={items}
                subtotal={subtotal}
                couponDiscount={couponDiscount}
                shipping={shipping}
                delZone={delZone}
              />

              {/* Mini product list */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200/70 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-100">
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                    {items.reduce((s, i) => s + i.quantity, 0)} Item{items.reduce((s, i) => s + i.quantity, 0) > 1 ? 's' : ''} in Cart
                  </h4>
                </div>
                <div className="divide-y divide-gray-50 max-h-[40vh] overflow-y-auto">
                  {items.map((item) => {
                    const itemKey = item._id || item.id || item.name;
                    return (
                      <div key={itemKey} className="flex items-center gap-3 px-4 py-3">
                        <img
                          src={getMediaUrl(item.image)}
                          alt={item.name}
                          onError={(e) => { e.target.src = '/favicon.svg'; }}
                          className="w-10 h-10 object-contain bg-gray-50 rounded-lg border border-gray-100 p-0.5 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-gray-700 line-clamp-1">{item.name}</p>
                          <p className="text-xs text-gray-400">Qty: {item.quantity}</p>
                        </div>
                        <span className="text-xs font-bold text-gray-700 shrink-0">
                          ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* ════ 3. PAYMENT OPTIONS (AFTER PRICE DETAILS ON MOBILE, BELOW ADDRESS ON DESKTOP) ════ */}
            <div className="lg:col-span-8 lg:col-start-1 lg:row-start-2 bg-white rounded-xl shadow-sm border border-gray-200/70 overflow-hidden">
                <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-slate-50/90 border-b border-gray-200/70">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 bg-[#005274] text-white">
                      ₹
                    </span>
                    <span className="text-xs sm:text-sm font-bold uppercase tracking-wide text-slate-800">
                      Payment Options
                    </span>
                  </div>
                </div>

                <div className="px-4 sm:px-6 py-4 sm:py-5">
                  {!isAddressReady && (
                    <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
                      <FiAlertCircle className="text-sm shrink-0" />
                      <span>Please save your delivery address above before completing payment.</span>
                    </div>
                  )}

                  {/* Option 1: Razorpay Online Payment */}
                  <div
                    onClick={() => setPaymentMode('Razorpay')}
                    className={`border-2 rounded-xl p-3.5 sm:p-4 cursor-pointer transition-all mb-3 ${paymentMode === 'Razorpay'
                      ? 'border-[#005274] bg-sky-50/40 shadow-xs'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                      }`}
                  >
                    <div className="flex items-start gap-2.5 sm:gap-3">
                      <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${paymentMode === 'Razorpay' ? 'border-[#005274]' : 'border-gray-300'}`}>
                        {paymentMode === 'Razorpay' && <div className="w-2 h-2 rounded-full bg-[#005274]" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold text-gray-900">Razorpay Online Payment</p>
                          <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                            Instant &amp; Secure
                          </span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                          Pay securely via <strong>UPI (GPay, PhonePe, Paytm)</strong>, Credit/Debit Cards, Net Banking &amp; Wallets.
                        </p>
                      </div>
                      <div className="shrink-0 hidden sm:flex items-center gap-1 bg-sky-50 px-2.5 py-1 rounded border border-sky-200">
                        <span className="text-[10px] font-black text-[#005274]">RAZORPAY</span>
                      </div>
                    </div>
                  </div>

                  {/* Option 2: Cash on Delivery */}
                  <div
                    onClick={() => setPaymentMode('COD')}
                    className={`border-2 rounded-xl p-3.5 sm:p-4 cursor-pointer transition-all mb-4 ${paymentMode === 'COD'
                      ? 'border-[#005274] bg-sky-50/40 shadow-xs'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                      }`}
                  >
                    <div className="flex items-start gap-2.5 sm:gap-3">
                      <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${paymentMode === 'COD' ? 'border-[#005274]' : 'border-gray-300'}`}>
                        {paymentMode === 'COD' && <div className="w-2 h-2 rounded-full bg-[#005274]" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-gray-900">Cash on Delivery (COD)</p>
                        <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                          Pay with cash when your order is delivered to your doorstep.
                        </p>
                      </div>
                      <div className="shrink-0 hidden sm:block font-extrabold text-xs text-gray-700 bg-gray-100 px-2.5 py-1 rounded border border-gray-200">
                        COD
                      </div>
                    </div>
                  </div>

                  {/* Order summary inline */}
                  <div className="bg-gray-50 rounded-lg px-4 py-3 mb-0 lg:mb-5 text-sm">
                    <div className="flex justify-between font-bold text-gray-900">
                      <span>Amount Payable</span>
                      <span>₹{total.toLocaleString('en-IN')}</span>
                    </div>
                    <p className="text-xs text-gray-400 mt-1">
                      Inclusive of all taxes and delivery charges
                    </p>
                  </div>

                  <div className="hidden lg:flex items-center">
                    <button
                      onClick={handlePlaceOrder}
                      disabled={placing || !isAddressReady}
                      className="flex items-center justify-center gap-2 bg-[#005274] hover:bg-[#00415c] disabled:bg-[#005274]/40 disabled:cursor-not-allowed text-white font-bold text-sm px-10 py-3.5 rounded-lg transition uppercase tracking-wide w-full sm:w-auto"
                    >
                      {placing ? (
                        <>
                          <FiLoader className="animate-spin" /> {paymentMode === 'Razorpay' ? 'Opening Razorpay...' : 'Placing Order...'}
                        </>
                      ) : (
                        <>
                          <FiCheck className="shrink-0" /> {paymentMode === 'Razorpay' ? `Pay Online via Razorpay — ₹${total.toLocaleString('en-IN')}` : `Confirm Order (COD) — ₹${total.toLocaleString('en-IN')}`}
                        </>
                      )}
                    </button>
                  </div>
                </div>
            </div>

          </div>
        </div>
      </div>

      {/* ════ FIXED BOTTOM PAY BAR (MOBILE / TABLET) ════ */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-gray-200 px-3 sm:px-4 py-2.5 z-40 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        <div className="max-w-6xl mx-auto">
          <button
            type="button"
            onClick={handlePlaceOrder}
            disabled={placing || !isAddressReady}
            className="flex items-center justify-center gap-2 bg-[#005274] hover:bg-[#00415c] disabled:bg-[#005274]/40 disabled:cursor-not-allowed text-white font-bold text-xs sm:text-sm px-4 py-3.5 rounded-xl transition uppercase tracking-wide w-full shadow-md"
          >
            {placing ? (
              <>
                <FiLoader className="animate-spin shrink-0" /> {paymentMode === 'Razorpay' ? 'Opening Razorpay...' : 'Placing Order...'}
              </>
            ) : (
              <>
                <FiCheck className="shrink-0" /> {paymentMode === 'Razorpay' ? `Pay Online via Razorpay — ₹${total.toLocaleString('en-IN')}` : `Confirm Order (COD) — ₹${total.toLocaleString('en-IN')}`}
              </>
            )}
          </button>
        </div>
      </div>
    </>
  );
}

