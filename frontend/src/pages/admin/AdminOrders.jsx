import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { FiSearch, FiEye, FiAlertTriangle, FiX, FiShoppingBag, FiBox, FiClock, FiCheckCircle } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';

const STATUS_STYLE = {
  Placed: 'bg-blue-50 text-blue-700 border border-blue-200/60',
  Confirmed: 'bg-indigo-50 text-indigo-700 border border-indigo-200/60',
  Processing: 'bg-amber-50 text-amber-700 border border-amber-200/60',
  Packed: 'bg-orange-50 text-orange-700 border border-orange-200/60',
  Shipped: 'bg-purple-50 text-purple-700 border border-purple-200/60',
  'Out for Delivery': 'bg-pink-50 text-pink-700 border border-pink-200/60',
  Delivered: 'bg-emerald-50 text-emerald-700 border border-emerald-200/60',
  Delayed: 'bg-rose-50 text-rose-700 border border-rose-200/60',
  Cancelled: 'bg-gray-100 text-gray-600 border border-gray-200/60',
  Returned: 'bg-rose-50 text-rose-700 border border-rose-200/60',
};

const PAY_STYLE = {
  Pending: 'bg-amber-50 text-amber-700 border border-amber-200/60',
  Paid: 'bg-emerald-50 text-emerald-700 border border-emerald-200/60',
  Failed: 'bg-rose-50 text-rose-700 border border-rose-200/60',
  Refunded: 'bg-gray-100 text-gray-600 border border-gray-200/60',
};

