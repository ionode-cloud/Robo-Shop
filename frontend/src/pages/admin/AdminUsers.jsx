import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiSearch, FiTrash2, FiShield } from 'react-icons/fi';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';
import RoboLoader from '../../components/ui/RoboLoader';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [roleBusyId, setRoleBusyId] = useState(null);
  const itemsPerPage = 50;

  const currentAdminId = (() => {
    try {
      const raw = localStorage.getItem('admin_user');
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed?._id || parsed?.id || null;
    } catch {
      return null;
    }
  })();

  const fetchUsers = async (q = '') => {
    setLoading(true);
    try {
      const url = q ? `/admin/users?search=${encodeURIComponent(q)}&limit=1000` : `/admin/users?limit=1000`;
      const { data } = await api.get(url);
      setUsers(data.users || []);
    } catch { setUsers([]); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    fetchUsers();
    
    // Connect socket and listen for live updates
    const socket = getSocket();
    socket.on('users_update', () => {
      fetchUsers(search);
    });

    return () => {
      socket.off('users_update');
    };
  }, [search]);

  useEffect(() => { setCurrentPage(1); }, [search]);

  const toggleRole = async (targetUser) => {
    const nextRole = targetUser.role === 'admin' ? 'user' : 'admin';
    const actionText =
      nextRole === 'admin'
        ? `Promote "${targetUser.fullName}" (${targetUser.email}) to Admin with full Admin Panel & product management access?`
        : `Remove Admin access for "${targetUser.fullName}" (${targetUser.email})?`;
    if (!window.confirm(actionText)) return;

    setRoleBusyId(targetUser._id);
    try {
      await api.patch(`/admin/users/${targetUser._id}/role`, { role: nextRole });
      await fetchUsers(search);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update user role');
    } finally {
      setRoleBusyId(null);
    }
  };

  const removeUser = async (id) => {
    if (!window.confirm('Are you sure you want to permanently delete this user? This action cannot be undone.')) {
      return;
    }
    try {
      await api.delete(`/admin/users/${id}`);
      fetchUsers(search);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete user');
    }
  };

  const filtered = users.filter(u =>
    u.fullName.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <AdminHeader title="Users" />
      <div className="p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="relative max-w-xs w-full">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input
              className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
              placeholder="Search users..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => e.key==='Enter' && fetchUsers(search)}
            />
          </div>
          <button onClick={() => fetchUsers(search)}
            className="px-4 py-2.5 rounded-lg text-white text-sm font-bold transition-all hover:opacity-90"
            style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}>
            Search
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <RoboLoader size="lg" label="Loading users..." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-400 uppercase tracking-wide">
                  <tr>{['User','Email','Mobile','Role','Status','Joined','Action'].map(h=>(
                    <th key={h} className="text-left px-4 py-3 font-semibold">{h}</th>
                  ))}</tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.length===0 ? (
                    <tr><td colSpan={7} className="text-center py-12 text-gray-400 text-sm">No users found</td></tr>
                  ) : filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map(u=>(
                    <motion.tr key={u._id} initial={{opacity:0}} animate={{opacity:1}} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs shrink-0"
                            style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}>
                            {u.fullName?.[0]?.toUpperCase()||'?'}
                          </div>
                          <span className="font-medium text-gray-800">{u.fullName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-500">{u.email}</td>
                      <td className="px-4 py-3 text-gray-500">{u.mobile||'—'}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${u.role==='admin'?'bg-blue-100 text-blue-700':'bg-gray-100 text-gray-600'}`}>{u.role}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${u.isActive?'bg-green-100 text-green-700':'bg-red-100 text-red-600'}`}>{u.isActive?'Active':'Inactive'}</span>
                      </td>
                      <td className="px-4 py-3 text-gray-400 text-xs">{new Date(u.createdAt).toLocaleDateString('en-IN')}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => toggleRole(u)}
                            disabled={roleBusyId === u._id || (currentAdminId && String(currentAdminId) === String(u._id))}
                            title={u.role === 'admin' ? 'Remove Admin access' : 'Make Admin (full panel access)'}
                            className={`px-2.5 h-8 rounded-lg flex items-center gap-1 text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                              u.role === 'admin'
                                ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                                : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                            }`}
                          >
                            <FiShield className="text-xs" />
                            <span>{u.role === 'admin' ? 'Admin' : 'Make Admin'}</span>
                          </button>
                          <button
                            onClick={() => removeUser(u._id)}
                            disabled={u.role === 'admin'}
                            title={u.role === 'admin' ? 'Remove Admin role first before deleting' : 'Delete User'}
                            className="w-8 h-8 rounded-lg flex items-center justify-center bg-red-50 text-red-500 hover:bg-red-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <FiTrash2 className="text-sm"/>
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
    </div>
  );
}
