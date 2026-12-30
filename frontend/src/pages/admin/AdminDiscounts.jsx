import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiSearch, FiPlus, FiEdit, FiTrash2, FiX, FiTag } from 'react-icons/fi';
import api from '../../lib/api';
import AdminHeader from '../../components/admin/AdminHeader';
import AdminPagination from '../../components/admin/AdminPagination';
import RoboLoader from '../../components/ui/RoboLoader';

export default function AdminDiscounts() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);
  
  // Modal / Form state
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [codeInput, setCodeInput] = useState('');
  const [typeInput, setTypeInput] = useState('percentage'); // 'percentage' or 'fixed'
  const [valueInput, setValueInput] = useState('');
  const [isActiveInput, setIsActiveInput] = useState(true);

  const fetchCoupons = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/coupons');
      setCoupons(data.coupons || []);
    } catch (err) {
      console.error('Failed to load coupons:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoupons();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const openAddModal = () => {
    setEditingId(null);
    setCodeInput('');
    setTypeInput('percentage');
    setValueInput('');
    setIsActiveInput(true);
    setShowModal(true);
  };

  const openEditModal = (coupon) => {
    setEditingId(coupon._id);
    setCodeInput(coupon.code);
    setTypeInput(coupon.type || 'percentage');
    setValueInput(coupon.value !== undefined ? coupon.value : coupon.discount || '');
    setIsActiveInput(coupon.isActive);
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!codeInput.trim()) return alert('Coupon code is required');
    const numericVal = Number(valueInput);
    if (isNaN(numericVal) || numericVal < 1) {
      return alert('Enter a valid discount value of at least 1');
    }
    if (typeInput === 'percentage' && numericVal > 100) {
      return alert('Percentage discount cannot exceed 100%');
    }

    try {
      await api.post('/coupons', {
        code: codeInput.trim().toUpperCase(),
        type: typeInput,
        value: numericVal,
        isActive: isActiveInput
      });
      setShowModal(false);
      fetchCoupons();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save coupon');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this coupon?')) return;
    try {
      await api.delete(`/coupons/${id}`);
      fetchCoupons();
    } catch (err) {
      alert('Failed to delete coupon');
    }
  };

  const filtered = coupons.filter(c =>
    c.code.toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);

  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col w-full">
      <AdminHeader title="Discounts & Coupons" />
      <div className="p-4 sm:p-6 w-full flex-1 flex flex-col">
        
        {/* Top search & Add Button */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-5">
          <div className="relative max-w-xs w-full">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
              placeholder="Search coupons..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          
          <button
            onClick={openAddModal}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg text-white text-sm font-bold transition-all hover:opacity-90 shadow-sm shrink-0"
            style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
          >
            <FiPlus /> Add Coupon
          </button>
        </div>

        {/* Configurations Table */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex-1 flex flex-col w-full">
          {loading ? (
            <div className="flex-1 flex items-center justify-center py-12">
              <RoboLoader size="lg" label="Loading coupons..." />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-400 uppercase tracking-wide">
                    <tr>
                      {['Coupon Code', 'Discount Type', 'Discount Value', 'Status', 'Created Date', 'Actions'].map(h => (
                        <th key={h} className="text-left px-5 py-3.5 font-semibold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                     {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center py-12 text-gray-400 text-sm">
                          No coupon configurations found
                        </td>
                      </tr>
                    ) : filtered.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage).map(coupon => (
                    <motion.tr
                      key={coupon._id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <FiTag className="text-primary-500 text-xs shrink-0" />
                          <span className="font-bold text-gray-800 tracking-wider">
                            {coupon.code}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-gray-500 font-semibold text-xs capitalize">
                        {coupon.type === 'fixed' ? 'Fixed Amount' : 'Percentage (%)'}
                      </td>
                      <td className="px-5 py-3 font-semibold text-green-600">
                        {coupon.type === 'fixed' 
                          ? `₹${(coupon.value !== undefined ? coupon.value : coupon.discount).toLocaleString('en-IN')}` 
                          : `${coupon.value !== undefined ? coupon.value : coupon.discount}% Off`
                        }
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${coupon.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                          {coupon.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-gray-400 text-xs">
                        {new Date(coupon.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openEditModal(coupon)}
                            title="Edit"
                            className="w-8 h-8 rounded-lg flex items-center justify-center bg-gray-50 text-gray-500 hover:bg-primary-50 hover:text-primary-600 transition-colors"
                          >
                            <FiEdit className="text-sm" />
                          </button>
                          <button
                            onClick={() => handleDelete(coupon._id)}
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
                itemLabel="coupons"
              />
            </>
          )}
        </div>

        {/* Modal form */}
        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-white rounded-2xl border border-gray-100 shadow-2xl max-w-md w-full overflow-hidden"
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                <h3 className="font-display font-bold text-gray-800 text-base">
                  {editingId ? 'Edit Coupon' : 'Create Coupon Code'}
                </h3>
                <button
                  onClick={() => setShowModal(false)}
                  className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition"
                >
                  <FiX />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                <div>
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-1.5 block">
                    Coupon Code
                  </label>
                  <input
                    type="text"
                    required
                    disabled={editingId}
                    placeholder="e.g. FESTIVE30"
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all uppercase tracking-widest font-semibold"
                    value={codeInput}
                    onChange={e => setCodeInput(e.target.value)}
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-1.5 block">
                    Discount Type
                  </label>
                  <select
                    value={typeInput}
                    onChange={e => setTypeInput(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-semibold text-gray-700 cursor-pointer bg-white"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (Flat ₹)</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-1.5 block">
                    {typeInput === 'percentage' ? 'Discount Percentage (%)' : 'Discount Amount (₹)'}
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={typeInput === 'percentage' ? 100 : undefined}
                    placeholder={typeInput === 'percentage' ? "e.g. 20" : "e.g. 150"}
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all font-semibold text-gray-700"
                    value={valueInput}
                    onChange={e => setValueInput(e.target.value)}
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="isActive"
                    checked={isActiveInput}
                    onChange={e => setIsActiveInput(e.target.checked)}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500/20"
                  />
                  <label htmlFor="isActive" className="text-xs font-semibold text-gray-600 cursor-pointer select-none">
                    Active Coupon (Enable for checkout)
                  </label>
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-gray-100 mt-6 justify-end">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 text-xs font-bold text-gray-500 hover:bg-gray-50 rounded-lg transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-lg text-white text-xs font-bold transition hover:opacity-90 shadow-sm"
                    style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}
                  >
                    {editingId ? 'Save Changes' : 'Create Coupon'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </div>
    </div>
  );
}
