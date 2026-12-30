import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiSearch, FiPlus, FiEdit2, FiTrash2, FiCheck, FiX, FiLock, FiEye, FiEyeOff, FiShield } from 'react-icons/fi';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';
import AdminPagination from '../../components/admin/AdminPagination';
import RoboLoader from '../../components/ui/RoboLoader';
import { ADMIN_TABS, ADMIN_TAB_GROUPS, ADMIN_TAB_MAP } from '../../config/adminTabs';

// Transient in-memory cache for passwords newly created/updated in this SPA tab only.
// Never persisted to MongoDB, localStorage, sessionStorage, or returned by any API.
const sessionPasswordsMap = new Map();

/* ── Add/Edit Admin Modal ── */
function CredentialsModal({ admin, onClose, onSave }) {
  const [form, setForm] = useState(
    admin
      ? {
          ...admin,
          role: admin.role === 'subadmin' ? 'subadmin' : 'admin',
          allowedTabs: Array.isArray(admin.allowedTabs) ? admin.allowedTabs : [],
          password: '',
        }
      : {
          fullName: '',
          email: '',
          password: '',
          mobile: '',
          role: 'admin',
          allowedTabs: [],
        }
  );
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault();
    setError('');
    if (form.role === 'subadmin' && (!Array.isArray(form.allowedTabs) || form.allowedTabs.length === 0)) {
      setError('Please select at least one admin tab for Sub Admin access.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        fullName: form.fullName,
        email: form.email,
        mobile: form.mobile,
        role: form.role,
        allowedTabs: form.role === 'subadmin' ? form.allowedTabs : [],
      };
      if (form.password) {
        payload.password = form.password;
      }

      let savedAdminId = admin?._id || null;
      if (admin?._id) {
        // Edit
        const { data } = await api.put(`/admin/credentials/${admin._id}`, payload);
        savedAdminId = data?.admin?._id || admin._id;
      } else {
        // Create new
        const { data } = await api.post(`/admin/credentials`, payload);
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

  const toggleTab = (tabKey) => {
    setForm((p) => {
      const curr = Array.isArray(p.allowedTabs) ? p.allowedTabs : [];
      const next = curr.includes(tabKey)
        ? curr.filter((k) => k !== tabKey)
        : [...curr, tabKey];
      return { ...p, allowedTabs: next };
    });
  };

  const selectAllTabs = () => f('allowedTabs', ADMIN_TABS.map((t) => t.key));
  const clearAllTabs = () => f('allowedTabs', []);

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
      <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white shrink-0">
          <h2 className="font-display font-bold text-base text-gray-900">
            {admin?._id ? 'Edit Admin Credentials' : 'Add New Admin Account'}
          </h2>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors">
            <FiX />
          </button>
        </div>

        {error && (
          <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-xl text-xs font-semibold shrink-0">
            {error}
          </div>
        )}

        <form onSubmit={save} className="p-6 space-y-4 overflow-y-auto flex-1">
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

          {/* Account Role */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-2">Role & Permission Level *</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => f('role', 'admin')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  form.role === 'admin'
                    ? 'border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20'
                    : 'border-gray-200 bg-gray-50/60 hover:bg-gray-100/70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                    <FiShield className="text-blue-600" /> Full Admin
                  </span>
                  {form.role === 'admin' && <FiCheck className="text-blue-600 text-sm" />}
                </div>
                <p className="text-[11px] text-gray-500 mt-1">
                  Accesses all admin tabs and applies modifications immediately.
                </p>
              </button>

              <button
                type="button"
                onClick={() => f('role', 'subadmin')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  form.role === 'subadmin'
                    ? 'border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20'
                    : 'border-gray-200 bg-gray-50/60 hover:bg-gray-100/70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-900 flex items-center gap-1.5">
                    <FiShield className="text-amber-600" /> Sub Admin
                  </span>
                  {form.role === 'subadmin' && <FiCheck className="text-amber-600 text-sm" />}
                </div>
                <p className="text-[11px] text-gray-500 mt-1">
                  Sees only selected tabs; changes require Full Admin permission.
                </p>
              </button>
            </div>
          </div>

          {/* Selected Tab Checkboxes for Sub Admin */}
          {form.role === 'subadmin' && (
            <div className="border border-amber-200 bg-amber-50/30 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h4 className="text-xs font-bold text-gray-900">Allowed Admin Panel Tabs *</h4>
                  <p className="text-[11px] text-gray-500">
                    Selected ({form.allowedTabs?.length || 0} of {ADMIN_TABS.length})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={selectAllTabs}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-semibold text-blue-600 hover:bg-blue-50"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={clearAllTabs}
                    className="px-2.5 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-semibold text-gray-600 hover:bg-gray-100"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {Object.entries(ADMIN_TAB_GROUPS).map(([groupName, tabs]) => (
                  <div key={groupName} className="bg-white rounded-xl border border-gray-100 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-2">
                      {groupName}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {tabs.map((tab) => {
                        const checked = (form.allowedTabs || []).includes(tab.key);
                        return (
                          <label
                            key={tab.key}
                            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border cursor-pointer text-xs transition-all ${
                              checked
                                ? 'border-blue-400 bg-blue-50/70 text-blue-900 font-semibold'
                                : 'border-gray-200 bg-gray-50/50 text-gray-700 hover:bg-gray-100/70'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTab(tab.key)}
                              className="w-4 h-4 rounded accent-blue-600 cursor-pointer shrink-0"
                            />
                            <span className="truncate">{tab.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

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
  const [itemsPerPage, setItemsPerPage] = useState(25);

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
    a.email.toLowerCase().includes(search.toLowerCase()) ||
    String(a.role || '').toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);

  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col w-full">
      <AdminHeader title="Admin Credentials" />
      <div className="p-4 sm:p-6 w-full flex-1 flex flex-col">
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
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex-1 flex flex-col w-full">
          {loading ? (
            <div className="flex-1 flex items-center justify-center py-12">
              <RoboLoader size="lg" label="Loading admin credentials..." />
            </div>
          ) : (
            <>
              <div className="overflow-x-auto flex-1">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-400 uppercase tracking-wide">
                    <tr>
                      {['Name', 'Email', 'Mobile', 'Role & Tab Access', 'Password', 'Joined', 'Actions'].map(h => (
                        <th key={h} className="text-left px-5 py-3 font-semibold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {filtered.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-12 text-gray-400 text-sm">No admin accounts found</td>
                      </tr>
                    ) : filtered.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage).map(a => (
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
                        <div className="flex flex-col gap-1.5">
                          <div>
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              a.role === 'subadmin'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-blue-100 text-blue-700'
                            }`}>
                              {a.role === 'subadmin' ? 'Sub Admin' : 'Full Admin'}
                            </span>
                          </div>
                          {a.role === 'subadmin' ? (
                            <div className="flex flex-wrap gap-1 max-w-xs">
                              {(a.allowedTabs || []).slice(0, 4).map((key) => (
                                <span
                                  key={key}
                                  className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 text-[10px] font-medium"
                                >
                                  {ADMIN_TAB_MAP[key]?.label || key}
                                </span>
                              ))}
                              {(a.allowedTabs || []).length > 4 && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-semibold">
                                  +{(a.allowedTabs || []).length - 4} more
                                </span>
                              )}
                              {(!a.allowedTabs || a.allowedTabs.length === 0) && (
                                <span className="text-[10px] text-red-500 font-medium">No tabs selected</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-gray-400">All Tabs (Full Access)</span>
                          )}
                        </div>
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
              </div>

              <AdminPagination
                currentPage={safePage}
                totalItems={filtered.length}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={setItemsPerPage}
                itemLabel="admin accounts"
              />
            </>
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
