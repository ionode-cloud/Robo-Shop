import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSave, FiInfo, FiSliders, FiTag, FiRefreshCw, FiImage, FiUploadCloud, FiTrash2, FiPlus, FiZap, FiAward } from 'react-icons/fi';
import AdminHeader from '../../components/admin/AdminHeader';
import PagesManagementTabs from '../../components/admin/PagesManagementTabs';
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
  const [searchPlaceholder, setSearchPlaceholder] = useState('');
  const [featurePill1, setFeaturePill1] = useState('');
  const [featurePill2, setFeaturePill2] = useState('');
  const [featurePill3, setFeaturePill3] = useState('');

  // Deal of the Day Card State
  const [dealBadge, setDealBadge] = useState('⚡ DEAL OF THE DAY');
  const [dealName, setDealName] = useState('MPU6050 6-axis IMU Sensor');
  const [dealPrice, setDealPrice] = useState(99);
  const [dealOldPrice, setDealOldPrice] = useState(179);
  const [dealDiscount, setDealDiscount] = useState('45% OFF');
  const [dealImage, setDealImage] = useState('/favicon.svg');
  const [dealButtonText, setDealButtonText] = useState('ADD DEAL TO CART');
  const [dealButtonLink, setDealButtonLink] = useState('/products');
  const [uploadingDealImage, setUploadingDealImage] = useState(false);

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchHomeContent = async () => {
    setLoading(true);
    try {
      let res;
      try {
        res = await api.get('/admin/content/home');
      } catch {
        res = await api.get('/content/home');
      }
      const info = res?.data?.data || {};
      setHeroTag(info.heroTag || '142 MAKERS CHECKED OUT IN THE LAST HOUR');
      setHeroTitle(info.heroTitle || 'Everything your next build needs.');
      setHeroDescription(info.heroDescription || 'Genuine ESP32, Arduino, sensors and robotics kits — sorted, bench-tested, and shipped within 24 hours from Bhubaneswar.');
      setSearchPlaceholder(info.searchPlaceholder || "Try 'servo motor' or 'OLED'...");
      setFeaturePill1(info.featurePill1 || '50,000+ makers served');
      setFeaturePill2(info.featurePill2 || '1-yr replacement warranty');
      setFeaturePill3(info.featurePill3 || 'COD available');

      const dod = info.dealOfDay || {};
      setDealBadge(dod.badge || '⚡ DEAL OF THE DAY');
      setDealName(dod.name || 'MPU6050 6-axis IMU Sensor');
      setDealPrice(dod.price !== undefined ? dod.price : 99);
      setDealOldPrice(dod.oldPrice !== undefined ? dod.oldPrice : 179);
      setDealDiscount(dod.discount || '45% OFF');
      setDealImage(dod.image || '/favicon.svg');
      setDealButtonText(dod.buttonText || 'ADD DEAL TO CART');
      setDealButtonLink(dod.buttonLink || '/products');
    } catch (err) {
      console.error('Failed to fetch home configurations:', err);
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
          searchPlaceholder,
          featurePill1,
          featurePill2,
          featurePill3,
          dealOfDay: {
            badge: dealBadge,
            name: dealName,
            price: Number(dealPrice),
            oldPrice: Number(dealOldPrice),
            discount: dealDiscount,
            image: dealImage,
            buttonText: dealButtonText,
            buttonLink: dealButtonLink
          }
        }
      }, { headers: AUTH() });
      notify('Home page configuration saved successfully!');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to save configurations', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDealImageUpload = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Please select an image file only.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      notify('Image size exceeds 2MB limit!', 'error');
      return;
    }

    setUploadingDealImage(true);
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
        setDealImage(data.url);
        notify('Deal of the Day image uploaded successfully!');
      }
    } catch (err) {
      notify(err.response?.data?.message || 'File upload failed', 'error');
    } finally {
      setUploadingDealImage(false);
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
        <PagesManagementTabs />
        
        {loading ? (
          <div className="flex items-center justify-center py-32">
            <div className="w-10 h-10 border-2 border-blue-200 border-t-blue-500 rounded-full animate-spin" />
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            
            {/* ── SECTION 1: HERO HEADER & SEARCH CONFIGURATION ── */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4 border-b border-gray-50 pb-3">
                <FiInfo className="text-primary-600 text-lg" />
                <h3 className="text-gray-800 font-bold text-base">Hero Header &amp; Search Content</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Tagline Pill Text</label>
                  <input
                    type="text"
                    value={heroTag}
                    onChange={e => setHeroTag(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                    placeholder="e.g. 142 MAKERS CHECKED OUT IN THE LAST HOUR"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Search Input Placeholder</label>
                  <input
                    type="text"
                    value={searchPlaceholder}
                    onChange={e => setSearchPlaceholder(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                    placeholder="e.g. Try 'servo motor' or 'OLED'..."
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-semibold text-gray-500 uppercase">Main Title</label>
                  <input
                    type="text"
                    value={heroTitle}
                    onChange={e => setHeroTitle(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 font-bold text-gray-900"
                    placeholder="e.g. Everything your next build needs."
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-semibold text-gray-500 uppercase">Description Subtitle</label>
                  <textarea
                    rows={2}
                    value={heroDescription}
                    onChange={e => setHeroDescription(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 resize-none"
                    placeholder="e.g. Genuine ESP32, Arduino, sensors and robotics kits..."
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Feature Pill #1</label>
                  <input
                    type="text"
                    value={featurePill1}
                    onChange={e => setFeaturePill1(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                    placeholder="e.g. 50,000+ makers served"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Feature Pill #2</label>
                  <input
                    type="text"
                    value={featurePill2}
                    onChange={e => setFeaturePill2(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                    placeholder="e.g. 1-yr replacement warranty"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-semibold text-gray-500 uppercase">Feature Pill #3</label>
                  <input
                    type="text"
                    value={featurePill3}
                    onChange={e => setFeaturePill3(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                    placeholder="e.g. COD available"
                  />
                </div>
              </div>
            </div>

            {/* ── SECTION 2: DEAL OF THE DAY CARD (RIGHT COLUMN) ── */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4 border-b border-gray-50 pb-3">
                <FiZap className="text-amber-500 text-lg" />
                <h3 className="text-gray-800 font-bold text-base">Deal of the Day Card (Right Column)</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Card Badge Tag</label>
                  <input
                    type="text"
                    value={dealBadge}
                    onChange={e => setDealBadge(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                    placeholder="e.g. ⚡ DEAL OF THE DAY"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Deal Product Name</label>
                  <input
                    type="text"
                    value={dealName}
                    onChange={e => setDealName(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 font-bold text-gray-900"
                    placeholder="e.g. MPU6050 6-axis IMU Sensor"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Deal Special Price (₹)</label>
                  <input
                    type="number"
                    value={dealPrice}
                    onChange={e => setDealPrice(e.target.value)}
                    required
                    min={0}
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 font-bold text-green-600"
                    placeholder="99"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Original Regular Price (₹)</label>
                  <input
                    type="number"
                    value={dealOldPrice}
                    onChange={e => setDealOldPrice(e.target.value)}
                    required
                    min={0}
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 font-mono"
                    placeholder="179"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Discount Tag Label</label>
                  <input
                    type="text"
                    value={dealDiscount}
                    onChange={e => setDealDiscount(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 font-bold text-amber-600"
                    placeholder="e.g. 45% OFF"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">CTA Button Text</label>
                  <input
                    type="text"
                    value={dealButtonText}
                    onChange={e => setDealButtonText(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 font-bold"
                    placeholder="e.g. ADD DEAL TO CART"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="text-xs font-semibold text-gray-500 uppercase">CTA Button Navigation Link / Product Path</label>
                  <input
                    type="text"
                    value={dealButtonLink}
                    onChange={e => setDealButtonLink(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 font-mono"
                    placeholder="e.g. /products?category=Sensors"
                  />
                </div>

                {/* Image field with upload for Deal Card */}
                <div className="md:col-span-2 border border-gray-100 bg-gray-50/30 p-4 rounded-2xl flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                  <div className="w-24 h-24 rounded-2xl border border-gray-200 bg-[#0a5875] shrink-0 flex items-center justify-center relative overflow-hidden p-2">
                    {dealImage ? (
                      <img
                        src={getMediaUrl(dealImage)}
                        alt="Deal preview"
                        className="w-full h-full object-contain drop-shadow-md"
                        onError={(e) => { e.target.src = '/favicon.svg'; }}
                      />
                    ) : (
                      <FiImage className="text-white/40 text-3xl" />
                    )}
                    {uploadingDealImage && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 space-y-2.5 w-full">
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 uppercase">Deal Product Image URL</label>
                      <input
                        type="text"
                        value={dealImage}
                        onChange={e => setDealImage(e.target.value)}
                        className="w-full pl-3 pr-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 mt-0.5"
                        placeholder="e.g. /favicon.svg or https://..."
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
                          onChange={e => handleDealImageUpload(e.target.files?.[0])}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                </div>

              </div>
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
