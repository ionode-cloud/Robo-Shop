import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSave, FiInfo, FiMail, FiPhone, FiMapPin, FiClock, FiRefreshCw, FiNavigation, FiPlus, FiTrash2, FiHelpCircle } from 'react-icons/fi';
import AdminHeader from '../../components/admin/AdminHeader';
import PagesManagementTabs from '../../components/admin/PagesManagementTabs';
import api from '../../lib/api';

const AUTH = () => ({ Authorization: `Bearer ${localStorage.getItem('admin_token')}` });

export default function AdminEditContact() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const [heroTag, setHeroTag] = useState('');
  const [heroTitle, setHeroTitle] = useState('');
  const [heroDescription, setHeroDescription] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneSubtitle, setPhoneSubtitle] = useState('');
  const [email, setEmail] = useState('');
  const [emailSubtitle, setEmailSubtitle] = useState('');
  const [address, setAddress] = useState('');
  const [addressSubtitle, setAddressSubtitle] = useState('');
  const [businessHours, setBusinessHours] = useState('');
  const [businessHoursSubtitle, setBusinessHoursSubtitle] = useState('');
  const [mapEmbedUrl, setMapEmbedUrl] = useState('');
  const [mapLink, setMapLink] = useState('');
  const [mapOption, setMapOption] = useState('gps');
  const [fetchingLocation, setFetchingLocation] = useState(false);
  const [quickHelp, setQuickHelp] = useState([]);

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchContactContent = async () => {
    setLoading(true);
    try {
      let res;
      try {
        res = await api.get('/admin/content/contact');
      } catch {
        res = await api.get('/content/contact');
      }
      const info = res?.data?.data || {};
      setHeroTag(info.heroTag || '📞 GET IN TOUCH');
      setHeroTitle(info.heroTitle || 'Contact Us | Support Desk');
      setHeroDescription(info.heroDescription || 'Have questions about product details, bulk orders, or order status? Send us a message and our technical support team will reach back within 24 hours.');
      setPhone(info.phone || '+91 98765 43210');
      setPhoneSubtitle(info.phoneSubtitle || 'Mon–Sat, 9AM – 6PM IST');
      setEmail(info.email || 'support@robo-shop.in');
      setEmailSubtitle(info.emailSubtitle || 'We reply within 24 hours');
      setAddress(info.address || 'Plot 282/1998, 2nd Floor, NH16');
      setAddressSubtitle(info.addressSubtitle || 'Patrapada, Bhubaneswar, Odisha 751019');
      setBusinessHours(info.businessHours || 'Mon – Sat: 9AM – 6PM');
      setBusinessHoursSubtitle(info.businessHoursSubtitle || 'Sunday: Closed');
      const loadedEmbed = info.mapEmbedUrl || 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3742.8!2d85.7602!3d20.2456!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMjDCsDE0JzQ0LjIiTiA4NcKwNDUnMzYuNyJF!5e0!3m2!1sen!2sin!4v1234567890';
      const loadedLink = info.mapLink || 'https://maps.app.goo.gl/5ggK61jueqPAkobG9';
      setMapEmbedUrl(loadedEmbed);
      setMapLink(loadedLink);
      if (loadedEmbed.includes('maps.google.com/maps?q=')) {
        setMapOption('gps');
      } else {
        setMapOption('url');
      }
      setQuickHelp(info.quickHelp || [
        { question: 'How to track my order?', answer: 'You can track your order by visiting the "My Orders" section in your Profile page or clicking the "Track Order" link in the footer.' },
        { question: 'What is the return policy?', answer: 'We offer a 10-day return policy for unused products in their original packaging. Visit the "Returns & Refunds" section to initiate a return.' },
        { question: 'Do you offer bulk discounts?', answer: 'Yes, we offer bulk pricing for educational institutions and businesses. Please reach out to us via the contact form or email us with your requirements.' },
        { question: 'How to check product compatibility?', answer: 'Detailed datasheets, wiring diagrams, and sample codes are available on each product description page. If you need assistance, please contact our support team.' }
      ]);
    } catch (err) {
      console.error('Failed to fetch contact configurations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContactContent();
  }, []);

  const handleFetchCurrentLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setFetchingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const embedUrl = `https://maps.google.com/maps?q=${latitude},${longitude}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
        const linkUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;
        setMapEmbedUrl(embedUrl);
        setMapLink(linkUrl);
        setFetchingLocation(false);
        notify('Successfully fetched current location coordinates!');
      },
      (error) => {
        console.error(error);
        setFetchingLocation(false);
        alert('Failed to get location. Please ensure location permissions are enabled in your browser.');
      }
    );
  };

  const handleAddFaq = () => {
    setQuickHelp([...quickHelp, { question: '', answer: '' }]);
  };

  const handleRemoveFaq = (index) => {
    const updated = [...quickHelp];
    updated.splice(index, 1);
    setQuickHelp(updated);
  };

  const handleUpdateFaq = (index, field, value) => {
    const updated = [...quickHelp];
    updated[index] = { ...updated[index], [field]: value };
    setQuickHelp(updated);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    let cleanedEmbedUrl = mapEmbedUrl;
    if (mapEmbedUrl && mapEmbedUrl.includes('<iframe')) {
      const match = mapEmbedUrl.match(/src=["']([^"']+)["']/);
      if (match && match[1]) {
        cleanedEmbedUrl = match[1];
      }
    }
    try {
      await api.put('/admin/content/contact', {
        data: {
          heroTag,
          heroTitle,
          heroDescription,
          phone,
          phoneSubtitle,
          email,
          emailSubtitle,
          address,
          addressSubtitle,
          businessHours,
          businessHoursSubtitle,
          mapEmbedUrl: cleanedEmbedUrl,
          mapLink,
          quickHelp
        }
      }, { headers: AUTH() });
      setMapEmbedUrl(cleanedEmbedUrl);
      notify('Contact page configuration saved successfully!');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to save configurations', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <AdminHeader title="Contact Page Editor" />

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
            
            {/* Hero settings */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4 text-primary-600 font-bold border-b border-gray-50 pb-3">
                <FiInfo className="text-lg" />
                <h3 className="text-gray-800 text-base">Hero Banner Content</h3>
              </div>
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Tagline Pill</label>
                  <input
                    type="text"
                    value={heroTag}
                    onChange={e => setHeroTag(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all"
                    placeholder="e.g. 📞 GET IN TOUCH"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Hero Title</label>
                  <input
                    type="text"
                    value={heroTitle}
                    onChange={e => setHeroTitle(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all"
                    placeholder="e.g. Contact Us | Support Desk"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Hero Subtitle / Description</label>
                  <textarea
                    rows={3}
                    value={heroDescription}
                    onChange={e => setHeroDescription(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all resize-none"
                    placeholder="Brief intro description text..."
                  />
                </div>
              </div>
            </div>
            {/* Direct Contact info settings */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-6 text-primary-600 font-bold border-b border-gray-50 pb-3">
                <FiPhone className="text-lg" />
                <h3 className="text-gray-800 text-base">Contact Information Cards</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Phone Card */}
                <div className="p-4 rounded-2xl bg-gray-50/50 border border-gray-100 space-y-3">
                  <div className="flex items-center gap-2 text-[#2563EB] font-bold text-xs uppercase tracking-wider">
                    <FiPhone /> Phone Card
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase">Phone Number</label>
                    <input
                      type="text"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                      placeholder="+91 98765 43210"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase">Phone Subtitle</label>
                    <input
                      type="text"
                      value={phoneSubtitle}
                      onChange={e => setPhoneSubtitle(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                      placeholder="Mon–Sat, 9AM – 6PM IST"
                    />
                  </div>
                </div>

                {/* Email Card */}
                <div className="p-4 rounded-2xl bg-gray-50/50 border border-gray-100 space-y-3">
                  <div className="flex items-center gap-2 text-[#06B6D4] font-bold text-xs uppercase tracking-wider">
                    <FiMail /> Email Card
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase">Support Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                      placeholder="support@robo-shop.in"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase">Email Subtitle</label>
                    <input
                      type="text"
                      value={emailSubtitle}
                      onChange={e => setEmailSubtitle(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                      placeholder="We reply within 24 hours"
                    />
                  </div>
                </div>

                {/* Address Card */}
                <div className="p-4 rounded-2xl bg-gray-50/50 border border-gray-100 space-y-3">
                  <div className="flex items-center gap-2 text-indigo-600 font-bold text-xs uppercase tracking-wider">
                    <FiMapPin /> Address Card
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase">Physical Address</label>
                    <input
                      type="text"
                      value={address}
                      onChange={e => setAddress(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                      placeholder="Plot 282/1998, 2nd Floor, NH16"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase">Address Subtitle / Location Details</label>
                    <input
                      type="text"
                      value={addressSubtitle}
                      onChange={e => setAddressSubtitle(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                      placeholder="Patrapada, Bhubaneswar, Odisha 751019"
                    />
                  </div>
                </div>

                {/* Business Hours Card */}
                <div className="p-4 rounded-2xl bg-gray-50/50 border border-gray-100 space-y-3">
                  <div className="flex items-center gap-2 text-teal-600 font-bold text-xs uppercase tracking-wider">
                    <FiClock /> Business Hours Card
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase">Business Hours</label>
                    <input
                      type="text"
                      value={businessHours}
                      onChange={e => setBusinessHours(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                      placeholder="Mon – Sat: 9AM – 6PM"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase">Business Hours Subtitle</label>
                    <input
                      type="text"
                      value={businessHoursSubtitle}
                      onChange={e => setBusinessHoursSubtitle(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                      placeholder="Sunday: Closed"
                    />
                  </div>
                </div>

              </div>
            </div>

            {/* Google Map & Live Location Settings */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4 border-b border-gray-50 pb-3">
                <FiMapPin className="text-lg text-primary-600" />
                <h3 className="text-gray-800 text-base font-bold">Google Maps & Live Location</h3>
              </div>

              {/* Two Options Selector */}
              <div className="flex gap-4 p-1 bg-gray-50 rounded-2xl mb-6 w-fit border border-gray-100">
                <button
                  type="button"
                  onClick={() => setMapOption('gps')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    mapOption === 'gps'
                      ? 'bg-white text-blue-600 shadow-sm border border-gray-100'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  📡 Fetch Current Location (GPS)
                </button>
                <button
                  type="button"
                  onClick={() => setMapOption('url')}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    mapOption === 'url'
                      ? 'bg-white text-blue-600 shadow-sm border border-gray-100'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  🔗 Google Maps Location URL
                </button>
              </div>

              {mapOption === 'gps' ? (
                <div className="p-4 bg-blue-50/40 rounded-2xl border border-blue-100/50 space-y-4">
                  <div>
                    <h4 className="text-xs font-bold text-blue-800 uppercase tracking-wide">Option 1: Live Geolocation (GPS)</h4>
                    <p className="text-xs text-gray-500 mt-1">
                      Instantly configure your shop map by retrieving your device's current GPS coordinates. Ensure browser location permission is enabled.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={handleFetchCurrentLocation}
                      disabled={fetchingLocation}
                      className="flex items-center gap-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-4 py-2.5 rounded-xl transition disabled:opacity-60 shadow-sm"
                    >
                      {fetchingLocation ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Locating...</span>
                        </>
                      ) : (
                        <>
                          <FiNavigation className="text-sm animate-pulse" />
                          <span>Detect My Location</span>
                        </>
                      )}
                    </button>
                    {mapEmbedUrl && mapEmbedUrl.includes('maps.google.com/maps?q=') && (
                      <span className="text-xs text-green-600 font-semibold bg-green-50 px-3 py-1.5 rounded-lg border border-green-100">
                        ✓ Coordinates configured successfully!
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-gray-50/50 rounded-2xl border border-gray-100 space-y-4">
                  <div>
                    <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wide">Option 2: Google Maps Location URL</h4>
                    <p className="text-xs text-gray-500 mt-1">
                      Manually input your Google Maps location URL. You can paste the share link and/or the full iframe embed source code.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 uppercase">Google Maps Embed URL (iframe src)</label>
                      <input
                        type="text"
                        value={mapEmbedUrl}
                        onChange={e => setMapEmbedUrl(e.target.value)}
                        required={mapOption === 'url'}
                        className="w-full pl-3 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all"
                        placeholder="https://www.google.com/maps/embed?pb=..."
                      />
                      <p className="text-[10px] text-gray-400 mt-1">Paste the source URL of the Google Maps iframe embed here.</p>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-gray-400 uppercase">Google Maps Location URL (External Link)</label>
                      <input
                        type="text"
                        value={mapLink}
                        onChange={e => setMapLink(e.target.value)}
                        required={mapOption === 'url'}
                        className="w-full pl-3 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all"
                        placeholder="https://maps.app.goo.gl/..."
                      />
                      <p className="text-[10px] text-gray-400 mt-1">Paste the map link that opens when clicking the "Open in Maps" button.</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Help (FAQ) Manager */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-gray-50 pb-3 flex-wrap gap-2">
                <div className="flex items-center gap-2 text-primary-600 font-bold">
                  <FiHelpCircle className="text-lg" />
                  <h3 className="text-gray-800 text-base">Quick Help (FAQ) Manager</h3>
                </div>
                <button
                  type="button"
                  onClick={handleAddFaq}
                  className="flex items-center gap-1.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-xl transition shadow-sm"
                >
                  <FiPlus />
                  <span>Add FAQ Item</span>
                </button>
              </div>

              {quickHelp.length === 0 ? (
                <p className="text-sm text-gray-400 italic py-4 text-center">No FAQ items defined. Click "Add FAQ Item" to start.</p>
              ) : (
                <div className="space-y-4 max-h-[500px] overflow-y-auto pr-1">
                  {quickHelp.map((item, idx) => (
                    <div key={idx} className="bg-gray-50/50 p-4 rounded-2xl border border-gray-150 flex items-start gap-4 hover:border-gray-200 transition-all">
                      <span className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-50 text-blue-600 text-xs font-bold mt-1">
                        {idx + 1}
                      </span>
                      <div className="flex-1 space-y-3">
                        <div>
                          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Question</label>
                          <input
                            type="text"
                            value={item.question || ''}
                            onChange={e => handleUpdateFaq(idx, 'question', e.target.value)}
                            required
                            className="w-full pl-3 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                            placeholder="e.g. How to track my order?"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Answer / Content</label>
                          <textarea
                            value={item.answer || ''}
                            onChange={e => handleUpdateFaq(idx, 'answer', e.target.value)}
                            required
                            rows={2}
                            className="w-full pl-3 pr-3 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                            placeholder="Provide the answer or steps for this question..."
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveFaq(idx)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-all mt-6"
                        title="Delete FAQ Item"
                      >
                        <FiTrash2 className="text-lg" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={fetchContactContent}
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
