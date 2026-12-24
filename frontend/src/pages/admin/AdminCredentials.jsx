import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiSearch, FiPlus, FiEdit2, FiTrash2, FiCheck, FiX, FiLock, FiEye, FiEyeOff } from 'react-icons/fi';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';
import RoboLoader from '../../components/ui/RoboLoader';

// Transient in-memory cache for passwords newly created/updated in this SPA tab only.
// Never persisted to MongoDB, localStorage, sessionStorage, or returned by any API.
const sessionPasswordsMap = new Map();

/* ── Add/Edit Admin Modal ── */
function CredentialsModal({ admin, onClose, onSave }) {
  const [form, setForm] = useState(
    admin ? { ...admin, password: '' } : { fullName: '', email: '', password: '', mobile: '' }
  );
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      let savedAdminId = admin?._id || null;
      if (admin?._id) {
        // Edit
        const { data } = await api.put(`/admin/credentials/${admin._id}`, form);
        savedAdminId = data?.admin?._id || admin._id;
      } else {
        // Create new
        const { data } = await api.post(`/admin/credentials`, form);
        savedAdminId = data?.admin?._id || null;
      }
      onSave(
        savedAdminId && form.password
          ? { adminId: String(savedAdminId), password: form.password }
          : null
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Error saving admin credentials');
    } finally { setSaving(false); }
  };

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white">
          <h2 className="font-display font-bold text-base text-gray-900">
            {admin?._id ? 'Edit Admin Credentials' : 'Add New Admin Account'}
          </h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors">
            <FiX />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-semibold">
            {error}
          </div>
        )}

        <form onSubmit={save} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Full Name *</label>
            <input
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
              value={form.fullName}
              onChange={e => f('fullName', e.target.value)}
              placeholder="e.g. John Doe"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Email Address *</label>
            <input
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
              type="email"
              value={form.email}
              onChange={e => f('email', e.target.value)}
              placeholder="e.g. admin@roboshop.in"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">Mobile No</label>
            <input
              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
              value={form.mobile}
              onChange={e => f('mobile', e.target.value)}
              placeholder="e.g. 9999999999"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Password {admin?._id ? '(Leave blank to keep current)' : '*'}
            </label>
            <div className="relative">
              <FiLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                className="w-full pl-9 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
                type={showPassword ? 'text' : 'password'}
                value={form.password || ''}
                onChange={e => f('password', e.target.value)}
                placeholder={admin?._id ? '••••••••' : 'Enter admin password'}
                required={!admin?._id}
                minLength="6"
              />
              <button
                type="button"
                onClick={() => setShowPassword(prev => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-blue-600 transition-colors"
              >
                {showPassword ? <FiEyeOff className="text-sm" /> : <FiEye className="text-sm" />}
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-semibold transition-colors">Cancel</button>
            <button type="submit" disabled={saving}
              className="px-4 py-2 rounded-lg text-white text-sm font-bold flex items-center gap-2 transition-all disabled:opacity-60"
              style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}>
              {saving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <FiCheck />}
              {admin?._id ? 'Update Admin' : 'Create Admin'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

/* ── Main View ── */
export default function AdminCredentials() {
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [revealedIds, setRevealedIds] = useState({});
  const [, setCacheVersion] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  const toggleRowPasswordInfo = (adminRow) => {
    const id = String(adminRow._id);
    if (!sessionPasswordsMap.has(id)) {
      // Existing account password is one-way bcrypt hashed; open Edit modal directly so admin can set & view a new one
      setModal(adminRow);
      return;
    }
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const fetchAdmins = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/admin/credentials`);
      setAdmins(data.admins || []);
    } catch { setAdmins([]); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    fetchAdmins();

    const clearOnAuthChange = () => {
      sessionPasswordsMap.clear();
      setRevealedIds({});
      setCacheVersion((v) => v + 1);
    };

    // Connect socket and listen for live updates
    const socket = getSocket();
    socket.on('admins_update', () => {
      fetchAdmins();
    });
    window.addEventListener('adminLogin', clearOnAuthChange);

    return () => {
      socket.off('admins_update');
      window.removeEventListener('adminLogin', clearOnAuthChange);
    };
  }, []);

  useEffect(() => { setCurrentPage(1); }, [search]);

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this admin account?')) return;
    try {
      await api.delete(`/admin/credentials/${id}`);
      fetchAdmins();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete admin');
    }
  };

  const filtered = admins.filter(a =>
    a.fullName.toLowerCase().includes(search.toLowerCase()) ||
    a.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <AdminHeader title="Admin Credentials" />
      <div className="p-6">
        {/* Toolbar */}
        <div className="flex items-center gap-3 mb-5">
          <div className="relative flex-1 max-w-xs">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
              placeholder="Search admin accounts..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <button onClick={() => setModal('add')}
            className="ml-auto flex items-center gap-2 px-4 py-2.5 rounded-lg text-white text-sm font-bold transition-all hover:opacity-90 shadow-md"
            style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}>
            <FiPlus /> Add Admin
          </button>
        </div>

        {/* Table */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <RoboLoader size="lg" label="Loading admin credentials..." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-400 uppercase tracking-wide">
                  <tr>
                    {['Name', 'Email', 'Mobile', 'Role', 'Password', 'Joined', 'Actions'].map(h => (
                      <th key={h} className="text-left px-5 py-3 font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-gray-400 text-sm">No admin accounts found</td>
                    </tr>
                  ) : filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map(a => (
                    <motion.tr key={a._id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0"
                            style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}>
                            {a.fullName?.[0]?.toUpperCase() || '?'}
                          </div>
                          <span className="font-semibold text-gray-800">{a.fullName}</span>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-gray-600 font-medium">{a.email}</td>
                      <td className="px-5 py-3 text-gray-500">{a.mobile || '—'}</td>
                      <td className="px-5 py-3">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">
                          {a.role}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          {revealedIds[a._id] && sessionPasswordsMap.has(String(a._id)) ? (
                            <span className="font-mono text-xs text-gray-800 font-semibold select-all">
                              {sessionPasswordsMap.get(String(a._id))}
                            </span>
                          ) : (
                            <span className="font-mono text-sm text-gray-600 font-semibold">••••••••</span>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleRowPasswordInfo(a)}
                            aria-label={
                              revealedIds[a._id] && sessionPasswordsMap.has(String(a._id))
                                ? 'Hide password'
                                : 'Show or set password'
                            }
                            title={
                              sessionPasswordsMap.has(String(a._id))
                                ? (revealedIds[a._id] ? 'Hide password' : 'Show password')
                                : 'Existing password is hashed — click to set a new password'
                            }
                            className="w-7 h-7 rounded-lg bg-gray-100 text-gray-500 flex items-center justify-center hover:bg-gray-200 hover:text-gray-700 transition-colors shrink-0"
                          >
                            {revealedIds[a._id] && sessionPasswordsMap.has(String(a._id)) ? (
                              <FiEyeOff className="text-xs" />
                            ) : (
                              <FiEye className="text-xs" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-gray-400 text-xs">
                        {new Date(a.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <button onClick={() => setModal(a)} className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center hover:bg-blue-100 transition-colors" title="Edit credentials">
                            <FiEdit2 className="text-xs" />
                          </button>
                          <button onClick={() => handleDelete(a._id)} className="w-8 h-8 rounded-lg bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-100 transition-colors" title="Delete account">
                            <FiTrash2 className="text-xs" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>

              {/* Pagination Controls */}
              {filtered.length > itemsPerPage && (
                <div className="flex items-center justify-between border-t border-gray-100 px-6 py-4 bg-white rounded-b-2xl flex-wrap gap-4">
                  <div className="flex flex-1 justify-between sm:hidden">
                    <button
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(filtered.length / itemsPerPage)))}
                      disabled={currentPage === Math.ceil(filtered.length / itemsPerPage)}
                      className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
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
                          className="relative inline-flex items-center px-3 py-2 text-gray-400 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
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
                          className="relative inline-flex items-center px-3 py-2 text-gray-400 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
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

      {modal && (
        <CredentialsModal
          admin={modal === 'add' ? null : modal}
          onClose={() => setModal(null)}
          onSave={(savedInfo) => {
            if (savedInfo?.adminId && savedInfo?.password) {
              sessionPasswordsMap.set(String(savedInfo.adminId), savedInfo.password);
              setRevealedIds((prev) => ({ ...prev, [savedInfo.adminId]: true }));
              setCacheVersion((v) => v + 1);
            }
            setModal(null);
            fetchAdmins();
          }}
        />
      )}
    </div>
  );
}
