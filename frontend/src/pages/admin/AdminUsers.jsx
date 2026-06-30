import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiSearch, FiUserCheck, FiUserX } from 'react-icons/fi';
import api from '../../lib/api';
import AdminHeader from '../../components/admin/AdminHeader';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchUsers = async (q = '') => {
    setLoading(true);
    try {
      const token = localStorage.getItem('admin_token');
      const url = q ? `/admin/users?search=${q}` : `/admin/users`;
      const { data } = await api.get(url, { headers: { Authorization: `Bearer ${token}` } });
      setUsers(data.users || []);
    } catch { setUsers([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchUsers(); }, []);

  const toggle = async (id) => {
    try {
      const token = localStorage.getItem('admin_token');
      await api.patch(`/admin/users/${id}/toggle`, {}, { headers: { Authorization: `Bearer ${token}` } });
      fetchUsers(search);
    } catch { alert('Failed'); }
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
            <div className="flex items-center justify-center py-16">
              <div className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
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
                  ) : filtered.map(u=>(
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
                        <button onClick={()=>toggle(u._id)} title={u.isActive?'Deactivate':'Activate'}
                          className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${u.isActive?'bg-red-50 text-red-500 hover:bg-red-100':'bg-green-50 text-green-600 hover:bg-green-100'}`}>
                          {u.isActive ? <FiUserX className="text-sm"/> : <FiUserCheck className="text-sm"/>}
                        </button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
