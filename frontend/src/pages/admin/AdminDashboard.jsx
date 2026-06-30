import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiUsers, FiBox, FiShoppingBag, FiDollarSign, FiClock } from 'react-icons/fi';
import api from '../../lib/api';
import AdminHeader from '../../components/admin/AdminHeader';


const STATUS_COLORS = {
  Placed:'bg-blue-100 text-blue-700', Confirmed:'bg-blue-100 text-blue-700',
  Processing:'bg-amber-100 text-amber-700', Shipped:'bg-amber-100 text-amber-700',
  Delivered:'bg-green-100 text-green-700', Cancelled:'bg-red-100 text-red-700',
};

function StatCard({ icon: Icon, label, value, sub, gradient, delay }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay }}
      className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm relative overflow-hidden"
    >
      <div className="absolute -top-4 -right-4 w-20 h-20 rounded-full opacity-10"
        style={{ background: gradient }} />
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] text-gray-400 font-semibold uppercase tracking-wide mb-1">{label}</p>
          <p className="font-display font-black text-2xl text-gray-900">{value}</p>
          {sub && <p className="text-[11px] text-gray-400 mt-0.5">{sub}</p>}
        </div>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow"
          style={{ background: gradient }}>
          <Icon className="text-base" />
        </div>
      </div>
    </motion.div>
  );
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('admin_token');
    api.get(`/admin/stats`, { headers: { Authorization: `Bearer ${token}` } })
      .then(({ data }) => { setStats(data.stats); setRecentOrders(data.recentOrders || []); })
      .catch(() => {
        setStats({ totalUsers: 0, totalProducts: 0, totalOrders: 0, totalRevenue: 0 });
      })
      .finally(() => setLoading(false));
  }, []);

  const cards = [
    { icon: FiUsers,        label: 'Total Users',    value: stats?.totalUsers    ?? '—', sub: 'Registered accounts', gradient: 'linear-gradient(135deg,#2563EB,#60a5fa)', delay: 0    },
    { icon: FiBox,          label: 'Total Products',  value: stats?.totalProducts  ?? '—', sub: 'Active listings',      gradient: 'linear-gradient(135deg,#06b6d4,#67e8f9)', delay: 0.05 },
    { icon: FiShoppingBag,  label: 'Total Orders',    value: stats?.totalOrders    ?? '—', sub: 'All time orders',      gradient: 'linear-gradient(135deg,#8b5cf6,#c4b5fd)', delay: 0.1  },
    { icon: FiDollarSign,   label: 'Total Revenue',   value: stats ? `₹${stats.totalRevenue.toLocaleString('en-IN')}` : '—', sub: 'Gross sales', gradient: 'linear-gradient(135deg,#10b981,#6ee7b7)', delay: 0.15 },
  ];

  return (
    <div>
      <AdminHeader title="Dashboard" />
      <div className="p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          {cards.map(c => <StatCard key={c.label} {...c} />)}
        </div>

        {/* Recent Orders */}
        <motion.div
          initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
          className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
        >
          <div className="flex items-center gap-2 px-6 py-4 border-b border-gray-100">
            <FiClock className="text-primary-600" />
            <h2 className="font-display font-bold text-sm text-gray-900">Recent Orders</h2>
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
            </div>
          ) : recentOrders.length === 0 ? (
            <p className="text-center py-12 text-gray-400 text-sm">No orders yet 🛒</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs text-gray-400 uppercase tracking-wide">
                  <tr>
                    {['Order ID','Customer','Amount','Status','Date'].map(h => (
                      <th key={h} className="text-left px-5 py-3 font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {recentOrders.map(o => (
                    <tr key={o._id} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-5 py-3 font-mono text-xs text-gray-500">#{o._id.slice(-6).toUpperCase()}</td>
                      <td className="px-5 py-3 font-medium text-gray-800">{o.user?.fullName || '—'}</td>
                      <td className="px-5 py-3 font-semibold text-gray-800">₹{o.totalAmount?.toLocaleString('en-IN')}</td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${STATUS_COLORS[o.orderStatus] || 'bg-gray-100 text-gray-600'}`}>
                          {o.orderStatus}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-gray-400 text-xs">{new Date(o.createdAt).toLocaleDateString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
