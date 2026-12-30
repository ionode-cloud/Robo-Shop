import { useState, useEffect } from 'react';
import { FiDollarSign, FiTrendingUp, FiCornerUpLeft, FiClock, FiSearch, FiEye, FiFileText, FiX } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';
import AdminPagination from '../../components/admin/AdminPagination';
import AdminExcelExport from '../../components/admin/AdminExcelExport';
import { downloadExcelWorkbook, formatExcelDateTime } from '../../utils/excelExport';
import RoboLoader from '../../components/ui/RoboLoader';

export default function AdminRevenue() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'returns'
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  const fetchRevenueData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/revenue');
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

  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const currentList = filtered.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

  const handleExportRevenueExcel = ({ filteredRecords, dateTag }) => {
    const billRows = filteredRecords.map((o, idx) => {
      const oid = o.orderNumber || `RoBo-IND-${String(o._id || '').slice(-6).toUpperCase()}`;
      const cust = o.user?.fullName || o.shippingAddress?.fullName || 'Guest User';
      const mob = o.user?.mobile || o.shippingAddress?.mobile || 'N/A';
      const email = o.user?.email || '—';

      return [
        idx + 1,
        oid,
        formatExcelDateTime(o.orderDate || o.createdAt),
        cust,
        mob,
        email,
        o.paymentMethod || 'COD',
        o.paymentStatus || 'Pending',
        o.razorpayPaymentId || '—',
        o.orderStatus || 'Placed',
        Number(o.subtotal ?? o.totalAmount ?? 0),
        Number(o.couponDiscount ?? 0),
        Number(o.shippingCharge ?? 0),
        Number(o.extraFeesTotal ?? 0),
        Number(o.totalAmount ?? 0),
      ];
    });

    const totalBillAmount = filteredRecords.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
    const paidAmount = filteredRecords
      .filter(o => o.paymentStatus === 'Paid')
      .reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
    const pendingAmount = filteredRecords
      .filter(o => (o.paymentStatus || 'Pending') === 'Pending')
      .reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
    const refundedAmount = filteredRecords
      .filter(o => o.paymentStatus === 'Refunded' || o.orderStatus === 'Returned')
      .reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);

    downloadExcelWorkbook({
      filename: `revenue_${activeTab}_bills_${dateTag}.xlsx`,
      sheets: [
        {
          name: activeTab === 'returns' ? 'Returned & Refund Bills' : 'Financial Bills',
          columns: [
            { label: '#' },
            { label: 'Bill / Order ID' },
            { label: 'Transaction Date' },
            { label: 'Customer Name' },
            { label: 'Mobile' },
            { label: 'Email' },
            { label: 'Payment Method' },
            { label: 'Payment Status' },
            { label: 'Razorpay Payment ID' },
            { label: 'Order Status' },
            { label: 'Subtotal (INR)' },
            { label: 'Coupon Discount (INR)' },
            { label: 'Shipping Charge (INR)' },
            { label: 'Extra Fees (INR)' },
            { label: 'Bill Amount (INR)' },
          ],
          rows: billRows,
        },
        {
          name: 'Revenue Summary',
          columns: [
            { label: 'Metric' },
            { label: 'Value' },
          ],
          rows: [
            ['Report Scope', activeTab === 'returns' ? 'Returned & Refund Bills' : 'All Payments & Bills'],
            ['Date Range Tag', dateTag],
            ['Total Bills Count', filteredRecords.length],
            ['Total Bill Value (INR)', Math.round(totalBillAmount * 100) / 100],
            ['Paid Bills Value (INR)', Math.round(paidAmount * 100) / 100],
            ['Pending Payment Value (INR)', Math.round(pendingAmount * 100) / 100],
            ['Refunded / Returned Value (INR)', Math.round(refundedAmount * 100) / 100],
          ],
        },
      ],
    });
  };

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
    <div className="min-h-screen bg-gray-50/50 flex flex-col w-full">
      <AdminHeader title="Revenue & Financial Bills Management" />

      <div className="p-4 sm:p-6 w-full flex-1 flex flex-col space-y-6">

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

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative flex-1 min-w-[200px] sm:w-64">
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

            {/* Excel Export with Calendar Date Range */}
            <AdminExcelExport
              records={filtered}
              dateFieldOptions={[
                { key: 'transactionDate', label: 'Transaction Date', getDate: o => o.orderDate || o.createdAt },
                { key: 'updatedAt', label: 'Updated Date', getDate: o => o.updatedAt || o.createdAt },
              ]}
              onExport={handleExportRevenueExcel}
              itemLabel="financial bills"
              buttonClassName="py-2"
            />
          </div>

        </div>

        {/* Transactions Table */}
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden flex-1 flex flex-col w-full">
          {loading ? (
            <div className="flex-1 flex items-center justify-center py-16">
              <RoboLoader size="lg" label="Loading financial statement logs..." />
            </div>
          ) : (
            <div className="overflow-x-auto w-full flex-1">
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

          <AdminPagination
            currentPage={safePage}
            totalItems={filtered.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={setItemsPerPage}
            itemLabel="financial bills"
          />
        </div>

      </div>
    </div>
  );
}
