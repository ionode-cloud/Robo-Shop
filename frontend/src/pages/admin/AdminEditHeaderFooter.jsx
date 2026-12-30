import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSave, FiInfo, FiSliders, FiRefreshCw, FiFacebook, FiTwitter, FiGithub, FiYoutube, FiInstagram, FiLinkedin } from 'react-icons/fi';
import AdminHeader from '../../components/admin/AdminHeader';
import AdminPagination from '../../components/admin/AdminPagination';
import PagesManagementTabs from '../../components/admin/PagesManagementTabs';
import api from '../../lib/api';
import RoboLoader from '../../components/ui/RoboLoader';

const AUTH = () => ({ 'X-Auth-Scope': 'admin' });

function LinkListEditor({ title, list, setList }) {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(5);

  const handleUpdate = (index, key, val) => {
    const updated = [...list];
    updated[index] = { ...updated[index], [key]: val };
    setList(updated);
  };

  const handleAdd = () => {
    const next = [...list, { label: '', path: '' }];
    setList(next);
    setPage(Math.max(1, Math.ceil(next.length / perPage)));
  };

  const handleRemove = (index) => {
    setList(list.filter((_, idx) => idx !== index));
  };

  const totalPages = Math.max(1, Math.ceil(list.length / perPage));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * perPage;
  const pagedList = list.slice(start, start + perPage);

  return (
    <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm flex flex-col space-y-4">
      <div className="flex items-center justify-between border-b border-gray-50 pb-3">
        <h3 className="text-gray-800 text-sm font-bold flex items-center gap-1.5">
          <span className="w-1.5 h-3 bg-blue-600 rounded-full"></span>
          {title}
        </h3>
        <button
          type="button"
          onClick={handleAdd}
          className="px-3 py-1 bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-xl text-[11px] font-extrabold transition-all"
        >
          + Add Link
        </button>
      </div>

      {list.length === 0 ? (
        <p className="text-xs text-gray-400 italic py-2">No links added. Click "+ Add Link" to add one.</p>
      ) : (
        <div className="space-y-3 flex-1 flex flex-col">
          <div className="space-y-3">
            {pagedList.map((item, offsetIdx) => {
              const idx = start + offsetIdx;
              return (
                <div key={idx} className="flex items-center gap-3 bg-gray-50/50 p-3 rounded-2xl border border-gray-100">
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Link Label</label>
                      <input
                        type="text"
                        value={item.label}
                        onChange={e => handleUpdate(idx, 'label', e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="e.g. Arduino"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Path / URL</label>
                      <input
                        type="text"
                        value={item.path}
                        onChange={e => handleUpdate(idx, 'path', e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="e.g. /products?category=Arduino"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-all self-end mb-0.5"
                    title="Remove Link"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </div>
              );
            })}
          </div>

          <AdminPagination
            currentPage={safePage}
            totalItems={list.length}
            itemsPerPage={perPage}
            onPageChange={setPage}
            onItemsPerPageChange={setPerPage}
            itemLabel="links"
            pageSizeOptions={[5, 10, 25]}
            className="rounded-2xl border border-gray-200/80"
          />
        </div>
      )}
    </div>
  );
}

export default function AdminEditHeaderFooter() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [activeTab, setActiveTab] = useState('header'); // 'header' | 'footer'

  // Header State
  const [announcement, setAnnouncement] = useState('');
  const [marqueeSpeed, setMarqueeSpeed] = useState(25);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  // Footer State
  const [copyright, setCopyright] = useState('');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [footerPhone, setFooterPhone] = useState('');
  const [footerEmail, setFooterEmail] = useState('');
  const [facebook, setFacebook] = useState('');
  const [twitter, setTwitter] = useState('');
  const [instagram, setInstagram] = useState('');
  const [youtube, setYoutube] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [playstore, setPlaystore] = useState('');
  const [appstore, setAppstore] = useState('');
  const [newsletterTitle, setNewsletterTitle] = useState('');
  const [newsletterSubtitle, setNewsletterSubtitle] = useState('');
  
  // Footer Links Arrays
  const [categoriesLinks, setCategoriesLinks] = useState([]);
  const [usefulLinks, setUsefulLinks] = useState([]);
  const [customerServiceLinks, setCustomerServiceLinks] = useState([]);
  const [bottomLinks, setBottomLinks] = useState([]);

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchContent = async () => {
    setLoading(true);
    try {
      let headerRes, footerRes;
      try {
        [headerRes, footerRes] = await Promise.all([
          api.get('/admin/content/header'),
          api.get('/admin/content/footer')
        ]);
      } catch {
        [headerRes, footerRes] = await Promise.all([
          api.get('/content/header'),
          api.get('/content/footer')
        ]);
      }

      const headerInfo = headerRes?.data?.data || {};
      setAnnouncement(headerInfo.announcement || '⚡ Welcome to ComponentsDukan! Free shipping on orders above ₹999 • COD available • 1-year replacement warranty');
      setMarqueeSpeed(headerInfo.marqueeSpeed || 25);
      const rawHeaderEmail = String(headerInfo.email || '').trim();
      setEmail(!rawHeaderEmail || ['info@robogenesis.in', 'support@robogenesis.in', 'support@robo-shop.in'].includes(rawHeaderEmail.toLowerCase()) ? 'componentsdukan@gmail.com' : rawHeaderEmail);
      setPhone(headerInfo.phone || '+91 98765 43210');

      const footerInfo = footerRes?.data?.data || {};
      setCopyright(footerInfo.copyright || '© 2026 ComponentsDukan. All Rights Reserved.');
      setDescription(footerInfo.description || "India's premier online store for IoT components, microcontrollers, sensors, and robotics. Quality products delivered fast.");
      setAddress(footerInfo.address || 'Plot 282/1998, 2nd Floor, Side of NH16, Near Aradhya Medicine Store, Patrapada, Bhubaneswar, Odisha 751019');
      setFooterPhone(footerInfo.phone || '+91 98765 43210');
      const rawFooterEmail = String(footerInfo.email || '').trim();
      setFooterEmail(!rawFooterEmail || ['info@robogenesis.in', 'support@robogenesis.in', 'support@robo-shop.in'].includes(rawFooterEmail.toLowerCase()) ? 'componentsdukan@gmail.com' : rawFooterEmail);
      setFacebook(footerInfo.facebook || '');
      setTwitter(footerInfo.twitter || '');
      setInstagram(footerInfo.instagram || '');
      setYoutube(footerInfo.youtube || '');
      setLinkedin(footerInfo.linkedin || '');
      setPlaystore(footerInfo.playstore || '');
      setAppstore(footerInfo.appstore || '');
      setNewsletterTitle(footerInfo.newsletterTitle || 'Subscribe to Our Newsletter');
      setNewsletterSubtitle(footerInfo.newsletterSubtitle || 'Get the latest IoT project ideas, deals & tutorials in your inbox.');
      setCategoriesLinks(footerInfo.categoriesLinks || [
        { label: 'ESP32', path: '/products?category=ESP32' },
        { label: 'Arduino', path: '/products?category=Arduino' },
        { label: 'Sensors', path: '/products?category=Sensors' },
        { label: 'Motors', path: '/products?category=Motors' },
        { label: 'Displays', path: '/products?category=Displays' }
      ]);
      setUsefulLinks(footerInfo.usefulLinks || [
        { label: 'Home', path: '/' },
        { label: 'Products', path: '/products' },
        { label: 'Bulk Order', path: '/contact' },
        { label: 'Blog', path: '/#blog' }
      ]);
      setCustomerServiceLinks(footerInfo.customerServiceLinks || [
        { label: 'Terms and Conditions', path: '/terms-and-conditions' },
        { label: 'Privacy Policy', path: '/privacy-policy' },
        { label: 'Refund Policy', path: '/refund-policy' },
        { label: 'Cancellation Policy', path: '/cancellation-policy' }
      ]);
      setBottomLinks(footerInfo.bottomLinks || [
        { label: 'Terms and Conditions', path: '/terms-and-conditions' },
        { label: 'Privacy Policy', path: '/privacy-policy' },
        { label: 'Refund Policy', path: '/refund-policy' },
        { label: 'Cancellation Policy', path: '/cancellation-policy' }
      ]);
    } catch (err) {
      console.error('Failed to fetch header & footer configurations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContent();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const cleanedAnnouncement = announcement.replace(/[\r\n]+/g, ' • ').trim();
      await Promise.all([
        api.put('/admin/content/header', {
          data: { announcement: cleanedAnnouncement, marqueeSpeed: Number(marqueeSpeed) || 25, email, phone }
        }, { headers: AUTH() }),
        api.put('/admin/content/footer', {
          data: {
            copyright, description, address, phone: footerPhone, email: footerEmail,
            facebook, twitter, instagram, youtube, linkedin,
            playstore, appstore, newsletterTitle, newsletterSubtitle,
            categoriesLinks, usefulLinks, customerServiceLinks, bottomLinks
          }
        }, { headers: AUTH() })
      ]);
      notify('Header & Footer configurations saved successfully!');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to save configurations', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <AdminHeader title="Header & Footer Editor" />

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
          <div className="flex items-center justify-center py-24">
            <RoboLoader size="lg" label="Loading header & footer configuration..." />
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {/* Tabs Selector */}
            <div className="flex items-center gap-2 border-b border-gray-200 pb-3">
              <button
                type="button"
                onClick={() => setActiveTab('header')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'header'
                    ? 'text-white bg-gradient-to-r from-blue-600 to-cyan-500 shadow-sm'
                    : 'text-gray-500 hover:text-gray-800 bg-white border border-gray-200'
                }`}
              >
                Header settings
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('footer')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'footer'
                    ? 'text-white bg-gradient-to-r from-blue-600 to-cyan-500 shadow-sm'
                    : 'text-gray-500 hover:text-gray-800 bg-white border border-gray-200'
                }`}
              >
                Footer settings
              </button>
            </div>

            {activeTab === 'header' ? (
              <div className="space-y-6">
                {/* Header Settings */}
                <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm space-y-5">
                  <div className="flex items-center gap-2 mb-2 text-primary-600 font-bold border-b border-gray-50 pb-3">
                    <FiInfo className="text-lg" />
                    <h3 className="text-gray-800 text-base">Header Top Bar Settings</h3>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase">Header Marquee Tag Announcement Text</label>
                    <textarea
                      rows={2}
                      value={announcement}
                      onChange={e => setAnnouncement(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all resize-none font-medium"
                      placeholder="e.g. 🔧 Free shipping above ₹999 • COD available on all orders • Same-day dispatch before 2 PM"
                    />
                    <span className="text-[11px] text-gray-400 mt-1 block">
                      This tag scrolls continuously in the top bar marquee of the header across all store pages.
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Gmail / Support Email</label>
                      <input
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all"
                        placeholder="componentsdukan@gmail.com"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Mobile Number</label>
                      <input
                        type="text"
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all font-mono"
                        placeholder="+91 98765 43210"
                      />
                    </div>
                  </div>

                  {/* Marquee Speed Settings */}
                  <div className="border border-gray-100 bg-gray-50/40 p-4 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-gray-700 uppercase tracking-wide">
                        Marquee Scroll Animation Speed
                      </label>
                      <span className="text-xs font-mono font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100">
                        {marqueeSpeed} seconds / loop
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                      <div>
                        <label className="text-[10px] font-semibold text-gray-400 uppercase">Speed presets</label>
                        <div className="flex gap-2 mt-1">
                          <button
                            type="button"
                            onClick={() => setMarqueeSpeed(15)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                              Number(marqueeSpeed) === 15
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            ⚡ Fast (15s)
                          </button>
                          <button
                            type="button"
                            onClick={() => setMarqueeSpeed(25)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                              Number(marqueeSpeed) === 25
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            ⚖️ Normal (25s)
                          </button>
                          <button
                            type="button"
                            onClick={() => setMarqueeSpeed(40)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                              Number(marqueeSpeed) === 40
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                            }`}
                          >
                            🐢 Slow (40s)
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-semibold text-gray-400 uppercase">Or Custom Duration (seconds)</label>
                        <input
                          type="number"
                          value={marqueeSpeed}
                          onChange={e => setMarqueeSpeed(e.target.value)}
                          min={5}
                          max={120}
                          required
                          className="w-full pl-3 pr-3 py-1.5 bg-white border border-gray-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-1 focus:ring-blue-400 mt-1"
                          placeholder="e.g. 25"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Main Info */}
                <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
                  <div className="flex items-center gap-2 mb-4 text-primary-600 font-bold border-b border-gray-50 pb-3">
                    <FiInfo className="text-lg" />
                    <h3 className="text-gray-800 text-base">Footer Brand Info</h3>
                  </div>
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Brand Description</label>
                      <textarea
                        rows={3}
                        value={description}
                        onChange={e => setDescription(e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 resize-none"
                        placeholder="e.g. Your one-stop destination for robotics, electronics..."
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Physical Address</label>
                      <textarea
                        rows={3}
                        value={address}
                        onChange={e => setAddress(e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 resize-none font-mono"
                        placeholder="Enter full physical location address..."
                      />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-gray-500 uppercase">Mobile Number</label>
                        <input
                          type="text"
                          value={footerPhone}
                          onChange={e => setFooterPhone(e.target.value)}
                          required
                          className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                          placeholder="+91 98765 43210"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-gray-500 uppercase">Support Email (Gmail)</label>
                        <input
                          type="email"
                          value={footerEmail}
                          onChange={e => setFooterEmail(e.target.value)}
                          required
                          className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                          placeholder="componentsdukan@gmail.com"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Copyright Text</label>
                      <input
                        type="text"
                        value={copyright}
                        onChange={e => setCopyright(e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="© 2026 ComponentsDukan. All Rights Reserved."
                      />
                    </div>
                  </div>
                </div>

                {/* Newsletter Settings */}
                <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
                  <div className="flex items-center gap-2 mb-4 text-primary-600 font-bold border-b border-gray-50 pb-3">
                    <FiSliders className="text-lg" />
                    <h3 className="text-gray-800 text-base">Newsletter Settings</h3>
                  </div>
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Newsletter Title</label>
                      <input
                        type="text"
                        value={newsletterTitle}
                        onChange={e => setNewsletterTitle(e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="Subscribe to Our Newsletter"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Newsletter Subtitle</label>
                      <input
                        type="text"
                        value={newsletterSubtitle}
                        onChange={e => setNewsletterSubtitle(e.target.value)}
                        required
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="Get the latest IoT project ideas, deals & tutorials in your inbox."
                      />
                    </div>
                  </div>
                </div>

                {/* App Download Links */}
                <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
                  <div className="flex items-center gap-2 mb-4 text-primary-600 font-bold border-b border-gray-50 pb-3">
                    <FiSliders className="text-lg" />
                    <h3 className="text-gray-800 text-base">App Store Download Links</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Google Play Store URL</label>
                      <input
                        type="url"
                        value={playstore}
                        onChange={e => setPlaystore(e.target.value)}
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="https://play.google.com/store/apps/details?id=..."
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase">Apple App Store URL</label>
                      <input
                        type="url"
                        value={appstore}
                        onChange={e => setAppstore(e.target.value)}
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="https://apps.apple.com/app/..."
                      />
                    </div>
                  </div>
                </div>

                {/* Social Links Settings */}
                <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
                  <div className="flex items-center gap-2 mb-4 text-primary-600 font-bold border-b border-gray-50 pb-3">
                    <FiSliders className="text-lg" />
                    <h3 className="text-gray-800 text-base">Social Media URLs</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1.5"><FiFacebook className="text-gray-400" /> Facebook Link</label>
                      <input
                        type="url"
                        value={facebook}
                        onChange={e => setFacebook(e.target.value)}
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="https://facebook.com/yourpage"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1.5"><FiTwitter className="text-gray-400" /> Twitter (X) Link</label>
                      <input
                        type="url"
                        value={twitter}
                        onChange={e => setTwitter(e.target.value)}
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="https://twitter.com/yourhandle"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1.5"><FiInstagram className="text-gray-400" /> Instagram Link</label>
                      <input
                        type="url"
                        value={instagram}
                        onChange={e => setInstagram(e.target.value)}
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="https://instagram.com/yourhandle"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1.5"><FiYoutube className="text-gray-400" /> YouTube Link</label>
                      <input
                        type="url"
                        value={youtube}
                        onChange={e => setYoutube(e.target.value)}
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="https://youtube.com/yourchannel"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-500 uppercase flex items-center gap-1.5"><FiLinkedin className="text-gray-400" /> LinkedIn Link</label>
                      <input
                        type="url"
                        value={linkedin}
                        onChange={e => setLinkedin(e.target.value)}
                        className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                        placeholder="https://linkedin.com/in/yourprofile"
                      />
                    </div>
                  </div>
                </div>

                {/* Footer Navigation Lists */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <LinkListEditor title="Categories Links" list={categoriesLinks} setList={setCategoriesLinks} />
                  <LinkListEditor title="Useful Links" list={usefulLinks} setList={setUsefulLinks} />
                  <LinkListEditor title="Customer Service Links" list={customerServiceLinks} setList={setCustomerServiceLinks} />
                  <LinkListEditor title="Bottom Bar Links (Privacy, Terms, Sitemap)" list={bottomLinks} setList={setBottomLinks} />
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={fetchContent}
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
