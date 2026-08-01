import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSearch, FiPlus, FiEdit, FiTrash2, FiX, FiMapPin, FiClock, FiDollarSign, FiGlobe, FiAlertCircle } from 'react-icons/fi';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';

export default function AdminDeliveryZones() {
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  
  // Modal / Form state
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    country: 'India',
    state: '',
    district: '',
    city: '',
    pincode: '',
    deliveryFee: 40,
    deliveryDays: 3,
    isActive: true
  });
  const [error, setError] = useState('');
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 25;

  const fetchZones = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('admin_token');
      const { data } = await api.get('/delivery-zones', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setZones(data.zones || []);
    } catch (err) {
      console.error('Error fetching delivery zones:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchZones();

    const socket = getSocket();
    const handleUpdate = () => fetchZones();
    socket.on('delivery_zones_update', handleUpdate);
    return () => {
      socket.off('delivery_zones_update', handleUpdate);
    };
  }, []);

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      country: 'India',
      state: '',
      district: '',
      city: '',
      pincode: '',
      deliveryFee: 40,
      deliveryDays: 3,
      isActive: true
    });
    setError('');
    setShowModal(true);
  };

  const openEditModal = (zone) => {
    setEditingId(zone._id);
    setForm({
      country: zone.country || 'India',
      state: zone.state || '',
      district: zone.district || '',
      city: zone.city || '',
      pincode: zone.pincode || '',
      deliveryFee: zone.deliveryFee !== undefined ? zone.deliveryFee : 40,
      deliveryDays: zone.deliveryDays || 3,
      isActive: zone.isActive !== undefined ? zone.isActive : true
    });
    setError('');
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const token = localStorage.getItem('admin_token');
      const h = { Authorization: `Bearer ${token}` };
      if (editingId) {
        await api.put(`/delivery-zones/${editingId}`, form, { headers: h });
      } else {
        await api.post('/delivery-zones', form, { headers: h });
      }
      setShowModal(false);
      fetchZones();
    } catch (err) {
      setError(err.response?.data?.message || 'Error saving delivery configuration');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this district delivery configuration?')) return;
    try {
      const token = localStorage.getItem('admin_token');
      await api.delete(`/delivery-zones/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchZones();
    } catch {
      alert('Failed to delete zone');
    }
  };

  const filtered = zones.filter(z =>
    (z.district || '').toLowerCase().includes(search.toLowerCase()) ||
    (z.pincode || '').toLowerCase().includes(search.toLowerCase()) ||
    (z.city || '').toLowerCase().includes(search.toLowerCase()) ||
    (z.state || '').toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const currentZones = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="min-h-screen bg-gray-50/50">
      <AdminHeader title="District Delivery & Fees Management" />

      <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-5">
        
        {/* Top Control Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-base" />
            <input
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50/80 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 placeholder-gray-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
              placeholder="Search by District, City, State or PIN code..."
              value={search}
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
              >
                <FiX />
              </button>
            )}
          </div>
          
          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 text-xs font-bold border border-blue-100">
              <FiGlobe className="text-sm" /> Total Districts: {zones.length}
            </span>
            <button
              onClick={openAddModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-bold transition-all hover:opacity-90 shadow-xs"
              style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
            >
              <FiPlus className="text-sm" /> Assign District Fee &amp; Estimate
            </button>
          </div>
        </div>

        {/* Zone Registry Table */}
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <div className="w-9 h-9 border-3 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
              <p className="text-xs text-gray-500 font-semibold">Loading district delivery data...</p>
            </div>
          ) : (
            <div className="overflow-x-auto overflow-y-auto w-full max-h-[420px] admin-sidebar-scroll">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead className="sticky top-0 z-10 bg-gray-50/95 backdrop-blur-xs shadow-xs">
                  <tr className="border-b border-gray-200/80 text-[11px] font-black text-gray-500 uppercase tracking-wider">
                    <th className="px-4 py-3.5 align-middle text-left whitespace-nowrap">District / Region</th>
                    <th className="px-4 py-3.5 align-middle text-left whitespace-nowrap">City &amp; State</th>
                    <th className="px-4 py-3.5 align-middle text-left whitespace-nowrap">PIN Code</th>
                    <th className="px-4 py-3.5 align-middle text-center whitespace-nowrap">Delivery Fee (₹ Rupees)</th>
                    <th className="px-4 py-3.5 align-middle text-center whitespace-nowrap">Estimated Delivery</th>
                    <th className="px-4 py-3.5 align-middle text-center whitespace-nowrap">Status</th>
                    <th className="px-4 py-3.5 align-middle text-center whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-16 text-gray-400 font-medium">
                        <div className="flex flex-col items-center gap-2">
                          <FiMapPin className="text-3xl text-gray-300" />
                          <p className="text-sm font-bold text-gray-600">No district delivery records configured</p>
                          <p className="text-xs text-gray-400">Click &quot;Assign District Fee &amp; Estimate&quot; to add new entries.</p>
                        </div>
                      </td>
                    </tr>
                  ) : currentZones.map(zone => (
                    <tr
                      key={zone._id}
                      className="hover:bg-blue-50/30 transition-colors group"
                    >
                      {/* District */}
                      <td className="px-4 py-3.5 align-middle">
                        <div>
                          <p className="font-bold text-gray-900 capitalize">{zone.district || zone.city}</p>
                          <p className="text-[10px] text-gray-400 font-semibold">{zone.country || 'India'}</p>
                        </div>
                      </td>

                      {/* City & State */}
                      <td className="px-4 py-3.5 align-middle">
                        <p className="font-semibold text-gray-800 capitalize leading-snug">{zone.city}</p>
                        <p className="text-[10px] text-gray-500 font-medium capitalize">{zone.state}</p>
                      </td>

                      {/* PIN Code */}
                      <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-primary-600 bg-primary-50 border border-primary-100 px-2 py-0.5 rounded-md">
                          <FiMapPin className="text-[10px]" /> {zone.pincode}
                        </span>
                      </td>

                      {/* Delivery Fee */}
                      <td className="px-4 py-3.5 align-middle text-center whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-extrabold text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                          ₹{zone.deliveryFee ?? 40} Rupees
                        </span>
                      </td>

                      {/* Estimated Days */}
                      <td className="px-4 py-3.5 align-middle text-center whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-extrabold text-xs text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-full">
                          <FiClock className="text-xs" /> {zone.deliveryDays} Days Estimate
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5 align-middle text-center whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold ${zone.isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}`}>
                          {zone.isActive ? 'Active' : 'Disabled'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3.5 align-middle text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => openEditModal(zone)}
                            title="Edit Configuration"
                            className="w-8 h-8 rounded-xl flex items-center justify-center bg-gray-100 text-gray-600 hover:bg-primary-600 hover:text-white transition-all shadow-xs"
                          >
                            <FiEdit className="text-sm" />
                          </button>
                          <button
                            onClick={() => handleDelete(zone._id)}
                            title="Delete"
                            className="w-8 h-8 rounded-xl flex items-center justify-center bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white transition-all shadow-xs"
                          >
                            <FiTrash2 className="text-sm" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-gray-200/80 px-6 py-4 bg-gray-50/50 flex-wrap gap-4">
              <p className="text-xs text-gray-500 font-semibold">
                Showing <span className="text-gray-900 font-bold">{(currentPage - 1) * itemsPerPage + 1}</span> to{' '}
                <span className="text-gray-900 font-bold">{Math.min(currentPage * itemsPerPage, filtered.length)}</span> of{' '}
                <span className="text-gray-900 font-bold">{filtered.length}</span> district zones
              </p>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-700 bg-white hover:bg-gray-100 disabled:opacity-40 transition-all shadow-xs"
                >
                  Prev
                </button>
                
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${
                      currentPage === page
                        ? 'bg-primary-600 text-white shadow-xs'
                        : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-40 transition-all shadow-xs"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit District Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden border border-gray-100"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50/50">
                <h3 className="font-bold text-gray-900 text-sm flex items-center gap-2">
                  <FiMapPin className="text-primary-600" />
                  {editingId ? 'Edit District Delivery & Fee' : 'Assign District Delivery & Fee'}
                </h3>
                <button
                  onClick={() => setShowModal(false)}
                  className="w-8 h-8 rounded-xl bg-gray-100 flex items-center justify-center hover:bg-gray-200 text-gray-500 transition-colors"
                >
                  <FiX />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-5 space-y-4 text-xs">
                {error && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-xl flex items-center gap-2 font-semibold">
                    <FiAlertCircle className="shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">State *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Karnataka"
                      value={form.state}
                      onChange={e => setForm({ ...form, state: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-500/20 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1">District *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Bengaluru Urban"
                      value={form.district}
                      onChange={e => setForm({ ...form, district: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-500/20 font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">City / Hub Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Bengaluru"
                      value={form.city}
                      onChange={e => setForm({ ...form, city: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-500/20 font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1">PIN Code *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 560001"
                      value={form.pincode}
                      onChange={e => setForm({ ...form, pincode: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-500/20 font-mono font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">Delivery Fee (₹) *</label>
                    <input
                      type="number"
                      required
                      min={0}
                      placeholder="e.g. 40"
                      value={form.deliveryFee}
                      onChange={e => setForm({ ...form, deliveryFee: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-500/20 font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1">Estimated Delivery (Days) *</label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={30}
                      placeholder="e.g. 3"
                      value={form.deliveryDays}
                      onChange={e => setForm({ ...form, deliveryDays: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-500/20 font-bold"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="zoneActive"
                    checked={form.isActive}
                    onChange={e => setForm({ ...form, isActive: e.target.checked })}
                    className="w-4 h-4 text-primary-600 rounded focus:ring-primary-500 border-gray-300"
                  />
                  <label htmlFor="zoneActive" className="font-bold text-gray-700 cursor-pointer">
                    Enable Active Delivery Operations for this District
                  </label>
                </div>

                <div className="flex justify-end gap-2 border-t border-gray-100 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-bold hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-white font-bold transition-all shadow-xs"
                    style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
                  >
                    {editingId ? 'Update Configuration' : 'Save Configuration'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