export default function AdminOrders({ status }) {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 25;

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('admin_token');
      let url = `/orders?limit=1000`;
      if (status) {
        url += `&status=${status}`;
      }
      const { data } = await api.get(url, { headers: { Authorization: `Bearer ${token}` } });
      setOrders(data.orders || []);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    fetchOrders();

    // Connect socket and listen for live updates
    const socket = getSocket();
    const handleUpdate = () => {
      fetchOrders();
    };

    socket.on('orders_update', handleUpdate);
    return () => {
      socket.off('orders_update', handleUpdate);
    };
  }, [fetchOrders]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, status]);

  const handleCancelOrder = async (id) => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    try {
      const token = localStorage.getItem('admin_token');
      await api.put(`/orders/${id}/status`, { orderStatus: 'Cancelled', notes: 'Cancelled by Admin' }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchOrders();
    } catch {
      alert('Failed to cancel order');
    }
  };

  const filtered = orders.filter(o => {
    const term = search.toLowerCase();
    const orderId = (o.orderNumber || `robo-ind-${String(o._id || '').slice(-6)}`).toLowerCase();
    const customer = (o.user?.fullName || o.shippingAddress?.fullName || '').toLowerCase();
    const mobile = (o.user?.mobile || o.shippingAddress?.mobile || '').toLowerCase();
    const city = (o.shippingAddress?.city || '').toLowerCase();
    const state = (o.shippingAddress?.state || '').toLowerCase();
    const pincode = (o.shippingAddress?.pincode || '').toLowerCase();

    return orderId.includes(term) || customer.includes(term) || mobile.includes(term) || city.includes(term) || state.includes(term) || pincode.includes(term);
  });

  // Calculate remaining days helper
  const getRemainingDays = (estDate, currentStatus) => {
    if (!estDate || currentStatus === 'Delivered' || currentStatus === 'Cancelled') return 0;
    const est = new Date(estDate);
    const diff = est.getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const currentOrders = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div className="min-h-screen bg-gray-50/50">
      <AdminHeader title={status ? `${status} Orders` : 'All Orders & Logistics'} />

      <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-5">
        
        {/* Top Control Bar: Search + Stats Badges */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-gray-200/80 shadow-xs">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-base" />
            <input
              className="w-full pl-10 pr-4 py-2.5 bg-gray-50/80 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 placeholder-gray-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all"
              placeholder="Search by Order ID, Customer, Phone, City or PIN..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
              >
                <FiX />
              </button>
            )}
          </div>

          {/* Stat Pills */}
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1 sm:pb-0 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 text-xs font-bold border border-blue-100">
              <FiShoppingBag className="text-sm" />
              Total: {orders.length}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-100">
              <FiCheckCircle className="text-sm" />
              Delivered: {orders.filter(o => o.orderStatus === 'Delivered').length}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-700 text-xs font-bold border border-amber-100">
              <FiClock className="text-sm" />
              Pending: {orders.filter(o => o.orderStatus === 'Placed' || o.orderStatus === 'Processing').length}
            </span>
          </div>
        </div>

        {/* Orders Table Container */}
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <div className="w-9 h-9 border-3 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
              <p className="text-xs text-gray-500 font-semibold">Loading orders data...</p>
            </div>
          ) : (
            <div className="overflow-x-auto overflow-y-auto w-full max-h-[350px] admin-sidebar-scroll">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-gray-50/95 backdrop-blur-xs shadow-xs">
                  <tr className="border-b border-gray-200/80 text-[11px] font-black text-gray-500 uppercase tracking-wider">
                    <th className="px-3 py-3.5 align-middle text-left whitespace-nowrap">Order ID</th>
                    <th className="px-3 py-3.5 align-middle text-left whitespace-nowrap">Customer</th>
                    <th className="px-3 py-3.5 align-middle text-left whitespace-nowrap">Items</th>
                    <th className="px-3 py-3.5 align-middle text-left whitespace-nowrap">Total Amount</th>
                    <th className="px-3 py-3.5 align-middle text-left whitespace-nowrap">Payment</th>
                    <th className="px-3 py-3.5 align-middle text-left whitespace-nowrap">Courier Partner</th>
                    <th className="px-3 py-3.5 align-middle text-left whitespace-nowrap">Destination</th>
                    <th className="px-3 py-3.5 align-middle text-center whitespace-nowrap">Target Date</th>
                    <th className="px-3 py-3.5 align-middle text-center whitespace-nowrap">Status</th>
                    <th className="px-3 py-3.5 align-middle text-center whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="text-center py-16 text-gray-400 font-medium">
                        <div className="flex flex-col items-center gap-2">
                          <FiBox className="text-3xl text-gray-300" />
                          <p className="text-sm font-bold text-gray-600">No orders found</p>
                          <p className="text-xs text-gray-400">Try adjusting your search keyword or filters.</p>
                        </div>
                      </td>
                    </tr>
                  ) : currentOrders.map(order => {
                    const customerName = order.user?.fullName || order.shippingAddress?.fullName || 'Guest User';
                    const customerPhone = order.user?.mobile || order.shippingAddress?.mobile || 'N/A';

                    return (
                      <tr
                        key={order._id}
                        className="hover:bg-blue-50/30 transition-colors group"
                      >
                        {/* Order ID */}
                        <td className="px-3 py-3.5 align-middle font-mono text-xs font-bold text-primary-600 whitespace-nowrap">
                          {order.orderNumber || `RoBo-IND-${order._id.slice(-6).toUpperCase()}`}
                        </td>

                        {/* Customer Info */}
                        <td className="px-3 py-3.5 align-middle">
                          <div>
                            <p className="font-bold text-gray-900 leading-snug">{customerName}</p>
                            <p className="text-[11px] text-gray-500 font-medium mt-0.5">{customerPhone}</p>
                          </div>
                        </td>

                        {/* Products */}
                        <td className="px-3 py-3.5 align-middle">
                          <div className="max-w-[180px]">
                            <p className="font-semibold text-gray-800 leading-snug truncate">
                              {order.items?.map(i => i.name).join(', ') || 'No Items'}
                            </p>
                            <p className="text-[10px] text-gray-400 font-bold mt-0.5">
                              {order.items?.reduce((s, i) => s + i.quantity, 0) || 0} Items
                            </p>
                          </div>
                        </td>

                        {/* Amount */}
                        <td className="px-3 py-3.5 align-middle font-extrabold text-gray-900 text-sm whitespace-nowrap">
                          ₹{order.totalAmount?.toLocaleString('en-IN') || 0}
                        </td>

                        {/* Payment */}
                        <td className="px-3 py-3.5 align-middle">
                          <div className="flex flex-col gap-1 items-start">
                            <span className="text-[10px] font-black text-gray-600 uppercase bg-gray-100 px-2 py-0.5 rounded-md">
                              {order.paymentMethod || 'COD'}
                            </span>
                            <span className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-extrabold ${PAY_STYLE[order.paymentStatus] || 'bg-gray-100 text-gray-600'}`}>
                              {order.paymentStatus || 'Pending'}
                            </span>
                          </div>
                        </td>

                        {/* Logistics */}
                        <td className="px-3 py-3.5 align-middle">
                          <div>
                            <p className="font-bold text-gray-800 text-xs capitalize leading-tight">
                              {order.courierPartner || 'Not Assigned'}
                            </p>
                            {order.trackingNumber && (
                              <p className="text-[10px] font-mono text-gray-400 mt-0.5 truncate max-w-[120px]">
                                {order.trackingNumber}
                              </p>
                            )}
                          </div>
                        </td>

                        {/* Destination */}
                        <td className="px-3 py-3.5 align-middle">
                          <div>
                            <p className="font-bold text-gray-800 text-xs capitalize leading-tight">
                              {order.shippingAddress?.city || 'N/A'}
                            </p>
                            <p className="text-[10px] text-gray-400 font-semibold mt-0.5">
                              PIN: {order.shippingAddress?.pincode || 'N/A'}
                            </p>
                          </div>
                        </td>

                        {/* Target Date */}
                        <td className="px-3 py-3.5 align-middle text-center font-semibold text-xs text-gray-700 whitespace-nowrap">
                          {order.estimatedDeliveryDate ? new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN') : 'N/A'}
                        </td>

                        {/* Order Status */}
                        <td className="px-3 py-3.5 align-middle text-center whitespace-nowrap">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-extrabold ${STATUS_STYLE[order.orderStatus] || 'bg-gray-100 text-gray-600'}`}>
                            {order.orderStatus}
                          </span>
                        </td>

                        {/* Actions */}
                        <td className="px-3 py-3.5 align-middle text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => navigate(`/admin/orders/detail/${order._id}`)}
                              title="View Order Details"
                              className="w-8 h-8 rounded-xl flex items-center justify-center bg-gray-100 text-gray-600 hover:bg-primary-600 hover:text-white transition-all shadow-xs"
                            >
                              <FiEye className="text-sm" />
                            </button>
                            {order.orderStatus !== 'Cancelled' && order.orderStatus !== 'Delivered' && (
                              <button
                                onClick={() => handleCancelOrder(order._id)}
                                title="Cancel Order"
                                className="w-8 h-8 rounded-xl flex items-center justify-center bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white transition-all shadow-xs"
                              >
                                <FiX className="text-sm" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-gray-200/80 px-6 py-4 bg-gray-50/50 flex-wrap gap-4">
                  <p className="text-xs text-gray-500 font-semibold">
                    Showing <span className="text-gray-900 font-bold">{(currentPage - 1) * itemsPerPage + 1}</span> to{' '}
                    <span className="text-gray-900 font-bold">{Math.min(currentPage * itemsPerPage, filtered.length)}</span> of{' '}
                    <span className="text-gray-900 font-bold">{filtered.length}</span> orders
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
          )}
        </div>
      </div>
    </div>
  );
}
