import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSave, FiInfo, FiSliders, FiTag, FiRefreshCw, FiImage, FiUploadCloud, FiTrash2, FiPlus, FiZap, FiAward } from 'react-icons/fi';
import AdminHeader from '../../components/admin/AdminHeader';
import api, { getMediaUrl } from '../../lib/api';

const AUTH = () => ({ Authorization: `Bearer ${localStorage.getItem('admin_token')}` });

const formatDateTimeLocal = (dateStr) => {
  if (!dateStr) return '';
  return dateStr.substring(0, 16);
};

const GRADIENTS = [
  { name: 'Blue to Cyan', value: 'from-blue-600 to-cyan-500' },
  { name: 'Indigo to Blue', value: 'from-indigo-600 to-blue-500' },
  { name: 'Cyan to Teal', value: 'from-cyan-600 to-teal-500' },
  { name: 'Rose to Red', value: 'from-rose-600 to-red-500' },
  { name: 'Purple to Violet', value: 'from-purple-600 to-violet-500' },
  { name: 'Orange to Amber', value: 'from-orange-600 to-amber-500' },
  { name: 'Emerald to Green', value: 'from-emerald-600 to-green-500' },
  { name: 'Slate to Dark', value: 'from-slate-800 to-indigo-950' },
];

export default function AdminEditHome() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const [heroTag, setHeroTag] = useState('');
  const [heroTitle, setHeroTitle] = useState('');
  const [heroDescription, setHeroDescription] = useState('');
  const [autoplaySpeed, setAutoplaySpeed] = useState(5000);
  const [promoCards, setPromoCards] = useState([
    { title: '', subtitle: '', discount: '', icon: '', link: '', bg: '' },
    { title: '', subtitle: '', discount: '', icon: '', link: '', bg: '' },
    { title: '', subtitle: '', discount: '', icon: '', link: '', bg: '' }
  ]);

  // Slides array state
  const [slides, setSlides] = useState([
    { id: 1, tag: '', title: '', subtitle: '', description: '', cta: '', ctaLink: '', badge: '', bg: '', image: '', accentColor: '' }
  ]);

  // Active slide editor tab index
  const [activeSlideTab, setActiveSlideTab] = useState(0);
  
  // Track upload status per slide
  const [uploadingSlideIdx, setUploadingSlideIdx] = useState(null);

  // Mid-page promo countdown settings state
  const [megaSale, setMegaSale] = useState({
    tag: '',
    title: '',
    description: '',
    startDate: '',
    endDate: '',
    ctaText: '',
    ctaLink: ''
  });

  // Top Brands Manager state
  const [brands, setBrands] = useState([]);

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchHomeContent = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/content/home');
      const info = data.data || {};
      setHeroTag(info.heroTag || '');
      setHeroTitle(info.heroTitle || '');
      setHeroDescription(info.heroDescription || '');
      setAutoplaySpeed(info.autoplaySpeed || 5000);
      if (info.promoCards && info.promoCards.length > 0) {
        let list = [...info.promoCards];
        while (list.length < 3) {
          if (list.length === 2) {
            list.push({
              title: 'Robotics Kits',
              subtitle: 'Learn & Build',
              discount: 'Kits from ₹1999',
              icon: '🤖',
              link: '/products?category=Robotics',
              bg: 'from-cyan-600 to-teal-500'
            });
          } else {
            list.push({ title: '', subtitle: '', discount: '', icon: '', link: '', bg: '' });
          }
        }
        setPromoCards(list.slice(0, 3));
      } else {
        setPromoCards([
          { title: 'Wireless Modules', subtitle: 'WiFi & Bluetooth', discount: 'Up to 35% OFF', icon: '📶', link: '/products?category=Modules', bg: 'from-blue-600 to-cyan-500' },
          { title: 'Sensors Collection', subtitle: 'Smart Sensing', discount: 'Starting ₹59', icon: '📡', link: '/products?category=Sensors', bg: 'from-indigo-600 to-blue-500' },
          { title: 'Robotics Kits', subtitle: 'Learn & Build', discount: 'Kits from ₹1999', icon: '🤖', link: '/products?category=Robotics', bg: 'from-cyan-600 to-teal-500' }
        ]);
      }
      if (info.slides && info.slides.length > 0) {
        setSlides(info.slides);
      }
      setMegaSale({
        tag: info.megaSale?.tag || 'Limited Time Offer',
        title: info.megaSale?.title || 'Robo-Shop Mega Sale',
        description: info.megaSale?.description || 'Get huge discounts on IoT Components, Microcontrollers & Robotics Kits!',
        startDate: info.megaSale?.startDate || '2026-07-06T00:00:00',
        endDate: info.megaSale?.endDate || '2026-12-31T23:59:59',
        ctaText: info.megaSale?.ctaText || 'Shop Now — Save Big!',
        ctaLink: info.megaSale?.ctaLink || '/products'
      });
      setBrands(info.brands || [
        { name: 'Arduino', icon: '♾️', color: 'from-teal-500 to-cyan-600', desc: 'Microcontrollers & Shields', items: 24 },
        { name: 'Espressif', icon: '🔲', color: 'from-blue-500 to-indigo-600', desc: 'ESP32 & ESP8266 Chips', items: 15 },
        { name: 'Adafruit', icon: '🌸', color: 'from-pink-500 to-rose-600', desc: 'Sensors & Breakouts', items: 18 },
        { name: 'SparkFun', icon: '🔥', color: 'from-red-500 to-orange-600', desc: 'Prototyping boards', items: 12 },
        { name: 'Generic', icon: '⚙️', color: 'from-gray-500 to-gray-700', desc: 'Essential IoT spares', items: 42 }
      ]);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to fetch home configurations', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHomeContent();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/admin/content/home', {
        data: {
          heroTag,
          heroTitle,
          heroDescription,
          autoplaySpeed: Number(autoplaySpeed),
          promoCards,
          slides,
          megaSale,
          brands
        }
      }, { headers: AUTH() });
      notify('Home page configuration saved successfully!');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to save configurations', 'error');
    } finally {
      setSaving(false);
    }
  };

  const updatePromoCard = (index, field, value) => {
    const updated = [...promoCards];
    updated[index] = { ...updated[index], [field]: value };
    setPromoCards(updated);
  };

  const addBrand = () => {
    setBrands(p => [
      ...p,
      { name: '', icon: '⚙️', color: 'from-blue-500 to-indigo-600', desc: '', items: 0 }
    ]);
  };

  const deleteBrand = (index) => {
    setBrands(p => p.filter((_, idx) => idx !== index));
  };

  const updateBrandField = (index, field, value) => {
    setBrands(p => p.map((b, idx) => idx === index ? { ...b, [field]: value } : b));
  };

  const updateSlideField = (index, field, value) => {
    const updated = [...slides];
    updated[index] = { ...updated[index], [field]: value };
    setSlides(updated);
  };

  const addNewSlide = () => {
    if (slides.length >= 8) {
      notify('Maximum of 8 slides allowed!', 'error');
      return;
    }
    const newSlide = {
      id: Date.now(),
      tag: 'New Offer',
      title: 'Promo Title',
      subtitle: 'Highlight Subtitle',
      description: 'Slide description goes here. Make it brief and engaging!',
      cta: 'Shop Now',
      ctaLink: '/products',
      badge: 'SALE',
      bg: 'from-[#0F172A] via-[#1e3a8a] to-[#2563eb]',
      image: '/favicon.svg',
      accentColor: '#06B6D4'
    };
    setSlides([...slides, newSlide]);
    setActiveSlideTab(slides.length); // Switch tab to newly added slide
    notify('New slide added! Click Save Settings to persist.');
  };

  const deleteSlide = (index) => {
    if (slides.length <= 1) {
      notify('You must keep at least one slide in the carousel!', 'error');
      return;
    }
    const updated = slides.filter((_, idx) => idx !== index);
    setSlides(updated);
    // Reset active tab if index goes out of range
    if (activeSlideTab >= updated.length) {
      setActiveSlideTab(updated.length - 1);
    }
    notify('Slide removed! Click Save Settings to persist.');
  };

  const handleImageUpload = async (index, file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please select an image file only.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      notify('Image size exceeds 2MB limit!', 'error');
      return;
    }

    setUploadingSlideIdx(index);
    const token = localStorage.getItem('admin_token');
    const formData = new FormData();
    formData.append('file', file);

    try {
      const { data } = await api.post('/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${token}`
        }
      });
      if (data.success) {
        updateSlideField(index, 'image', data.url);
        notify(`Slide #${index + 1} image uploaded successfully!`);
      }
    } catch (err) {
      notify(err.response?.data?.message || 'File upload failed', 'error');
    } finally {
      setUploadingSlideIdx(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <AdminHeader title="Home Page Editor" />

      {/* Toast Alert */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, x: '-50%' }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-4 left-1/2 z-50 px-4 py-2.5 rounded-xl shadow-lg font-semibold text-sm ${
              toast.type === 'error' ? 'bg-red-500 text-white' : 'bg-green-500 text-white'
            }`}
          >
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 p-6 w-full">
        {loading ? (
          <div className="flex items-center justify-center py-32">
            <div className="w-10 h-10 border-2 border-blue-200 border-t-blue-500 rounded-full animate-spin" />
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            
            {/* Swiper Carousel Slides Editor */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4 border-b border-gray-50 pb-3">
                <div className="flex items-center gap-2 text-primary-600 font-bold">
                  <FiImage className="text-lg" />
                  <h3 className="text-gray-800 text-base">Hero Carousel Slides</h3>
                </div>
                <span className="text-[11px] text-gray-400 font-medium">Replaces home page carousel slides dynamically</span>
              </div>

              {/* Tabs list & Actions */}
              <div className="flex items-center gap-2 border-b border-gray-100 pb-3 mb-5 flex-wrap">
                {slides.map((s, idx) => (
                  <button
                    key={s.id || idx}
                    type="button"
                    onClick={() => setActiveSlideTab(idx)}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      activeSlideTab === idx
                        ? 'bg-primary-600 text-white shadow-sm'
                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                    }`}
                  >
                    Slide #{idx + 1}
                  </button>
                ))}
                
                {/* Add Slide button */}
                <button
                  type="button"
                  onClick={addNewSlide}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-green-50 text-green-600 border border-green-200 hover:bg-green-100 transition-all flex items-center gap-1"
                >
                  <FiPlus className="text-sm" />
                  <span>Add Slide</span>
                </button>
              </div>

              {/* Active Tab Form Fields */}
              {slides[activeSlideTab] && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Slide Tagline Badge</label>
                      <input
                        type="text"
                        value={slides[activeSlideTab]?.tag || ''}
                        onChange={e => updateSlideField(activeSlideTab, 'tag', e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="e.g. Mega Sale"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Badge Accent / CTA Color</label>
                      <input
                        type="text"
                        value={slides[activeSlideTab]?.accentColor || ''}
                        onChange={e => updateSlideField(activeSlideTab, 'accentColor', e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 font-mono"
                        placeholder="e.g. #06B6D4"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Main Title</label>
                      <input
                        type="text"
                        value={slides[activeSlideTab]?.title || ''}
                        onChange={e => updateSlideField(activeSlideTab, 'title', e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="e.g. ESP32"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Subtitle Highlight</label>
                      <input
                        type="text"
                        value={slides[activeSlideTab]?.subtitle || ''}
                        onChange={e => updateSlideField(activeSlideTab, 'subtitle', e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="e.g. Development Kits"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="text-xs font-semibold text-gray-500 uppercase">Slide Description</label>
                      <textarea
                        rows={2}
                        value={slides[activeSlideTab]?.description || ''}
                        onChange={e => updateSlideField(activeSlideTab, 'description', e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 resize-none"
                        placeholder="Brief details describing this slide promo..."
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">CTA button Label</label>
                      <input
                        type="text"
                        value={slides[activeSlideTab]?.cta || ''}
                        onChange={e => updateSlideField(activeSlideTab, 'cta', e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="e.g. Shop Now"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">CTA Navigation Path / Link</label>
                      <input
                        type="text"
                        value={slides[activeSlideTab]?.ctaLink || ''}
                        onChange={e => updateSlideField(activeSlideTab, 'ctaLink', e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="e.g. /products?category=ESP32"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Gradient Background Classes (Tailwind)</label>
                      <input
                        type="text"
                        value={slides[activeSlideTab]?.bg || ''}
                        onChange={e => updateSlideField(activeSlideTab, 'bg', e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 font-mono"
                        placeholder="from-[#0F172A] via-[#1e3a8a] to-[#2563eb]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Sale Badge Overlay text</label>
                      <input
                        type="text"
                        value={slides[activeSlideTab]?.badge || ''}
                        onChange={e => updateSlideField(activeSlideTab, 'badge', e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="e.g. 40% OFF"
                      />
                    </div>

                    {/* Image field with dual upload or link inputs */}
                    <div className="md:col-span-2 border border-gray-100 bg-gray-50/30 p-4 rounded-2xl flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                      <div className="w-24 h-24 rounded-xl border border-gray-200 bg-white overflow-hidden shrink-0 flex items-center justify-center relative">
                        {slides[activeSlideTab]?.image ? (
                          <img
                            src={getMediaUrl(slides[activeSlideTab].image)}
                            alt="Slide preview"
                            className="w-full h-full object-contain p-2"
                          />
                        ) : (
                          <FiImage className="text-gray-300 text-3xl" />
                        )}
                        {uploadingSlideIdx === activeSlideTab && (
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 space-y-2.5 w-full">
                        <div>
                          <label className="text-[10px] font-bold text-gray-400 uppercase">Image URL or Local Asset path</label>
                          <input
                            type="text"
                            value={slides[activeSlideTab]?.image || ''}
                            onChange={e => updateSlideField(activeSlideTab, 'image', e.target.value)}
                            className="w-full pl-3 pr-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-0.5"
                            placeholder="e.g. /images/hero-esp32.png or http://..."
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-gray-400 uppercase block">Upload Local Image file</label>
                          <label className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-gray-300 hover:border-primary-500 hover:bg-primary-50/10 cursor-pointer transition text-xs font-semibold text-gray-600">
                            <FiUploadCloud className="text-sm text-gray-400" />
                            <span>Choose local image file...</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={e => handleImageUpload(activeSlideTab, e.target.files?.[0])}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    </div>

                    {/* Delete slide action button inside active zone */}
                    <div className="md:col-span-2 pt-2 border-t border-gray-50 flex justify-end">
                      <button
                        type="button"
                        onClick={() => deleteSlide(activeSlideTab)}
                        className="px-4 py-2 text-xs font-bold bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-xl transition flex items-center gap-1.5"
                      >
                        <FiTrash2 className="text-sm" />
                        <span>Delete Active Slide</span>
                      </button>
                    </div>

                  </div>
                </div>
              )}
            </div>


            {/* Slider Settings */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4 text-primary-600 font-bold border-b border-gray-50 pb-3">
                <FiSliders className="text-lg" />
                <h3 className="text-gray-800 text-base">Slider Autoplay Speed</h3>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase">Autoplay delay (milliseconds)</label>
                <input
                  type="number"
                  value={autoplaySpeed}
                  onChange={e => setAutoplaySpeed(e.target.value)}
                  required
                  min={1000}
                  step={500}
                  className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all"
                  placeholder="e.g. 5000"
                />
                <span className="text-[11px] text-gray-400 mt-1.5 block">Recommended setting: 5000ms (5 seconds)</span>
              </div>
            </div>

            {/* Promo Cards settings */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4 text-primary-600 font-bold border-b border-gray-50 pb-3">
                <FiTag className="text-lg" />
                <h3 className="text-gray-800 text-base">Promo Cards (Right Column)</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {promoCards.map((card, i) => (
                  <div key={i} className="border border-gray-150 rounded-2xl p-4 bg-gray-50/30 space-y-2.5">
                    <div className="flex justify-between items-center border-b border-gray-100 pb-1.5 mb-1">
                      <span className="text-xs font-bold text-gray-500 uppercase tracking-wide">Promo Card #{i + 1}</span>
                      <span className="text-sm">{card.icon || '📦'}</span>
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-gray-500 uppercase">Title</label>
                      <input
                        type="text"
                        value={card.title || ''}
                        onChange={e => updatePromoCard(i, 'title', e.target.value)}
                        required
                        className="w-full pl-2 pr-2 py-1 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-0.5"
                        placeholder="e.g. Robotics Kits"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-gray-500 uppercase">Subtitle</label>
                      <input
                        type="text"
                        value={card.subtitle || ''}
                        onChange={e => updatePromoCard(i, 'subtitle', e.target.value)}
                        required
                        className="w-full pl-2 pr-2 py-1 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-0.5"
                        placeholder="e.g. Learn & Build"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-gray-500 uppercase">Discount Text</label>
                      <input
                        type="text"
                        value={card.discount || ''}
                        onChange={e => updatePromoCard(i, 'discount', e.target.value)}
                        required
                        className="w-full pl-2 pr-2 py-1 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-0.5"
                        placeholder="e.g. Kits from ₹1999"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-gray-500 uppercase">Emoji Icon</label>
                      <input
                        type="text"
                        value={card.icon || ''}
                        onChange={e => updatePromoCard(i, 'icon', e.target.value)}
                        required
                        className="w-full pl-2 pr-2 py-1 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-0.5"
                        placeholder="e.g. 🤖"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-gray-500 uppercase">CTA Link</label>
                      <input
                        type="text"
                        value={card.link || ''}
                        onChange={e => updatePromoCard(i, 'link', e.target.value)}
                        required
                        className="w-full pl-2 pr-2 py-1 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-0.5"
                        placeholder="e.g. /products?category=Robotics"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-semibold text-gray-500 uppercase block">Choose Background Gradient</label>
                      <div className="flex gap-1.5 flex-wrap pb-1 border-b border-gray-100/50">
                        {GRADIENTS.map(g => (
                          <button
                            key={g.value}
                            type="button"
                            onClick={() => updatePromoCard(i, 'bg', g.value)}
                            title={g.name}
                            className={`w-6 h-6 rounded-full bg-gradient-to-br ${g.value} border-2 transition-all ${
                              card.bg === g.value ? 'border-primary-600 scale-125 shadow-md' : 'border-transparent hover:scale-110'
                            }`}
                          />
                        ))}
                      </div>
                      <label className="text-[9px] font-semibold text-gray-400 uppercase block">Or Custom Tailwind Background Classes</label>
                      <input
                        type="text"
                        value={card.bg || ''}
                        onChange={e => updatePromoCard(i, 'bg', e.target.value)}
                        required
                        className="w-full pl-2 pr-2 py-1 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 font-mono"
                        placeholder="e.g. from-blue-600 to-cyan-500"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Mid-Page Promo Banner (Mega Sale) */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4 text-primary-600 font-bold border-b border-gray-50 pb-3">
                <FiZap className="text-lg" />
                <h3 className="text-gray-800 text-base">Mid-Page Promo Banner (Mega Sale)</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Tagline Pill</label>
                  <input
                    type="text"
                    value={megaSale.tag || ''}
                    onChange={e => setMegaSale(p => ({ ...p, tag: e.target.value }))}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                    placeholder="e.g. Limited Time Offer"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Main Title</label>
                  <input
                    type="text"
                    value={megaSale.title || ''}
                    onChange={e => setMegaSale(p => ({ ...p, title: e.target.value }))}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                    placeholder="e.g. Robo-Shop Mega Sale"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Countdown Start Date & Time</label>
                  <input
                    type="datetime-local"
                    value={formatDateTimeLocal(megaSale.startDate)}
                    onChange={e => setMegaSale(p => ({ ...p, startDate: e.target.value }))}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Countdown End Date & Time</label>
                  <input
                    type="datetime-local"
                    value={formatDateTimeLocal(megaSale.endDate)}
                    onChange={e => setMegaSale(p => ({ ...p, endDate: e.target.value }))}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 font-mono"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-semibold text-gray-500 uppercase">Description Text</label>
                  <textarea
                    rows={2}
                    value={megaSale.description || ''}
                    onChange={e => setMegaSale(p => ({ ...p, description: e.target.value }))}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 resize-none"
                    placeholder="Describe the promo details..."
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">CTA Button Text</label>
                  <input
                    type="text"
                    value={megaSale.ctaText || ''}
                    onChange={e => setMegaSale(p => ({ ...p, ctaText: e.target.value }))}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                    placeholder="e.g. Shop Now — Save Big!"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">CTA Link Path</label>
                  <input
                    type="text"
                    value={megaSale.ctaLink || ''}
                    onChange={e => setMegaSale(p => ({ ...p, ctaLink: e.target.value }))}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                    placeholder="e.g. /products"
                  />
                </div>
              </div>
            </div>

            {/* Top Brands Settings */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4 border-b border-gray-50 pb-3">
                <div className="flex items-center gap-2 text-primary-600 font-bold">
                  <FiAward className="text-lg" />
                  <h3 className="text-gray-800 text-base">Top Brands Manager</h3>
                </div>
                <button
                  type="button"
                  onClick={addBrand}
                  className="px-3 py-1.5 text-xs font-bold bg-green-50 hover:bg-green-100 text-green-600 border border-green-200 rounded-xl transition flex items-center gap-1"
                >
                  <FiPlus className="text-sm" /> Add Brand
                </button>
              </div>

              {brands.length === 0 ? (
                <p className="text-center text-xs text-gray-400 italic py-6">No brands defined. Add a brand to display on the Home page.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {brands.map((brand, i) => (
                    <div key={i} className="border border-gray-150 rounded-2xl p-4 bg-gray-50/30 space-y-3 relative group">
                      <button
                        type="button"
                        onClick={() => deleteBrand(i)}
                        className="absolute top-3 right-3 text-red-400 hover:text-red-600 p-1 hover:bg-red-50 rounded-lg transition"
                        title="Delete Brand"
                      >
                        <FiTrash2 className="text-sm" />
                      </button>

                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide">Brand #{i + 1}</span>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-semibold text-gray-500 uppercase">Brand Name</label>
                          <input
                            type="text"
                            value={brand.name || ''}
                            onChange={e => updateBrandField(i, 'name', e.target.value)}
                            required
                            className="w-full pl-2.5 pr-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-1"
                            placeholder="e.g. Arduino"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-gray-500 uppercase">Emoji Icon</label>
                          <input
                            type="text"
                            value={brand.icon || ''}
                            onChange={e => updateBrandField(i, 'icon', e.target.value)}
                            required
                            className="w-full pl-2.5 pr-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-1"
                            placeholder="e.g. ♾️"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="text-[10px] font-semibold text-gray-500 uppercase">Brief Description</label>
                          <input
                            type="text"
                            value={brand.desc || ''}
                            onChange={e => updateBrandField(i, 'desc', e.target.value)}
                            required
                            className="w-full pl-2.5 pr-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-1"
                            placeholder="e.g. Microcontrollers & Shields"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-gray-500 uppercase">Product Items Count</label>
                          <input
                            type="number"
                            value={brand.items ?? 0}
                            onChange={e => updateBrandField(i, 'items', Number(e.target.value))}
                            required
                            className="w-full pl-2.5 pr-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-1"
                            placeholder="e.g. 24"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-semibold text-gray-500 uppercase">Color Gradient Classes</label>
                          <input
                            type="text"
                            value={brand.color || ''}
                            onChange={e => updateBrandField(i, 'color', e.target.value)}
                            required
                            className="w-full pl-2.5 pr-2.5 py-1.5 bg-white border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-1 font-mono"
                            placeholder="e.g. from-teal-500 to-cyan-600"
                          />
                        </div>
                      </div>
                      
                      {/* Predefined gradients list */}
                      <div className="pt-1.5">
                        <label className="text-[9px] font-bold text-gray-400 uppercase block mb-1">Quick Select Colors</label>
                        <div className="flex gap-1.5 flex-wrap">
                          {GRADIENTS.map(g => (
                            <button
                              key={g.value}
                              type="button"
                              onClick={() => updateBrandField(i, 'color', g.value)}
                              title={g.name}
                              className={`w-5 h-5 rounded-full bg-gradient-to-br ${g.value} border transition-all ${
                                brand.color === g.value ? 'border-primary-600 scale-110 shadow-sm' : 'border-transparent hover:scale-105'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={fetchHomeContent}
                className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 bg-white hover:bg-gray-50 text-sm font-semibold flex items-center gap-1.5 transition-colors"
              >
                <FiRefreshCw /> Reset
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl text-white text-sm font-bold flex items-center gap-1.5 disabled:opacity-60 transition-all shadow-md"
                style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
              >
                {saving ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <FiSave />
                )}
                Save Settings
              </button>
            </div>

          </form>
        )}
      </div>
    </div>
  );
}
