import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSave, FiInfo, FiSliders, FiRefreshCw } from 'react-icons/fi';
import AdminHeader from '../../components/admin/AdminHeader';
import api from '../../lib/api';

const AUTH = () => ({ Authorization: `Bearer ${localStorage.getItem('admin_token')}` });

export default function AdminEditHeader() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  const [announcement, setAnnouncement] = useState('');
  const [searchPlaceholder, setSearchPlaceholder] = useState('');
  const [showQuickContact, setShowQuickContact] = useState(true);

  const notify = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchHeaderContent = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/content/header');
      const info = data.data || {};
      setAnnouncement(info.announcement || '');
      setSearchPlaceholder(info.searchPlaceholder || '');
      setShowQuickContact(info.showQuickContact !== false);
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to fetch header configurations', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHeaderContent();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/admin/content/header', {
        data: {
          announcement,
          searchPlaceholder,
          showQuickContact
        }
      }, { headers: AUTH() });
      notify('Header configuration saved successfully!');
    } catch (err) {
      notify(err.response?.data?.message || 'Failed to save configurations', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <AdminHeader title="Header Editor" />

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
            
            {/* Header Settings */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4 text-primary-600 font-bold border-b border-gray-50 pb-3">
                <FiInfo className="text-lg" />
                <h3 className="text-gray-800 text-base">Top Bar Announcement Banner</h3>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase">Announcement Text</label>
                <input
                  type="text"
                  value={announcement}
                  onChange={e => setAnnouncement(e.target.value)}
                  className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1 transition-all"
                  placeholder="e.g. ⚡ Welcome to Robo-Shop! Free shipping on orders above ₹999"
                />
                <span className="text-[11px] text-gray-400 mt-1.5 block">Leave empty to hide the announcement banner on the front-end.</span>
              </div>
            </div>

            {/* Layout controls */}
            <div className="bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4 text-primary-600 font-bold border-b border-gray-50 pb-3">
                <FiSliders className="text-lg" />
                <h3 className="text-gray-800 text-base">Navigation & Search Settings</h3>
              </div>
              <div className="grid grid-cols-1 gap-5">
                <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase">Search Input Placeholder text</label>
                  <input
                    type="text"
                    value={searchPlaceholder}
                    onChange={e => setSearchPlaceholder(e.target.value)}
                    required
                    className="w-full pl-3 pr-3 py-2 bg-gray-50/50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400 mt-1"
                    placeholder="Search ESP32, Arduino, Sensors..."
                  />
                </div>
                <div className="flex items-center justify-between p-3 rounded-2xl border border-gray-100 bg-gray-50/30">
                  <div>
                    <label className="text-xs font-bold text-gray-700 block">Show Quick Contact Info</label>
                    <span className="text-[11px] text-gray-400">Display phone and support email in the top header row</span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showQuickContact}
                      onChange={e => setShowQuickContact(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600" />
                  </label>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={fetchHeaderContent}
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
