import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FiSearch, FiEye, FiTruck, FiAlertTriangle, FiCheck, FiX, FiLayers } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { getSocket } from '../../lib/socket';
import AdminHeader from '../../components/admin/AdminHeader';

const STATUS_STYLE = {
  Placed: 'bg-blue-100 text-blue-700',
  Confirmed: 'bg-indigo-100 text-indigo-700',
  Processing: 'bg-amber-100 text-amber-700',
  Packed: 'bg-orange-100 text-orange-700',
  Shipped: 'bg-purple-100 text-purple-700',
  'Out for Delivery': 'bg-pink-100 text-pink-700',
  Delivered: 'bg-green-100 text-green-700',
  Delayed: 'bg-red-100 text-red-700',
  Cancelled: 'bg-gray-100 text-gray-700',
  Returned: 'bg-rose-100 text-rose-700',
};

const PAY_STYLE = {
  Pending: 'bg-amber-100 text-amber-700',
  Paid: 'bg-green-100 text-green-700',
  Failed: 'bg-red-100 text-red-700',
  Refunded: 'bg-gray-100 text-gray-700',
};

export default function AdminOrders({ status }) {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  const fetchOrders = async () => {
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
  };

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
  }, [status]);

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
    const orderId = o._id.toLowerCase();
    const customer = (o.user?.fullName || '').toLowerCase();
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

  return (
    <div className="min-h-screen bg-gray-50/50">
      <AdminHeader title={status ? `${status} Orders` : 'All Orders'} />
      
      <div className="p-6">
        
        {/* Searchbar */}
        <div className="relative max-w-sm w-full mb-5">
          <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-sm" />
          <input
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 transition-all shadow-sm font-semibold"
            placeholder="Search ID, customer, PIN, mobile, city..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* Orders Table Container */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100 text-xs text-gray-400 uppercase tracking-wide">
                  <tr>
                    {['Order ID', 'Customer', 'Products', 'Total Amount', 'Payment', 'Logistics', 'Delivery Location', 'Target Date', 'Days Left', 'Status', 'Actions'].map(h => (
                      <th key={h} className="text-left px-4 py-3.5 font-semibold whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="text-center py-12 text-gray-400 text-sm font-medium">
                        No orders matching search filter found
                      </td>
                    </tr>
                  ) : filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map(order => {
                    const daysLeft = getRemainingDays(order.estimatedDeliveryDate, order.orderStatus);
                    return (
                      <motion.tr
                        key={order._id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="hover:bg-gray-50/50 transition-colors"
                      >
                        {/* ID */}
                        <td className="px-4 py-3.5">
                          <span className="font-mono text-xs font-bold text-gray-800 uppercase">
                            #{order._id.slice(-6)}
                          </span>
                        </td>
                        {/* Customer */}
                        <td className="px-4 py-3.5">
                          <div>
                            <p className="font-bold text-gray-900 leading-none">{order.user?.fullName || order.shippingAddress?.fullName || 'Guest User'}</p>
                            <p className="text-[10px] text-gray-400 font-semibold mt-1">{order.user?.mobile || order.shippingAddress?.mobile || 'N/A'}</p>
                          </div>
                        </td>
                        {/* Products / Qty */}
                        <td className="px-4 py-3.5">
                          <div className="max-w-[180px]">
                            <p className="font-semibold text-gray-700 leading-snug truncate">
                              {order.items?.map(i => i.name).join(', ')}
                            </p>
                            <p className="text-[10px] text-gray-400 font-bold mt-0.5">
                              Qty: {order.items?.reduce((s, i) => s + i.quantity, 0)} Items
                            </p>
                          </div>
                        </td>
                        {/* Total Amount */}
                        <td className="px-4 py-3.5 font-extrabold text-gray-900">
                          ₹{order.totalAmount?.toLocaleString('en-IN')}
                        </td>
                        {/* Payment */}
                        <td className="px-4 py-3.5">
                          <div>
                            <span className="text-[10px] font-bold text-gray-500 uppercase bg-gray-100 px-1.5 py-0.5 rounded mr-1">
                              {order.paymentMethod}
                            </span>
                            <span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-bold ${PAY_STYLE[order.paymentStatus] || 'bg-gray-100'}`}>
                              {order.paymentStatus}
                            </span>
                          </div>
                        </td>
                        {/* Logistics */}
                        <td className="px-4 py-3.5">
                          <div>
                            <p className="font-bold text-gray-800 text-xs capitalize leading-none">
                              {order.courierPartner || 'Not Assigned'}
                            </p>
                            {order.trackingNumber && (
                              <p className="text-[9px] font-mono text-gray-400 mt-1">ID: {order.trackingNumber}</p>
                            )}
                          </div>
                        </td>
                        {/* Location */}
                        <td className="px-4 py-3.5">
                          <div>
                            <p className="font-semibold text-gray-700 leading-none capitalize">
                              {order.shippingAddress?.city || 'Default'}
                            </p>
                            <p className="text-[9px] text-gray-400 font-bold mt-1">PIN: {order.shippingAddress?.pincode}</p>
                          </div>
                        </td>
                        {/* Estimated Delivery Date */}
                        <td className="px-4 py-3.5 font-semibold text-xs text-gray-700">
                          {order.estimatedDeliveryDate ? new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN') : 'N/A'}
                        </td>
                        {/* Remaining Days */}
                        <td className="px-4 py-3.5">
                          {order.orderStatus === 'Delivered' ? (
                            <span className="text-[10px] text-green-700 font-bold bg-green-50 px-2 py-0.5 rounded-full">Completed</span>
                          ) : order.orderStatus === 'Cancelled' ? (
                            <span className="text-[10px] text-gray-500 font-bold bg-gray-100 px-2 py-0.5 rounded-full">Cancelled</span>
                          ) : daysLeft <= 0 ? (
                            <span className="text-[10px] text-red-600 font-bold bg-red-50 px-2 py-0.5 rounded-full flex items-center gap-0.5">
                              <FiAlertTriangle /> Delayed
                            </span>
                          ) : (
                            <span className="text-[10px] text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded-full">{daysLeft} Days</span>
                          )}
                        </td>
                        {/* Order Status */}
                        <td className="px-4 py-3.5">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold whitespace-nowrap ${STATUS_STYLE[order.orderStatus] || 'bg-gray-100'}`}>
                            {order.orderStatus}
                          </span>
                        </td>
                        {/* Actions */}
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => navigate(`/admin/orders/detail/${order._id}`)}
                              title="View Order"
                              className="w-8 h-8 rounded-lg flex items-center justify-center bg-gray-50 text-gray-500 hover:bg-primary-50 hover:text-primary-600 transition-colors"
                            >
                              <FiEye className="text-sm" />
                            </button>
                            {order.orderStatus !== 'Cancelled' && order.orderStatus !== 'Delivered' && (
                              <button
                                onClick={() => handleCancelOrder(order._id)}
                                title="Cancel Order"
                                className="w-8 h-8 rounded-lg flex items-center justify-center bg-red-50 text-red-500 hover:bg-red-100 transition-colors"
                              >
                                <FiX className="text-sm" />
                              </button>
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Pagination controls */}
              {filtered.length > itemsPerPage && (
                <div className="flex items-center justify-between border-t border-gray-100 px-6 py-4 bg-white rounded-b-2xl flex-wrap gap-4">
                  <div className="flex flex-1 justify-between sm:hidden">
                    <button
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 transition-all"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(filtered.length / itemsPerPage)))}
                      disabled={currentPage === Math.ceil(filtered.length / itemsPerPage)}
                      className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 transition-all"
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
                          className="relative inline-flex items-center px-3 py-2 text-gray-400 hover:bg-gray-50 bg-white disabled:opacity-50 transition-all"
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
                          className="relative inline-flex items-center px-3 py-2 text-gray-400 hover:bg-gray-50 bg-white disabled:opacity-50 transition-all"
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
