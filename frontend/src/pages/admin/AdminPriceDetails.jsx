import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  FiSearch, FiPlus, FiEdit, FiTrash2, FiX, FiCheckCircle,
  FiXCircle, FiDollarSign, FiPercent, FiInfo, FiMapPin, FiTruck
} from 'react-icons/fi';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';
import AdminPagination from '../../components/admin/AdminPagination';
import AdminDeliveryZones from './AdminDeliveryZones';
import { computeExtraFees } from '../../utils/extraFees';
import RoboLoader from '../../components/ui/RoboLoader';

const EMPTY_FORM = {
  name: '',
  type: 'fixed',
  appliesTo: 'all',
  amount: '',
  minOrderFree: '',
  description: '',
  isActive: true,
};

export default function AdminPriceDetails() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab =
    tabParam === 'delivery-zones'
      ? 'delivery-zones'
      : tabParam === 'cod-fee'
        ? 'cod-fee'
        : 'extra-fees';
  const [fees, setFees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [previewSubtotal, setPreviewSubtotal] = useState(500);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errorMsg, setErrorMsg] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  const fetchFees = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/price-details/admin');
      setFees(data.fees || []);
    } catch (err) {
      console.error('Failed to load price details:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFees();
    const socket = getSocket();
    const onUpdate = () => fetchFees();
    socket.on('price_details_update', onUpdate);
    return () => {
      socket.off('price_details_update', onUpdate);
    };
  }, [fetchFees]);

  const isCodTab = activeTab === 'cod-fee';

  const openAddModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      appliesTo: isCodTab ? 'cod' : 'all',
      name: isCodTab ? 'COD Fee' : '',
    });
    setErrorMsg('');
    setShowModal(true);
  };

  const openEditModal = (fee) => {
    setEditingId(fee._id);
    setForm({
      name: fee.name || '',
      type: fee.type || 'fixed',
      appliesTo: fee.appliesTo === 'cod' ? 'cod' : 'all',
      amount: fee.amount ?? '',
      minOrderFree: fee.minOrderFree ? String(fee.minOrderFree) : '',
      description: fee.description || '',
      isActive: fee.isActive !== false,
    });
    setErrorMsg('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = form.name.trim();
    const numAmount = Number(form.amount);
    const numMinFree = form.minOrderFree === '' ? 0 : Number(form.minOrderFree);

    if (!cleanName) return setErrorMsg('Fee name is required (e.g. Platform Fee)');
    if (form.amount === '' || !Number.isFinite(numAmount) || numAmount < 0) {
      return setErrorMsg('Enter a valid non-negative fee amount');
    }
    if (form.type === 'percentage' && numAmount > 100) {
      return setErrorMsg('Percentage fee cannot exceed 100%');
    }
    if (!Number.isFinite(numMinFree) || numMinFree < 0) {
      return setErrorMsg('Free-above order amount must be 0 or higher');
    }

    const payload = {
      name: cleanName,
      type: form.type,
      appliesTo: form.appliesTo === 'cod' ? 'cod' : 'all',
      amount: numAmount,
      minOrderFree: numMinFree,
      description: form.description.trim(),
      isActive: Boolean(form.isActive),
    };

    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/price-details/${editingId}`, payload);
      } else {
        await api.post('/price-details', payload);
      }
      setShowModal(false);
      fetchFees();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to save fee configuration');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (fee) => {
    try {
      await api.put(`/price-details/${fee._id}`, { isActive: !fee.isActive });
      fetchFees();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to toggle fee status');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete "${name}" extra fee? It will no longer apply to new user checkouts.`)) return;
    try {
      await api.delete(`/price-details/${id}`);
      fetchFees();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete fee');
    }
  };

  const scopedFees = fees.filter((f) =>
    isCodTab ? f.appliesTo === 'cod' : (f.appliesTo || 'all') !== 'cod'
  );

  const filtered = scopedFees.filter((f) =>
    (f.name || '').toLowerCase().includes(search.toLowerCase()) ||
    (f.description || '').toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const pagedFees = filtered.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, search]);

  const activeFees = scopedFees.filter((f) => f.isActive !== false);
  const { breakdown: sampleBreakdown, total: sampleExtraTotal } = computeExtraFees(
    Number(previewSubtotal) || 0,
    activeFees,
    isCodTab ? 'COD' : 'all'
  );

  const handleTabSwitch = (tabKey) => {
    if (tabKey === 'delivery-zones' || tabKey === 'cod-fee') {
      setSearchParams({ tab: tabKey });
    } else {
      setSearchParams({});
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col w-full">
      <AdminHeader title="Price Details & Fees" />
      <div className="p-4 sm:p-6 w-full flex-1 flex flex-col space-y-5">
        {/* Sub-navigation tabs matching PagesManagementTabs */}
        <div className="bg-white rounded-2xl border border-gray-100 p-2 shadow-sm flex items-center gap-2 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => handleTabSwitch('extra-fees')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'extra-fees'
                ? 'text-white shadow-md shadow-blue-500/20'
                : 'text-gray-600 bg-gray-50 hover:bg-gray-100 hover:text-gray-900'
            }`}
            style={activeTab === 'extra-fees' ? { background: 'linear-gradient(135deg, #2563EB, #06B6D4)' } : {}}
          >
            <FiDollarSign className="text-sm shrink-0" />
            <span>Extra Fees (Platform &amp; Charges)</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabSwitch('cod-fee')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'cod-fee'
                ? 'text-white shadow-md shadow-blue-500/20'
                : 'text-gray-600 bg-gray-50 hover:bg-gray-100 hover:text-gray-900'
            }`}
            style={activeTab === 'cod-fee' ? { background: 'linear-gradient(135deg, #2563EB, #06B6D4)' } : {}}
          >
            <FiTruck className="text-sm shrink-0" />
            <span>COD Fee</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabSwitch('delivery-zones')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'delivery-zones'
                ? 'text-white shadow-md shadow-blue-500/20'
                : 'text-gray-600 bg-gray-50 hover:bg-gray-100 hover:text-gray-900'
            }`}
            style={activeTab === 'delivery-zones' ? { background: 'linear-gradient(135deg, #2563EB, #06B6D4)' } : {}}
          >
            <FiMapPin className="text-sm shrink-0" />
            <span>District Delivery &amp; Fees</span>
          </button>
        </div>

        {activeTab === 'delivery-zones' ? (
          <AdminDeliveryZones embedded />
        ) : (
          <>
        {/* Info & Live Preview Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-primary-700 font-bold text-sm mb-1.5">
                <FiInfo />
                <span>
                  {isCodTab
                    ? 'Cash on Delivery (COD) Extra Charges'
                    : 'Automatic Checkout & Cart Extra Charges'}
                </span>
              </div>
              <p className="text-xs text-gray-500 leading-relaxed">
                {isCodTab ? (
                  <>
                    Configure <strong>Cash on Delivery (COD) Fees</strong> here. Any active COD fee is automatically shown
                    in <strong>Price Details</strong> and added to the customer&apos;s payable amount only when they select{' '}
                    <strong>Cash on Delivery (COD)</strong> at checkout (online Razorpay payments are not charged COD fees).
                  </>
                ) : (
                  <>
                    Configure extra charges such as <strong>Platform Fee</strong>, <strong>Handling Fee</strong>, or{' '}
                    <strong>Packaging Charge</strong>. Every active fee configured here is automatically displayed in the
                    user&apos;s Cart, Checkout Price Details, Invoice, and added to their payment total (Razorpay &amp; COD).
                  </>
                )}
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <div className="px-3.5 py-2 rounded-xl bg-blue-50 text-blue-700 text-xs font-bold">
                Active {isCodTab ? 'COD Fees' : 'Fees'}: {activeFees.length}
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-gray-100 text-gray-600 text-xs font-bold">
                Inactive {isCodTab ? 'COD Fees' : 'Fees'}: {scopedFees.length - activeFees.length}
              </div>
            </div>
          </div>

          {/* Live Checkout Simulation Card */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                {isCodTab ? 'Live COD Preview' : 'Live Checkout Preview'}
              </span>
              <div className="flex items-center gap-1 text-xs">
                <span className="text-gray-400">Subtotal ₹</span>
                <input
                  type="number"
                  min={1}
                  value={previewSubtotal}
                  onChange={(e) => setPreviewSubtotal(e.target.value)}
                  className="w-20 px-2 py-1 border border-gray-200 rounded-lg text-xs font-bold text-gray-800 text-right outline-none focus:border-primary-500"
                />
              </div>
            </div>
            <div className="space-y-1.5 text-xs border-t border-gray-100 pt-2.5">
              {sampleBreakdown.length === 0 ? (
                <p className="text-gray-400 italic py-1">
                  No active {isCodTab ? 'COD fees' : 'extra fees'} apply for ₹{Number(previewSubtotal) || 0}.
                </p>
              ) : (
                sampleBreakdown.map((item) => (
                  <div key={item._id} className="flex items-center justify-between text-gray-600">
                    <span>{item.name}</span>
                    {item.waived ? (
                      <span className="text-emerald-600 font-bold">FREE</span>
                    ) : (
                      <span className="font-semibold text-gray-800">+₹{item.amount}</span>
                    )}
                  </div>
                ))
              )}
              <div className="flex items-center justify-between pt-2 border-t border-dashed border-gray-200 font-bold text-gray-900">
                <span>{isCodTab ? 'COD Fees Added' : 'Extra Fees Added'}</span>
                <span className="text-primary-700">+₹{sampleExtraTotal}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Search & Add Button */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input
              type="text"
              placeholder={isCodTab ? 'Search COD fees...' : 'Search extra fees (e.g. Platform Fee)...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm outline-none focus:border-primary-500 shadow-sm"
            />
          </div>
          <button
            onClick={openAddModal}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-bold shadow-md shadow-blue-500/20 hover:opacity-95 transition-all"
            style={{ background: 'linear-gradient(135deg, #2563eb, #0ea5e9)' }}
          >
            <FiPlus />
            <span>{isCodTab ? 'Add COD Fee' : 'Add Extra Fee'}</span>
          </button>
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex-1 flex flex-col w-full">
          {loading ? (
            <div className="py-12 flex-1 flex items-center justify-center">
              <RoboLoader size="lg" label={`Loading ${isCodTab ? 'COD fees' : 'extra fees'}...`} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 flex-1 flex items-center justify-center text-center text-gray-400 text-sm">
              {search
                ? `No ${isCodTab ? 'COD fees' : 'extra fees'} match your search.`
                : isCodTab
                  ? 'No COD fee configured yet. Click "Add COD Fee" to charge a fee when users choose Cash on Delivery.'
                  : 'No extra fees configured yet. Click "Add Extra Fee" to create Platform Fee or other charges.'}
            </div>
          ) : (
            <>
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/70 text-[11px] font-bold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    <th className="px-5 py-3.5">Fee Name</th>
                    <th className="px-5 py-3.5">Type</th>
                    <th className="px-5 py-3.5">Charge</th>
                    <th className="px-5 py-3.5">Free Above</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {pagedFees.map((fee) => (
                    <tr key={fee._id} className="hover:bg-blue-50/30 transition-colors">
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-gray-800">{fee.name}</p>
                        {fee.description && (
                          <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{fee.description}</p>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700">
                          {fee.type === 'percentage' ? <FiPercent className="text-[11px]" /> : <FiDollarSign className="text-[11px]" />}
                          {fee.type === 'percentage' ? 'Percentage (%)' : 'Fixed (₹)'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-bold text-gray-800">
                        {fee.type === 'percentage' ? `${fee.amount}% of subtotal` : `₹${fee.amount}`}
                      </td>
                      <td className="px-5 py-3.5 text-gray-600 text-xs font-semibold">
                        {fee.minOrderFree > 0 ? `Orders ≥ ₹${fee.minOrderFree}` : 'Always applied'}
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          onClick={() => handleToggleActive(fee)}
                          title="Click to toggle Active/Inactive"
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold transition-colors ${
                            fee.isActive
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                          }`}
                        >
                          {fee.isActive ? <FiCheckCircle /> : <FiXCircle />}
                          {fee.isActive ? 'Active' : 'Inactive'}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => openEditModal(fee)}
                            className="p-2 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors"
                            title="Edit Fee"
                          >
                            <FiEdit />
                          </button>
                          <button
                            onClick={() => handleDelete(fee._id, fee.name)}
                            className="p-2 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                            title="Delete Fee"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </td>
                    </tr>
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
              itemLabel={isCodTab ? 'COD fees' : 'extra fees'}
            />
            </>
          )}
        </div>
          </>
        )}
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-gray-100 overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">
                {editingId
                  ? form.appliesTo === 'cod'
                    ? 'Edit COD Fee'
                    : 'Edit Extra Fee'
                  : isCodTab
                    ? 'Add COD Fee'
                    : 'Add Extra Fee'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100"
              >
                <FiX />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {errorMsg && (
                <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1.5">
                  Fee Name *
                </label>
                <input
                  type="text"
                  placeholder={isCodTab ? 'e.g. COD Fee, Cash Handling Charge' : 'e.g. Platform Fee, Packaging Fee, Handling Charge'}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  maxLength={80}
                  required
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-primary-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1.5">
                    Fee Type
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-primary-500 bg-white"
                  >
                    <option value="fixed">Fixed (₹)</option>
                    <option value="percentage">Percentage (%)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1.5">
                    {form.type === 'percentage' ? 'Percentage (%) *' : 'Amount (₹) *'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={form.type === 'percentage' ? 100 : undefined}
                    step="0.01"
                    placeholder={form.type === 'percentage' ? 'e.g. 2' : 'e.g. 15'}
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    required
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-primary-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1.5">
                  Free Above Order Subtotal (₹, optional)
                </label>
                <input
                  type="number"
                  min={0}
                  placeholder="Leave 0 or blank to apply to every order"
                  value={form.minOrderFree}
                  onChange={(e) => setForm({ ...form, minOrderFree: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-primary-500"
                />
                <p className="text-[11px] text-gray-400 mt-1">
                  If set (e.g. 999), orders at or above ₹999 get this fee waived as FREE.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1.5">
                  Note / Description (optional)
                </label>
                <input
                  type="text"
                  placeholder="Shown as tooltip/note or admin reference"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  maxLength={200}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm outline-none focus:border-primary-500"
                />
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer select-none pt-1">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="w-4 h-4 text-primary-600 rounded border-gray-300"
                />
                <span className="text-sm font-semibold text-gray-700">
                  Active (show to users &amp; add at checkout)
                </span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl text-white text-sm font-bold shadow-md disabled:opacity-60"
                  style={{ background: 'linear-gradient(135deg, #2563eb, #0ea5e9)' }}
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Fee'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
