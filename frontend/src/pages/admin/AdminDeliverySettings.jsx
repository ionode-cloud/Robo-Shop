import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiCheck, FiSettings, FiSave, FiAlertCircle } from 'react-icons/fi';
import api from '../../lib/api';
import AdminHeader from '../../components/admin/AdminHeader';

export default function AdminDeliverySettings() {
  const [settings, setSettings] = useState({
    standardDeliveryDays: 5,
    expressDeliveryDays: 2,
    sameDayDelivery: false,
    freeDeliveryMinOrder: 500,
    shippingCharge: 40,
    codAvailable: true
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/delivery-settings');
      if (data.success && data.settings) {
        setSettings(data.settings);
      }
    } catch (err) {
      console.error('Error fetching settings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const saveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const token = localStorage.getItem('admin_token');
      const { data } = await api.put('/delivery-settings', settings, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (data.success) {
        setMessage({ type: 'success', text: data.message });
        setTimeout(() => setMessage(null), 3000);
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to update settings' });
    } finally {
      setSaving(false);
    }
  };

  const f = (k, v) => setSettings(prev => ({ ...prev, [k]: v }));

  return (
    <div className="min-h-screen bg-gray-50/50">
      <AdminHeader title="Delivery Settings" />
      <div className="p-6 max-w-2xl">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-2">
            <FiSettings className="text-primary-600 text-lg" />
            <h2 className="font-display font-bold text-gray-900 text-base">Configure Shipping & Estimations</h2>
          </div>

          <form onSubmit={saveSettings} className="p-6 space-y-6">
            {message && (
              <div
                className={`p-4 rounded-xl text-sm font-semibold flex items-center gap-2 border ${
                  message.type === 'success'
                    ? 'bg-green-50 border-green-200 text-green-700'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                {message.type === 'success' ? <FiCheck /> : <FiAlertCircle />}
                {message.text}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Standard Delivery (Days) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={settings.standardDeliveryDays}
                  onChange={e => f('standardDeliveryDays', Number(e.target.value))}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Express Delivery (Days) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={settings.expressDeliveryDays}
                  onChange={e => f('expressDeliveryDays', Number(e.target.value))}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Free Delivery Min Order (₹) *</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={settings.freeDeliveryMinOrder}
                  onChange={e => f('freeDeliveryMinOrder', Number(e.target.value))}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Standard Shipping Fee (₹) *</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={settings.shippingCharge}
                  onChange={e => f('shippingCharge', Number(e.target.value))}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                />
              </div>
            </div>

            <div className="border-t border-gray-100 pt-6 space-y-4">
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={settings.codAvailable}
                  onChange={e => f('codAvailable', e.target.checked)}
                  className="rounded border-gray-300 text-primary-600 focus:ring-primary-500/20 w-4 h-4"
                />
                <div>
                  <p className="text-sm font-semibold text-gray-800">Cash on Delivery (COD)</p>
                  <p className="text-xs text-gray-400">Allow customers to choose cash on delivery at checkout</p>
                </div>
              </label>

              <label className="flex items-center gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={settings.sameDayDelivery}
                  onChange={e => f('sameDayDelivery', e.target.checked)}
                  className="rounded border-gray-300 text-primary-600 focus:ring-primary-500/20 w-4 h-4"
                />
                <div>
                  <p className="text-sm font-semibold text-gray-800">Same Day Delivery Availability</p>
                  <p className="text-xs text-gray-400">Show same-day shipping eligibility metrics on qualified routes</p>
                </div>
              </label>
            </div>

            <div className="flex justify-end pt-4 border-t border-gray-100">
              <button
                type="submit"
                disabled={saving || loading}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-bold disabled:opacity-60 transition-all shadow-md hover:scale-102"
                style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
              >
                {saving ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <FiSave />
                )}
                Save Configurations
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
