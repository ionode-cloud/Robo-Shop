import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSave, FiInfo, FiSliders, FiRefreshCw, FiFacebook, FiTwitter, FiGithub, FiYoutube, FiInstagram, FiLinkedin } from 'react-icons/fi';
import AdminHeader from '../../components/admin/AdminHeader';
import api from '../../lib/api';

const AUTH = () => ({ Authorization: `Bearer ${localStorage.getItem('admin_token')}` });

export default function AdminEditHeaderFooter() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [activeTab, setActiveTab] = useState('header'); // 'header' | 'footer'

  // Header State
  const [announcement, setAnnouncement] = useState('');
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

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchContent = async () => {
    setLoading(true);
    try {
      const [headerRes, footerRes] = await Promise.all([
        api.get('/admin/content/header'),
        api.get('/admin/content/footer')
      ]);

      const headerInfo = headerRes.data.data || {};
      setAnnouncement(headerInfo.announcement || '');
      setEmail(headerInfo.email || 'support@robo-shop.in');
      setPhone(headerInfo.phone || '+91 98765 43210');

      const footerInfo = footerRes.data.data || {};
      setCopyright(footerInfo.copyright || '');
      setDescription(footerInfo.description || '');
      setAddress(footerInfo.address || '');
      setFooterPhone(footerInfo.phone || '');
      setFooterEmail(footerInfo.email || '');
      setFacebook(footerInfo.facebook || '');
      setTwitter(footerInfo.twitter || '');
      setInstagram(footerInfo.instagram || '');
      setYoutube(footerInfo.youtube || '');
      setLinkedin(footerInfo.linkedin || '');
      setPlaystore(footerInfo.playstore || '');
      setAppstore(footerInfo.appstore || '');
      setNewsletterTitle(footerInfo.newsletterTitle || '');
      setNewsletterSubtitle(footerInfo.newsletterSubtitle || '');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to fetch configurations', 'error');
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
      await Promise.all([
        api.put('/admin/content/header', {
          data: { announcement, email, phone }
        }, { headers: AUTH() }),
        api.put('/admin/content/footer', {
          data: {
            copyright, description, address, phone: footerPhone, email: footerEmail,
            facebook, twitter, instagram, youtube, linkedin,
            playstore, appstore, newsletterTitle, newsletterSubtitle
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
        {loading ? (
          <div className="flex items-center justify-center py-32">
            <div className="w-10 h-10 border-2 border-blue-200 border-t-blue-500 rounded-full animate-spin" />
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
                    <h3 className="text-gray-800 text-base">Header Top Info Settings</h3>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase">Gmail / Support Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all"
                      placeholder="support@robo-shop.in"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-gray-500 uppercase">Mobile Number</label>
                    <input
                      type="text"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      required
                      className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all"
                      placeholder="+91 98765 43210"
                    />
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
                          placeholder="support@robo-shop.in"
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
                        placeholder="© 2026 Robo-Shop. All Rights Reserved."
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
