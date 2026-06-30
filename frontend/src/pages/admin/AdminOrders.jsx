import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiSearch, FiEye, FiX } from 'react-icons/fi';
import api from '../../lib/api';
import AdminHeader from '../../components/admin/AdminHeader';

const ORDER_STATUSES = ['Placed','Confirmed','Processing','Shipped','Delivered','Cancelled'];

const STATUS_STYLE = {
  Placed:'bg-blue-100 text-blue-700', Confirmed:'bg-blue-100 text-blue-700',
  Processing:'bg-amber-100 text-amber-700', Shipped:'bg-amber-100 text-amber-700',
  Delivered:'bg-green-100 text-green-700', Cancelled:'bg-red-100 text-red-700',
};
const PAY_STYLE = {
  Pending:'bg-amber-100 text-amber-700', Paid:'bg-green-100 text-green-700',
  Failed:'bg-red-100 text-red-700', Refunded:'bg-gray-100 text-gray-600',
};

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [selected, setSelected] = useState(null);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('admin_token');
      const url = filterStatus ? `/orders?status=${filterStatus}` : `/orders`;
      const { data } = await api.get(url, { headers: { Authorization: `Bearer ${token}` } });
      setOrders(data.orders || []);
    } catch { setOrders([]); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchOrders(); }, [filterStatus]);

  const updateStatus = async (id, orderStatus) => {
    try {
      const token = localStorage.getItem('admin_token');
      await api.put(`/orders/${id}/status`, { orderStatus }, { headers: { Authorization: `Bearer ${token}` } });
      await fetchOrders();
      setSelected(null);
    } catch { alert('Update failed'); }
  };

  const filtered = orders.filter(o =>
    (o.user?.fullName||'').toLowerCase().includes(search.toLowerCase()) ||
    o._id.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <AdminHeader title="Orders" />
      <div className="p-6">
        {/* Toolbar */}
        <div className="flex items-center gap-3 mb-5 flex-wrap">
          <div className="relative max-w-xs w-full sm:w-auto">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
            <input className="w-full pl-9 pr-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all" placeholder="Search orders..." value={search} onChange={e=>setSearch(e.target.value)} />
          </div>
          <select className="px-4 py-2.5 bg-white border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-primary-500 transition-all" value={filterStatus} onChange={e=>setFilterStatus(e.target.value)}>
            <option value="">All Statuses</option>
            {ORDER_STATUSES.map(s=><option key={s}>{s}</option>)}
          </select>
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
                  <tr>{['Order ID','Customer','Amount','Payment','Status','Date',''].map(h=>(
                    <th key={h} className="text-left px-4 py-3 font-semibold">{h}</th>
                  ))}</tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.length===0 ? (
                    <tr><td colSpan={7} className="text-center py-12 text-gray-400 text-sm">No orders found</td></tr>
                  ) : filtered.map(o=>(
                    <motion.tr key={o._id} initial={{opacity:0}} animate={{opacity:1}} className="hover:bg-gray-50/50 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs text-gray-500">#{o._id.slice(-6).toUpperCase()}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-800">{o.user?.fullName||'—'}</p>
                        <p className="text-[11px] text-gray-400">{o.user?.email||''}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-gray-800">₹{o.totalAmount?.toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3"><span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${PAY_STYLE[o.paymentStatus]||'bg-gray-100 text-gray-600'}`}>{o.paymentStatus}</span></td>
                      <td className="px-4 py-3"><span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_STYLE[o.orderStatus]||'bg-gray-100 text-gray-600'}`}>{o.orderStatus}</span></td>
                      <td className="px-4 py-3 text-gray-400 text-xs">{new Date(o.createdAt).toLocaleDateString('en-IN')}</td>
                      <td className="px-4 py-3">
                        <button onClick={()=>setSelected(o)} className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center hover:bg-blue-100 transition-colors"><FiEye className="text-sm"/></button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Order Detail Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <motion.div initial={{opacity:0,scale:0.95}} animate={{opacity:1,scale:1}}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white">
              <h2 className="font-display font-bold text-base text-gray-900">Order #{selected._id.slice(-6).toUpperCase()}</h2>
              <button onClick={()=>setSelected(null)} className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center hover:bg-gray-200"><FiX /></button>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><p className="text-gray-400 text-xs mb-0.5">Customer</p><p className="font-medium">{selected.user?.fullName}</p></div>
                <div><p className="text-gray-400 text-xs mb-0.5">Total Amount</p><p className="font-bold text-primary-600">₹{selected.totalAmount?.toLocaleString('en-IN')}</p></div>
                <div><p className="text-gray-400 text-xs mb-0.5">Payment</p><span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${PAY_STYLE[selected.paymentStatus]}`}>{selected.paymentStatus}</span></div>
                <div><p className="text-gray-400 text-xs mb-0.5">Items</p><p className="font-medium">{selected.items?.length||0} item(s)</p></div>
              </div>
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Update Order Status</p>
                <div className="flex flex-wrap gap-2">
                  {ORDER_STATUSES.map(s=>(
                    <button key={s} onClick={()=>updateStatus(selected._id,s)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border-2 ${
                        selected.orderStatus===s
                          ? 'text-white border-transparent'
                          : 'bg-white text-gray-600 border-gray-200 hover:border-primary-400 hover:text-primary-600'
                      }`}
                      style={selected.orderStatus===s?{background:'linear-gradient(135deg,#2563EB,#06B6D4)',borderColor:'transparent'}:{}}
                    >{s}</button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
