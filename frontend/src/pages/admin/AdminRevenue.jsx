import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiDollarSign, FiTrendingUp, FiCornerUpLeft, FiClock, FiSearch, FiEye, FiDownload, FiFileText, FiX, FiCheckCircle, FiAlertCircle } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import api, { getMediaUrl } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';

export default function AdminRevenue() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'returns'
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 25;

  const fetchRevenueData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('admin_token');
      const res = await api.get('/admin/revenue', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setData(res.data);
    } catch (err) {
      console.error('Failed to fetch revenue data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRevenueData();

    const socket = getSocket();
    const handleUpdate = () => fetchRevenueData();
    socket.on('orders_update', handleUpdate);
    return () => {
      socket.off('orders_update', handleUpdate);
    };
  }, []);

  const downloadCSVReport = () => {
    const list = activeTab === 'all' ? (data?.payments || []) : (data?.returns || []);
    if (!list || list.length === 0) return alert('No financial records available to export');

    let csv = 'data:text/csv;charset=utf-8,Order ID,Customer,Mobile,Payment Method,Payment Status,Order Status,Amount (INR),Date\n';
    list.forEach(o => {
      const cust = o.user?.fullName || o.shippingAddress?.fullName || 'Guest';
      const mob = o.user?.mobile || o.shippingAddress?.mobile || 'N/A';
      const oid = o.orderNumber || `RoBo-IND-${o._id.slice(-6).toUpperCase()}`;
      csv += `"${oid}","${cust}","${mob}","${o.paymentMethod}","${o.paymentStatus}","${o.orderStatus}",${o.totalAmount},"${new Date(o.createdAt).toLocaleDateString('en-IN')}"\n`;
    });

    const link = document.createElement('a');
    link.href = encodeURI(csv);
    link.download = `roboshop_revenue_${activeTab}_report.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const listToFilter = activeTab === 'all' ? (data?.payments || []) : (data?.returns || []);

  const filtered = listToFilter.filter(o => {
    const term = search.toLowerCase();
    const id = (o.orderNumber || `robo-ind-${o._id}`).toLowerCase();
    const cust = (o.user?.fullName || o.shippingAddress?.fullName || '').toLowerCase();
    const mob = (o.user?.mobile || o.shippingAddress?.mobile || '').toLowerCase();
    const method = (o.paymentMethod || '').toLowerCase();
    const status = (o.paymentStatus || '').toLowerCase();

    return id.includes(term) || cust.includes(term) || mob.includes(term) || method.includes(term) || status.includes(term);
  });

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const currentList = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const stats = data?.stats || {
    grossRevenue: 0,
    netRevenue: 0,
    refundedAmount: 0,
    pendingAmount: 0,
    paidCount: 0,
    pendingCount: 0,
    refundedCount: 0,
    totalOrders: 0
  };

  return (
    <div className="min-h-screen bg-gray-50/50">
      <AdminHeader title="Revenue & Financial Bills Management" />

      <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-6">

        {/* Top Financial Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          
          {/* Card 1: Gross Revenue */}
          <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs relative overflow-hidden">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-gray-400 font-bold uppercase tracking-wider mb-1">Gross Revenue</p>
                <p className="font-display font-black text-2xl text-gray-900">₹{stats.grossRevenue.toLocaleString('en-IN')}</p>
                <p className="text-[10px] text-emerald-600 font-bold mt-1 flex items-center gap-1">
                  <FiTrendingUp /> Total aggregate sales value
                </p>
              </div>
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-xs" style={{ background: 'linear-gradient(135deg,#10B981,#059669)' }}>
                <FiDollarSign className="text-lg" />
              </div>
            </div>
          </div>

          {/* Card 2: Net Realized Revenue */}
          <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs relative overflow-hidden">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-gray-400 font-bold uppercase tracking-wider mb-1">Net Realized Revenue</p>
                <p className="font-display font-black text-2xl text-gray-900">₹{stats.netRevenue.toLocaleString('en-IN')}</p>
                <p className="text-[10px] text-blue-600 font-bold mt-1">
                  After deducting refunds &amp; returns
                </p>
              </div>
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-xs" style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}>
                <FiFileText className="text-lg" />
              </div>
            </div>
          </div>

          {/* Card 3: Returned & Refund Bills */}
          <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs relative overflow-hidden">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-gray-400 font-bold uppercase tracking-wider mb-1">Refunds &amp; Returns</p>
                <p className="font-display font-black text-2xl text-rose-600">₹{stats.refundedAmount.toLocaleString('en-IN')}</p>
                <p className="text-[10px] text-rose-500 font-bold mt-1">
                  {stats.refundedCount} Returned Order Bills
                </p>
              </div>
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-xs" style={{ background: 'linear-gradient(135deg,#EF4444,#F43F5E)' }}>
                <FiCornerUpLeft className="text-lg" />
              </div>
            </div>
          </div>

          {/* Card 4: Pending Payments */}
          <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-xs relative overflow-hidden">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] text-gray-400 font-bold uppercase tracking-wider mb-1">Pending COD / Payments</p>
                <p className="font-display font-black text-2xl text-amber-600">₹{stats.pendingAmount.toLocaleString('en-IN')}</p>
                <p className="text-[10px] text-amber-600 font-bold mt-1">
                  {stats.pendingCount} Orders Pending Payment
                </p>
              </div>
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shadow-xs" style={{ background: 'linear-gradient(135deg,#F59E0B,#D97706)' }}>
                <FiClock className="text-lg" />
              </div>
            </div>
          </div>

        </div>

        {/* Tab Selector & Control Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs">
          
          {/* Sub-tab Switcher */}
          <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-xl">
            <button
              onClick={() => { setActiveTab('all'); setCurrentPage(1); }}
              className={`px-4 py-2 rounded-lg text-xs font-extrabold transition-all ${
                activeTab === 'all'
                  ? 'bg-white text-gray-900 shadow-xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              💳 All Payments &amp; Bills ({data?.payments?.length || 0})
            </button>
            <button
              onClick={() => { setActiveTab('returns'); setCurrentPage(1); }}
              className={`px-4 py-2 rounded-lg text-xs font-extrabold transition-all ${
                activeTab === 'returns'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              ↺ Returned &amp; Refund Bills ({data?.returns?.length || 0})
            </button>
          </div>

          <div className="flex items-center gap-3">
            {/* Search Input */}
            <div className="relative flex-1 max-w-xs">
              <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
              <input
                type="text"
                value={search}
                onChange={e => { setSearch(e.target.value); setCurrentPage(1); }}
                placeholder="Search payment bill, customer, ID..."
                className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-500/20"
              />
              {search && (
                <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs">
                  <FiX />
                </button>
              )}
            </div>

            {/* CSV Export */}
            <button
              onClick={downloadCSVReport}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-gray-900 hover:bg-black text-white text-xs font-bold rounded-xl transition-all shadow-xs shrink-0"
            >
              <FiDownload className="text-xs" /> Export Report (.CSV)
            </button>
          </div>

        </div>

        {/* Transactions Table */}
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <div className="w-9 h-9 border-3 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
              <p className="text-xs text-gray-500 font-semibold">Loading financial statement logs...</p>
            </div>
          ) : (
            <div className="overflow-x-auto overflow-y-auto w-full max-h-[420px] admin-sidebar-scroll">
              <table className="w-full text-left border-collapse min-w-[1000px]">
                <thead className="sticky top-0 z-10 bg-gray-50/95 backdrop-blur-xs shadow-xs">
                  <tr className="border-b border-gray-200/80 text-[11px] font-black text-gray-500 uppercase tracking-wider">
                    <th className="px-4 py-3.5 align-middle text-left whitespace-nowrap">Bill / Order ID</th>
                    <th className="px-4 py-3.5 align-middle text-left whitespace-nowrap">Customer Info</th>
                    <th className="px-4 py-3.5 align-middle text-left whitespace-nowrap">Payment Method</th>
                    <th className="px-4 py-3.5 align-middle text-center whitespace-nowrap">Bill Amount (₹)</th>
                    <th className="px-4 py-3.5 align-middle text-center whitespace-nowrap">Payment Status</th>
                    <th className="px-4 py-3.5 align-middle text-center whitespace-nowrap">Order Status</th>
                    <th className="px-4 py-3.5 align-middle text-center whitespace-nowrap">Transaction Date</th>
                    <th className="px-4 py-3.5 align-middle text-center whitespace-nowrap">Invoice &amp; Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-16 text-gray-400 font-medium">
                        <div className="flex flex-col items-center gap-2">
                          <FiDollarSign className="text-3xl text-gray-300" />
                          <p className="text-sm font-bold text-gray-600">No payment transaction bills found</p>
                        </div>
                      </td>
                    </tr>
                  ) : currentList.map(order => {
                    const customerName = order.user?.fullName || order.shippingAddress?.fullName || 'Guest User';
                    const customerPhone = order.user?.mobile || order.shippingAddress?.mobile || 'N/A';

                    return (
                      <tr key={order._id} className="hover:bg-blue-50/30 transition-colors group">
                        
                        {/* ID */}
                        <td className="px-4 py-3.5 align-middle font-mono text-xs font-bold text-primary-600 whitespace-nowrap">
                          {order.orderNumber || `RoBo-IND-${order._id.slice(-6).toUpperCase()}`}
                        </td>

                        {/* Customer */}
                        <td className="px-4 py-3.5 align-middle">
                          <div>
                            <p className="font-bold text-gray-900 leading-snug">{customerName}</p>
                            <p className="text-[11px] text-gray-500 font-medium mt-0.5">{customerPhone}</p>
                          </div>
                        </td>

                        {/* Payment Method */}
                        <td className="px-4 py-3.5 align-middle whitespace-nowrap">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-wider bg-gray-100 text-gray-700">
                            {order.paymentMethod || 'COD'}
                          </span>
                        </td>

                        {/* Amount */}
                        <td className="px-4 py-3.5 align-middle text-center font-extrabold text-gray-900 text-sm whitespace-nowrap">
                          ₹{order.totalAmount?.toLocaleString('en-IN') || 0}
                        </td>

                        {/* Payment Status */}
                        <td className="px-4 py-3.5 align-middle text-center whitespace-nowrap">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold ${
                            order.paymentStatus === 'Paid'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : order.paymentStatus === 'Refunded'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {order.paymentStatus || 'Pending'}
                          </span>
                        </td>

                        {/* Order Status */}
                        <td className="px-4 py-3.5 align-middle text-center whitespace-nowrap">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold bg-blue-50 text-blue-700 border border-blue-200">
                            {order.orderStatus}
                          </span>
                        </td>

                        {/* Date */}
                        <td className="px-4 py-3.5 align-middle text-center text-xs font-semibold text-gray-600 whitespace-nowrap">
                          {new Date(order.createdAt).toLocaleDateString('en-IN')}
                        </td>

                        {/* Actions */}
                        <td className="px-4 py-3.5 align-middle text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => navigate(`/admin/orders/detail/${order._id}`)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-primary-50 text-primary-600 hover:bg-primary-600 hover:text-white transition-all shadow-xs flex items-center gap-1"
                            >
                              <FiEye className="text-xs" /> View Bill
                            </button>
                          </div>
                        </td>

                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-gray-200/80 px-6 py-4 bg-gray-50/50 flex-wrap gap-4">
              <p className="text-xs text-gray-500 font-semibold">
                Showing <span className="text-gray-900 font-bold">{(currentPage - 1) * itemsPerPage + 1}</span> to{' '}
                <span className="text-gray-900 font-bold">{Math.min(currentPage * itemsPerPage, filtered.length)}</span> of{' '}
                <span className="text-gray-900 font-bold">{filtered.length}</span> financial bills
              </p>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-700 bg-white hover:bg-gray-100 disabled:opacity-40 transition-all shadow-xs"
                >
                  Prev
                </button>
                
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                  <button
                    key={page}
                    onClick={() => setCurrentPage(page)}
                    className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${
                      currentPage === page
                        ? 'bg-primary-600 text-white shadow-xs'
                        : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-bold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-40 transition-all shadow-xs"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
