import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSearch, FiPlus, FiEdit, FiTrash2, FiX, FiCheck, FiAlertCircle, FiLink, FiPhone } from 'react-icons/fi';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';
import AdminPagination from '../../components/admin/AdminPagination';
import RoboLoader from '../../components/ui/RoboLoader';

export default function AdminCouriers() {
  const [couriers, setCouriers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);
  
  // Modal / Form state
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    contact: '',
    website: '',
    trackingUrl: '',
    isActive: true
  });
  const [error, setError] = useState('');

  const fetchCouriers = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/couriers');
      setCouriers(data.couriers || []);
    } catch (err) {
      console.error('Error fetching couriers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCouriers();

    const socket = getSocket();
    const handleUpdate = () => fetchCouriers();
    socket.on('couriers_update', handleUpdate);
    return () => {
      socket.off('couriers_update', handleUpdate);
    };
  }, []);

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      name: '',
      contact: '',
      website: '',
      trackingUrl: '',
      isActive: true
    });
    setError('');
    setShowModal(true);
  };

  const openEditModal = (courier) => {
    setEditingId(courier._id);
    setForm({
      name: courier.name,
      contact: courier.contact || '',
      website: courier.website || '',
      trackingUrl: courier.trackingUrl || '',
      isActive: courier.isActive
    });
    setError('');
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await api.put(`/couriers/${editingId}`, form);
      } else {
        await api.post('/couriers', form);
      }
      setShowModal(false);
      fetchCouriers();
    } catch (err) {
      setError(err.response?.data?.message || 'Error saving courier partner');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this courier partner?')) return;
    try {
      await api.delete(`/couriers/${id}`);
      fetchCouriers();
    } catch (err) {
      alert('Failed to delete courier partner');
    }
  };

  const filtered = couriers.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const currentCouriers = filtered.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col w-full">
      <AdminHeader title="Courier Management" />
      <div className="p-4 sm:p-6 w-full flex-1 flex flex-col">
        
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-5">
          <div className="relative max-w-xs w-full">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all shadow-sm"
              placeholder="Search courier partners..."
              value={search}
              onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
            />
          </div>
          
          <button
            onClick={openAddModal}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-white text-sm font-bold transition-all hover:opacity-90 shadow-sm shrink-0"
            style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
          >
            <FiPlus /> Add Courier Partner
          </button>
        </div>

        {/* Courier Table */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex-1 flex flex-col w-full">
          {loading ? (
            <div className="flex-1 flex items-center justify-center py-12">
              <RoboLoader size="lg" label="Loading courier partners..." />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-400 uppercase tracking-wide">
                    <tr>
                      {['Courier Name', 'Contact Info', 'Website', 'Tracking Base URL', 'Status', 'Actions'].map(h => (
                        <th key={h} className="text-left px-5 py-3.5 font-semibold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-12 text-gray-400 text-sm">
                          No courier partners found
                        </td>
                      </tr>
                    ) : currentCouriers.map(courier => (
                    <motion.tr
                      key={courier._id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="px-5 py-3 font-bold text-gray-800 tracking-wide capitalize">
                        {courier.name}
                      </td>
                      <td className="px-5 py-3 text-gray-500 font-medium text-xs">
                        {courier.contact ? (
                          <span className="flex items-center gap-1"><FiPhone className="text-gray-400" /> {courier.contact}</span>
                        ) : '—'}
                      </td>
                      <td className="px-5 py-3 text-xs">
                        {courier.website ? (
                          <a href={courier.website} target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline flex items-center gap-1">
                            <FiLink /> Visit
                          </a>
                        ) : '—'}
                      </td>
                      <td className="px-5 py-3 text-gray-400 text-xs truncate max-w-xs font-mono">
                        {courier.trackingUrl || '—'}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${courier.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                          {courier.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openEditModal(courier)}
                            title="Edit"
                            className="w-8 h-8 rounded-lg flex items-center justify-center bg-gray-50 text-gray-500 hover:bg-primary-50 hover:text-primary-600 transition-colors"
                          >
                            <FiEdit className="text-sm" />
                          </button>
                          <button
                            onClick={() => handleDelete(courier._id)}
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
              </div>

              <AdminPagination
                currentPage={safePage}
                totalItems={filtered.length}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={setItemsPerPage}
                itemLabel="courier partners"
              />
            </>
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
                  {editingId ? 'Edit Courier Partner' : 'Add Courier Partner'}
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

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Courier Partner Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. BlueDart, Delhivery..."
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Contact Phone / Support</label>
                  <input
                    type="text"
                    placeholder="e.g. +91 1800-XXX-XXXX"
                    value={form.contact}
                    onChange={e => setForm({ ...form, contact: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Website URL</label>
                  <input
                    type="url"
                    placeholder="e.g. https://www.bluedart.com"
                    value={form.website}
                    onChange={e => setForm({ ...form, website: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Tracking Integration Base URL</label>
                  <input
                    type="text"
                    placeholder="e.g. https://bluedart.com/track?id="
                    value={form.trackingUrl}
                    onChange={e => setForm({ ...form, trackingUrl: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-2 cursor-pointer select-none mt-1">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={e => setForm({ ...form, isActive: e.target.checked })}
                      className="rounded border-gray-300 text-primary-600 focus:ring-primary-500/20"
                    />
                    <span className="text-xs font-bold text-gray-700">Courier Active</span>
                  </label>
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
                    Save Courier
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
