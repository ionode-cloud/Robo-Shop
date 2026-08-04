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
  { id: 2, label: 'Address' },
  { id: 3, label: 'Shipping' },
  { id: 4, label: 'Payment' },
  { id: 5, label: 'Review' },
];

function StepBar({ current }) {
  return (
    <div className="bg-[#2563eb] text-white px-5 py-3">
      <div className="max-w-6xl mx-auto flex items-center gap-0">
        {STEPS.map((step, i) => (
          <div key={step.id} className="flex items-center flex-1 last:flex-none">
            <div className={`flex items-center gap-2 ${step.id === current ? 'opacity-100' : step.id < current ? 'opacity-100' : 'opacity-50'}`}>
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold border-2 shrink-0 ${
                step.id < current
                  ? 'bg-white border-white text-[#2563eb]'
                  : step.id === current
                  ? 'bg-white border-white text-[#2563eb]'
                  : 'border-white/60 text-white/60'
              }`}>
                {step.id < current ? <FiCheck className="text-[10px]" /> : step.id}
              </div>
              <span className={`text-xs font-bold uppercase tracking-wide hidden sm:block ${step.id === current ? 'text-white' : step.id < current ? 'text-white' : 'text-white/60'}`}>
                {step.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-[1px] mx-3 ${step.id < current ? 'bg-white' : 'bg-white/30'}`} />
            )}
          </div>
        ))}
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
      <div className="border border-dashed border-[#2563eb] rounded-lg p-4 bg-blue-50/50">
        <p className="text-sm font-semibold text-gray-700 mb-1">
          📍 Where do you want us to deliver the order?
        </p>
        <p className="text-xs text-gray-500 mb-3">
          Use your current location to auto-fill the address, or fill manually below.
        </p>
        <button
          onClick={fetchLocation}
          disabled={locating}
          className="flex items-center gap-2 bg-[#2563eb] hover:bg-blue-700 disabled:bg-blue-300 text-white text-xs font-bold px-5 py-2.5 rounded-lg transition"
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
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#2563eb] ${errors.name ? 'border-red-400' : 'border-gray-300'}`}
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
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#2563eb] ${errors.phone ? 'border-red-400' : 'border-gray-300'}`}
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
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#2563eb] ${errors.pincode ? 'border-red-400' : 'border-gray-300'}`}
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
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#2563eb] ${errors.city ? 'border-red-400' : 'border-gray-300'}`}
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
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#2563eb] ${errors.state ? 'border-red-400' : 'border-gray-300'}`}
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
          className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#2563eb] ${errors.flat ? 'border-red-400' : 'border-gray-300'}`}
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
          className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#2563eb] ${errors.area ? 'border-red-400' : 'border-gray-300'}`}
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
            className="w-full text-sm px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-[#2563eb]"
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
            className="w-full text-sm px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-[#2563eb]"
          />
        </div>
      </div>

      {/* Address Type */}
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-2">Type of Address</label>
        <div className="flex gap-3">
          {['Home', 'Work', 'Other'].map(t => (
            <button
              key={t}
              onClick={() => set('type', t)}
              className={`flex items-center gap-1.5 text-xs font-semibold px-4 py-2 border rounded-lg transition ${
                form.type === t
                  ? 'border-[#2563eb] text-[#2563eb] bg-blue-50'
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
      <div className="flex gap-3 pt-2">
        <button
          onClick={handleSave}
          className="bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm px-8 py-3 rounded-lg transition uppercase tracking-wide"
        >
          Save and Deliver Here
        </button>
        {onCancel && (
          <button
            onClick={onCancel}
            className="text-sm font-semibold text-gray-500 hover:text-gray-700 px-4 py-3 border border-gray-300 rounded-lg transition"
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
      className={`border rounded-lg p-4 cursor-pointer transition-all ${
        selected
          ? 'border-[#2563eb] bg-blue-50/40'
          : 'border-gray-200 hover:border-gray-300 bg-white'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className={`mt-0.5 w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${selected ? 'border-[#2563eb]' : 'border-gray-300'}`}>
          {selected && <div className="w-2 h-2 rounded-full bg-[#2563eb]" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-sm font-bold text-gray-800">{address.name}</span>
            <span className="text-xs text-gray-500">{address.phone}</span>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 border border-gray-300 rounded-lg text-gray-500 uppercase">
              <TypeIcon className="text-[10px]" /> {address.type}
            </span>
          </div>
          <p className="text-sm text-gray-600 leading-relaxed">
            {address.flat}, {address.area}
            {address.landmark ? `, ${address.landmark}` : ''}
            <br />
            {address.city}, {address.state} — <span className="font-semibold">{address.pincode}</span>
          </p>
          {address.altPhone && (
            <p className="text-xs text-gray-400 mt-1">Alt: {address.altPhone}</p>
          )}
        </div>
        <button
          onClick={e => { e.stopPropagation(); onEdit(); }}
          className="shrink-0 flex items-center gap-1 text-xs font-bold text-[#2563eb] hover:underline"
        >
          <FiEdit2 className="text-xs" /> Edit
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
  const productDiscount = items.reduce((s, i) => s + ((i.oldPrice ? i.oldPrice - i.price : 0) * i.quantity), 0);
  const total = subtotal - couponAmt + shipping;

  return (
    <div className="bg-white rounded-lg shadow-sm overflow-hidden sticky top-24">
      <div className="bg-gray-50 px-5 py-3 border-b border-gray-100">
        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">
          Price Details
        </h3>
      </div>
      <div className="px-5 py-4 space-y-3 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-700">
            Price ({items.reduce((s, i) => s + i.quantity, 0)} items)
          </span>
          <span>₹{items.reduce((s, i) => s + (i.oldPrice || i.price) * i.quantity, 0).toLocaleString('en-IN')}</span>
        </div>
        {productDiscount > 0 && (
          <div className="flex justify-between text-[#388E3C]">
            <span>Discount</span>
            <span>− ₹{productDiscount.toLocaleString('en-IN')}</span>
          </div>
        )}
        {couponAmt > 0 && (
          <div className="flex justify-between text-[#388E3C]">
            <span>Coupon Discount</span>
            <span>− ₹{couponAmt.toLocaleString('en-IN')}</span>
          </div>
        )}
        <div className="flex justify-between items-center">
          <div className="flex flex-col">
            <span className="text-gray-700 font-medium">Delivery Charges</span>
            {delZone && delZone !== 'Rest of India' && (
              <span className="text-[10px] text-gray-400 font-semibold">District: {delZone}</span>
            )}
          </div>
          <span className={shipping === 0 ? 'text-[#388E3C] font-bold' : 'font-bold text-gray-900'}>
            {shipping === 0 ? 'FREE' : `₹${shipping}`}
          </span>
        </div>
        <div className="border-t border-dashed border-gray-200 pt-3 flex justify-between font-bold text-base">
          <span>Total Amount</span>
          <span>₹{total.toLocaleString('en-IN')}</span>
        </div>
        {(productDiscount + couponAmt) > 0 && (
          <p className="text-sm text-[#388E3C] font-semibold">
            You will save ₹{(productDiscount + couponAmt).toLocaleString('en-IN')} on this order
          </p>
        )}
      </div>
      {/* Secure */}
      <div className="border-t border-gray-100 px-5 py-3 flex items-center gap-2">
        <FiShield className="text-gray-400 text-sm" />
        <span className="text-xs text-gray-400">Safe and Secure Payments.</span>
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
      return JSON.parse(localStorage.getItem('user_data') || localStorage.getItem('user') || 'null');
    } catch {
      return null;
    }
  });

  const [step, setStep] = useState(2); // 2=Address, 3=Payment, 4=Summary
  const [addresses, setAddresses] = useState(loadAddresses);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showAddForm, setShowAddForm] = useState(addresses.length === 0);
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
      updated = [...addresses];
      updated[editingIdx] = addressData;
      setEditingIdx(null);
    } else {
      updated = [...addresses, addressData];
      setSelectedIdx(updated.length - 1);
    }
    setAddresses(updated);
    saveAddresses(updated);
    setShowAddForm(false);
  };

  const handleDeleteAddress = (idx) => {
    const updated = addresses.filter((_, i) => i !== idx);
    setAddresses(updated);
    saveAddresses(updated);
    setSelectedIdx(Math.max(0, idx - 1));
  };

  const handlePlaceOrder = async () => {
    setPlacing(true);
    try {
      for (const item of items) {
        if (item.quantity > 10) {
          alert(`Maximum 10 units can be purchased per product ('${item.name}').`);
          setPlacing(false);
          return;
        }
        if (item.stockQty !== undefined && item.quantity > item.stockQty) {
          alert(`Only ${item.stockQty} items are available in stock for '${item.name}'.`);
          setPlacing(false);
          return;
        }
      }

      const token = localStorage.getItem('user_token');
      const selectedAddress = addresses[selectedIdx];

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
              setStep(4);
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
            color: '#2563EB'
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
      setStep(4);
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
        <StepBar current={4} />
        <div className="min-h-[70vh] bg-[#f1f3f6] flex items-center justify-center py-10 px-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-lg shadow-sm max-w-md w-full px-8 py-10 text-center"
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
              <p className="text-lg font-bold text-[#2563eb] font-mono">{orderId}</p>
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3 text-sm text-gray-600 bg-gray-50 rounded-lg px-4 py-3">
                <FiPackage className="text-[#2563eb] text-lg shrink-0" />
                <span>Payment Mode: <strong>{paymentMode === 'Razorpay' ? 'Razorpay Online (Paid)' : 'Cash on Delivery (COD)'}</strong></span>
              </div>
              <div className="flex items-center gap-3 text-sm text-gray-600 bg-gray-50 rounded-lg px-4 py-3">
                <FiTruck className="text-[#388E3C] text-lg shrink-0" />
                <span>Expected delivery in <strong>3-5 business days</strong></span>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => navigate('/profile?tab=orders')}
                className="flex-1 text-sm font-bold text-[#2563eb] border-2 border-[#2563eb] py-3 rounded-lg hover:bg-blue-50 transition"
              >
                View Orders
              </button>
              <button
                onClick={() => navigate('/products')}
                className="flex-1 text-sm font-bold text-white bg-primary-600 hover:bg-primary-700 py-3 rounded-lg transition"
              >
                Continue Shopping
              </button>
            </div>
          </motion.div>
        </div>
      </>
    );
  }

  return (
    <>
      <StepBar current={step} />
      <div className="min-h-screen bg-[#f1f3f6] py-5">
        <div className="max-w-6xl mx-auto px-3 sm:px-4">
          <div className="flex flex-col lg:flex-row gap-4 items-start">

            {/* ── MAIN CONTENT ── */}
            <div className="flex-1 min-w-0 space-y-3">

              {/* ════ STEP 2: ADDRESS ════ */}
              <div className={`bg-white rounded-lg shadow-sm overflow-hidden ${step > 2 ? 'opacity-60' : ''}`}>
                {/* Header */}
                <div className={`flex items-center justify-between px-6 py-4 ${step === 2 ? 'bg-[#2563eb]' : 'bg-white border-b border-gray-100'}`}>
                  <div className="flex items-center gap-3">
                    <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${step === 2 ? 'bg-white text-[#2563eb]' : step > 2 ? 'bg-[#388E3C] text-white' : 'bg-gray-200 text-gray-600'}`}>
                      {step > 2 ? <FiCheck /> : '2'}
                    </span>
                    <span className={`text-sm font-bold uppercase tracking-wide ${step === 2 ? 'text-white' : 'text-gray-700'}`}>
                      Delivery Address
                    </span>
                    {step > 2 && addresses[selectedIdx] && (
                      <span className="text-xs text-gray-500 ml-2 truncate max-w-xs hidden sm:block">
                        {addresses[selectedIdx].flat}, {addresses[selectedIdx].area}, {addresses[selectedIdx].city}
                      </span>
                    )}
                  </div>
                  {step > 2 && (
                    <button
                      onClick={() => setStep(2)}
                      className="text-xs font-bold text-[#2563eb] border border-[#2563eb] px-3 py-1 rounded-lg hover:bg-blue-50 transition"
                    >
                      CHANGE
                    </button>
                  )}
                </div>

                {/* Body: only show when on step 2 */}
                <AnimatePresence>
                  {step === 2 && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="px-6 py-5 space-y-4"
                    >
                      {/* Saved addresses */}
                      {addresses.length > 0 && !showAddForm && editingIdx === null && (
                        <div className="space-y-4">
                          {/* Dropdown Address Selector */}
                          <div className="bg-gray-50 p-4 border border-gray-200 rounded-xl">
                            <label htmlFor="address-select-dropdown" className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                              Select Delivery Address from Dropdown
                            </label>
                            <select
                              id="address-select-dropdown"
                              value={selectedIdx}
                              onChange={(e) => setSelectedIdx(Number(e.target.value))}
                              className="w-full text-sm px-3.5 py-3 border border-gray-200 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] font-semibold text-gray-700 transition"
                            >
                              {addresses.map((addr, idx) => (
                                <option key={idx} value={idx}>
                                  [{addr.type}] {addr.name} — {addr.flat}, {addr.city} ({addr.phone})
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Visual cards list */}
                          <div className="space-y-3">
                            {addresses.map((addr, idx) => (
                              <AddressCard
                                key={idx}
                                address={addr}
                                selected={selectedIdx === idx}
                                onSelect={() => setSelectedIdx(idx)}
                                onEdit={() => {
                                  setEditingIdx(idx);
                                  setShowAddForm(false);
                                }}
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Edit form for existing address */}
                      {editingIdx !== null && (
                        <div className="border border-[#2563eb] rounded-lg p-5 bg-blue-50/20">
                          <h4 className="text-sm font-bold text-gray-700 mb-4 flex items-center gap-2">
                            <FiEdit2 className="text-[#2563eb]" /> Edit Address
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
                        <div className="border border-[#2563eb] rounded-lg p-5 bg-blue-50/20">
                          <h4 className="text-sm font-bold text-gray-700 mb-4 flex items-center gap-2">
                            <FiPlus className="text-[#2563eb]" /> Add New Address
                          </h4>
                          <AddressForm
                            onSave={handleSaveAddress}
                            onCancel={addresses.length > 0 ? () => setShowAddForm(false) : undefined}
                          />
                        </div>
                      )}

                      {/* Add address button */}
                      {!showAddForm && editingIdx === null && (
                        <button
                          onClick={() => setShowAddForm(true)}
                          className="flex items-center gap-2 text-sm font-bold text-[#2563eb] border-2 border-dashed border-[#2563eb] w-full py-3 rounded-lg hover:bg-blue-50 transition justify-center"
                        >
                          <FiPlus className="text-base" />
                          Add New Address
                        </button>
                      )}

                      {/* Continue with selected */}
                      {addresses.length > 0 && !showAddForm && editingIdx === null && (
                        <button
                          onClick={() => setStep(3)}
                          className="bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm px-10 py-3 rounded-lg transition uppercase tracking-wide mt-2"
                        >
                          Deliver Here
                        </button>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* ════ STEP 3: PAYMENT ════ */}
              <div className={`bg-white rounded-lg shadow-sm overflow-hidden ${step < 3 ? 'opacity-50 pointer-events-none' : step > 3 ? 'opacity-60' : ''}`}>
                <div className={`flex items-center justify-between px-6 py-4 ${step === 3 ? 'bg-[#2563eb]' : 'bg-white border-b border-gray-100'}`}>
                  <div className="flex items-center gap-3">
                    <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${step === 3 ? 'bg-white text-[#2563eb]' : step > 3 ? 'bg-[#388E3C] text-white' : 'bg-gray-200 text-gray-600'}`}>
                      {step > 3 ? <FiCheck /> : '3'}
                    </span>
                    <span className={`text-sm font-bold uppercase tracking-wide ${step === 3 ? 'text-white' : 'text-gray-700'}`}>
                      Payment Options
                    </span>
                    {step > 3 && (
                      <span className="text-xs text-gray-500 ml-2">Cash on Delivery</span>
                    )}
                  </div>
                  {step > 3 && (
                    <button
                      onClick={() => setStep(3)}
                      className="text-xs font-bold text-[#2563eb] border border-[#2563eb] px-3 py-1 rounded-lg hover:bg-blue-50 transition"
                    >
                      CHANGE
                    </button>
                  )}
                </div>

                <AnimatePresence>
                  {step === 3 && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="px-6 py-5"
                    >
                      {/* Option 1: Razorpay Online Payment */}
                      <div
                        onClick={() => setPaymentMode('Razorpay')}
                        className={`border-2 rounded-xl p-4 cursor-pointer transition-all mb-3 ${
                          paymentMode === 'Razorpay'
                            ? 'border-primary-600 bg-primary-50/40 shadow-xs'
                            : 'border-gray-200 hover:border-gray-300 bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${paymentMode === 'Razorpay' ? 'border-primary-600' : 'border-gray-300'}`}>
                            {paymentMode === 'Razorpay' && <div className="w-2 h-2 rounded-full bg-primary-600" />}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-bold text-gray-900">Razorpay Online Payment</p>
                              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                                Instant &amp; Secure
                              </span>
                            </div>
                            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                              Pay securely via <strong>UPI (GPay, PhonePe, Paytm)</strong>, Credit/Debit Cards, Net Banking &amp; Wallets.
                            </p>
                          </div>
                          <div className="shrink-0 flex items-center gap-1 bg-blue-50 px-2.5 py-1 rounded border border-blue-100">
                            <span className="text-[10px] font-black text-blue-700">RAZORPAY</span>
                          </div>
                        </div>
                      </div>

                      {/* Option 2: Cash on Delivery */}
                      <div
                        onClick={() => setPaymentMode('COD')}
                        className={`border-2 rounded-xl p-4 cursor-pointer transition-all mb-4 ${
                          paymentMode === 'COD'
                            ? 'border-primary-600 bg-primary-50/40 shadow-xs'
                            : 'border-gray-200 hover:border-gray-300 bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${paymentMode === 'COD' ? 'border-primary-600' : 'border-gray-300'}`}>
                            {paymentMode === 'COD' && <div className="w-2 h-2 rounded-full bg-primary-600" />}
                          </div>
                          <div className="flex-1">
                            <p className="text-sm font-bold text-gray-900">Cash on Delivery (COD)</p>
                            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                              Pay with cash when your order is delivered to your doorstep.
                            </p>
                          </div>
                          <div className="shrink-0 font-extrabold text-xs text-gray-700 bg-gray-100 px-2.5 py-1 rounded border border-gray-200">
                            COD
                          </div>
                        </div>
                      </div>

                      {/* Order summary inline */}
                      <div className="bg-gray-50 rounded-lg px-4 py-3 mb-5 text-sm">
                        <div className="flex justify-between font-bold text-gray-900">
                          <span>Amount Payable</span>
                          <span>₹{total.toLocaleString('en-IN')}</span>
                        </div>
                        <p className="text-xs text-gray-400 mt-1">
                          Inclusive of all taxes and delivery charges
                        </p>
                      </div>

                      <button
                        onClick={handlePlaceOrder}
                        disabled={placing}
                        className="flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 disabled:bg-primary-300 text-white font-bold text-sm px-10 py-3.5 rounded-lg transition uppercase tracking-wide w-full sm:w-auto"
                      >
                        {placing ? (
                          <>
                            <FiLoader className="animate-spin" /> {paymentMode === 'Razorpay' ? 'Opening Razorpay...' : 'Placing Order...'}
                          </>
                        ) : (
                          <>
                            <FiCheck /> {paymentMode === 'Razorpay' ? `Pay Online via Razorpay — ₹${total.toLocaleString('en-IN')}` : `Confirm Order (COD) — ₹${total.toLocaleString('en-IN')}`}
                          </>
                        )}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

            </div>

            {/* ── ORDER SUMMARY SIDEBAR ── */}
            <div className="w-full lg:w-72 shrink-0">
              <OrderSummary
                items={items}
                subtotal={subtotal}
                couponDiscount={couponDiscount}
                shipping={shipping}
                delZone={delZone}
              />

              {/* Mini product list */}
              <div className="bg-white rounded-lg shadow-sm mt-3 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-100">
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                    {items.reduce((s, i) => s + i.quantity, 0)} Item{items.reduce((s, i) => s + i.quantity, 0) > 1 ? 's' : ''} in Cart
                  </h4>
                </div>
                <div className="divide-y divide-gray-50">
                  {items.map((item) => {
                    const itemKey = item._id || item.id || item.name;
                    return (
                      <div key={itemKey} className="flex items-center gap-3 px-4 py-3">
                        <img
                          src={getMediaUrl(item.image)}
                          alt={item.name}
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

          </div>
        </div>
      </div>
    </>
  );
}

