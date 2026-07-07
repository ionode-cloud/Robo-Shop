import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSearch, FiPlus, FiEdit, FiTrash2, FiX, FiMapPin, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';
import api from '../../lib/api';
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
    deliveryDays: 3,
    isActive: true
  });
  const [error, setError] = useState('');
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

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
  }, []);

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      country: 'India',
      state: '',
      district: '',
      city: '',
      pincode: '',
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
      state: zone.state,
      district: zone.district || '',
      city: zone.city,
      pincode: zone.pincode,
      deliveryDays: zone.deliveryDays,
      isActive: zone.isActive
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
      setError(err.response?.data?.message || 'Error saving delivery zone');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this delivery zone?')) return;
    try {
      const token = localStorage.getItem('admin_token');
      await api.delete(`/delivery-zones/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchZones();
    } catch (err) {
      alert('Failed to delete zone');
    }
  };

  const filtered = zones.filter(z =>
    z.pincode.toLowerCase().includes(search.toLowerCase()) ||
    z.city.toLowerCase().includes(search.toLowerCase()) ||
    z.state.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-50/50">
      <AdminHeader title="Delivery Zone Management" />
      <div className="p-6">
        
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-5">
          <div className="relative max-w-xs w-full">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all shadow-sm"
              placeholder="Search by PIN, city, state..."
              value={search}
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
            />
          </div>
          
          <button
            onClick={openAddModal}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-white text-sm font-bold transition-all hover:opacity-90 shadow-sm shrink-0"
            style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
          >
            <FiPlus /> Add Delivery Zone
          </button>
        </div>

        {/* Zone Registry Table */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-400 uppercase tracking-wide">
                  <tr>
                    {['PIN Code', 'City', 'State', 'District', 'Delivery Days', 'Status', 'Actions'].map(h => (
                      <th key={h} className="text-left px-5 py-3.5 font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-gray-400 text-sm">
                        No delivery zone configurations found
                      </td>
                    </tr>
                  ) : filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map(zone => (
                    <motion.tr
                      key={zone._id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <FiMapPin className="text-primary-500 text-xs shrink-0" />
                          <span className="font-bold text-gray-800 tracking-wider">
                            {zone.pincode}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-gray-700 capitalize font-medium">
                        {zone.city}
                      </td>
                      <td className="px-5 py-3 text-gray-500 font-semibold text-xs capitalize">
                        {zone.state}
                      </td>
                      <td className="px-5 py-3 text-gray-400 text-xs">
                        {zone.district || '—'}
                      </td>
                      <td className="px-5 py-3 font-semibold text-gray-700">
                        {zone.deliveryDays} Days
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${zone.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                          {zone.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openEditModal(zone)}
                            title="Edit"
                            className="w-8 h-8 rounded-lg flex items-center justify-center bg-gray-50 text-gray-500 hover:bg-primary-50 hover:text-primary-600 transition-colors"
                          >
                            <FiEdit className="text-sm" />
                          </button>
                          <button
                            onClick={() => handleDelete(zone._id)}
                            title="Delete"
                            className="w-8 h-8 rounded-lg flex items-center justify-center bg-red-50 text-red-500 hover:bg-red-100 transition-colors"
                          >
                            <FiTrash2 className="text-sm" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>

              {/* Pagination controls */}
              {filtered.length > itemsPerPage && (
                <div className="flex items-center justify-between border-t border-gray-100 px-6 py-4 bg-white rounded-b-2xl flex-wrap gap-4">
                  <div className="flex flex-1 justify-between sm:hidden">
                    <button
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 transition-all"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(filtered.length / itemsPerPage)))}
                      disabled={currentPage === Math.ceil(filtered.length / itemsPerPage)}
                      className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 transition-all"
                    >
                      Next
                    </button>
                  </div>
                  <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs text-gray-500 font-semibold">
                        Showing <span className="text-gray-800 font-bold">{Math.min((currentPage - 1) * itemsPerPage + 1, filtered.length)}</span> to{' '}
                        <span className="text-gray-800 font-bold">{Math.min(currentPage * itemsPerPage, filtered.length)}</span> of{' '}
                        <span className="text-gray-800 font-bold">{filtered.length}</span> entries
                      </p>
                    </div>
                    <div>
                      <nav className="isolate inline-flex -space-x-px rounded-xl shadow-sm border border-gray-200 overflow-hidden" aria-label="Pagination">
                        <button
                          onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                          disabled={currentPage === 1}
                          className="relative inline-flex items-center px-3 py-2 text-gray-400 hover:bg-gray-50 bg-white disabled:opacity-50 transition-all"
                        >
                          &lt;
                        </button>
                        {Array.from({ length: Math.ceil(filtered.length / itemsPerPage) }, (_, i) => i + 1).map(page => (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`relative inline-flex items-center px-3.5 py-2 text-xs font-bold transition-all border-r border-gray-200 last:border-0 ${
                              currentPage === page
                                ? 'bg-blue-600 text-white'
                                : 'text-gray-700 hover:bg-gray-50 bg-white'
                            }`}
                          >
                            {page}
                          </button>
                        ))}
                        <button
                          onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(filtered.length / itemsPerPage)))}
                          disabled={currentPage === Math.ceil(filtered.length / itemsPerPage)}
                          className="relative inline-flex items-center px-3 py-2 text-gray-400 hover:bg-gray-50 bg-white disabled:opacity-50 transition-all"
                        >
                          &gt;
                        </button>
                      </nav>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl border border-gray-100 shadow-2xl max-w-md w-full overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-white">
                <h3 className="font-display font-bold text-gray-900 text-base">
                  {editingId ? 'Edit Delivery Zone' : 'Add Delivery Zone'}
                </h3>
                <button
                  onClick={() => setShowModal(false)}
                  className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
                >
                  <FiX />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-5 space-y-4">
                {error && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-lg flex items-center gap-1.5">
                    <FiAlertCircle />
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">PIN Code *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 560001"
                      value={form.pincode}
                      onChange={e => setForm({ ...form, pincode: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">City *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Bengaluru"
                      value={form.city}
                      onChange={e => setForm({ ...form, city: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">State *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Karnataka"
                      value={form.state}
                      onChange={e => setForm({ ...form, state: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">District</label>
                    <input
                      type="text"
                      placeholder="e.g. Bengaluru Urban"
                      value={form.district}
                      onChange={e => setForm({ ...form, district: e.target.value })}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Delivery Time (Days) *</label>
                    <input
                      type="number"
                      required
                      min={1}
                      value={form.deliveryDays}
                      onChange={e => setForm({ ...form, deliveryDays: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-2">Zone Status</label>
                    <label className="flex items-center gap-2 cursor-pointer select-none mt-1">
                      <input
                        type="checkbox"
                        checked={form.isActive}
                        onChange={e => setForm({ ...form, isActive: e.target.checked })}
                        className="rounded border-gray-300 text-primary-600 focus:ring-primary-500/20"
                      />
                      <span className="text-xs font-bold text-gray-700">Zone Active</span>
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg text-white text-xs font-bold transition-all shadow-md"
                    style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
                  >
                    Save Zone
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
