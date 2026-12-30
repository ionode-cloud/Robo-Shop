import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiArrowLeft, FiUser, FiTruck, FiMapPin, FiCreditCard, FiClock,
  FiCheckCircle, FiAlertTriangle, FiPrinter, FiEdit, FiLayers, FiAlertCircle, FiX, FiFileText, FiDownload
} from 'react-icons/fi';
import api, { getMediaUrl } from '../../lib/api';
import AdminHeader from '../../components/admin/AdminHeader';
import RoboLoader from '../../components/ui/RoboLoader';

export default function AdminOrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [couriers, setCouriers] = useState([]);
  const [daysLeft, setDaysLeft] = useState(0);
  
  // Modals / Actions state
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [statusForm, setStatusForm] = useState({ orderStatus: '', paymentStatus: '', notes: '' });

  const [showCourierModal, setShowCourierModal] = useState(false);
  const [courierForm, setCourierForm] = useState({ courierId: '', trackingNumber: '' });

  const [showDelayModal, setShowDelayModal] = useState(false);
  const [delayForm, setDelayForm] = useState({ delayDays: 2, delayReason: 'Courier Delay', delayMessage: '' });

  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({ estimatedDeliveryDate: '', deliveryDays: 4 });

  const [rejectReason, setRejectReason] = useState('');
  const [rejectingReturn, setRejectingReturn] = useState(false);

  const invoiceRef = useRef(null);

  const fetchOrderDetails = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/orders/${id}`);
      if (data.success && data.order) {
        setOrder(data.order);
        if (data.order.estimatedDeliveryDate && data.order.orderStatus !== 'Delivered') {
          const estDate = new Date(data.order.estimatedDeliveryDate).getTime();
          setDaysLeft(Math.ceil((estDate - Date.now()) / (1000 * 60 * 60 * 24)));
        } else {
          setDaysLeft(0);
        }
        setStatusForm({
          orderStatus: data.order.orderStatus,
          paymentStatus: data.order.paymentStatus,
          notes: ''
        });
        setCourierForm({
          courierId: data.order.courierId?._id || '',
          trackingNumber: data.order.trackingNumber || ''
        });
        setEditForm({
          estimatedDeliveryDate: data.order.estimatedDeliveryDate ? new Date(data.order.estimatedDeliveryDate).toISOString().split('T')[0] : '',
          deliveryDays: data.order.deliveryDays || 4
        });
      }
    } catch (err) {
      console.error('Error fetching order:', err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  const fetchCouriers = useCallback(async () => {
    try {
      const { data } = await api.get('/couriers?activeOnly=true');
      setCouriers(data.couriers || []);
    } catch (err) {
      console.error('Error fetching couriers:', err);
    }
  }, []);

  useEffect(() => {
    fetchOrderDetails();
    fetchCouriers();
  }, [fetchOrderDetails, fetchCouriers]);

  const handleUpdateStatus = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/orders/${id}/status`, statusForm);
      setShowStatusModal(false);
      fetchOrderDetails();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleAssignCourier = async (e) => {
    e.preventDefault();
    if (!courierForm.courierId) return;
    try {
      await api.put(`/orders/${id}/courier`, courierForm);
      setShowCourierModal(false);
      fetchOrderDetails();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to assign courier');
    }
  };

  const handleMarkDelay = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/orders/${id}/delay`, delayForm);
      setShowDelayModal(false);
      fetchOrderDetails();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to apply delay');
    }
  };

  const handleEditDetails = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/orders/${id}/edit`, editForm);
      setShowEditModal(false);
      fetchOrderDetails();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to edit details');
    }
  };

  const handleRejectReturn = async (e) => {
    e.preventDefault();
    if (!rejectReason.trim()) {
      alert('Please provide a reason to cancel the Return & Refund request.');
      return;
    }
    if (!window.confirm('Are you sure you want to cancel / reject this Return & Refund request?')) return;

    setRejectingReturn(true);
    try {
      await api.put(`/orders/${id}/reject-return`, { reason: rejectReason });
      setRejectReason('');
      fetchOrderDetails();
      alert('Return & Refund request has been successfully cancelled.');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reject return request.');
    } finally {
      setRejectingReturn(false);
    }
  };

  const printInvoice = () => {
    if (!invoiceRef.current) return;
    const escapeHtml = (val) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    const safeOrderTitle = escapeHtml(order?.orderNumber || 'ComponentsDukan');
    const printContent = invoiceRef.current.innerHTML;
    const printWindow = window.open('', '_blank', 'width=850,height=900');
    if (printWindow) {
      printWindow.opener = null;
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Invoice - ${safeOrderTitle}</title>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #111; }
              table { width: 100%; border-collapse: collapse; margin-top: 16px; margin-bottom: 16px; }
              th, td { padding: 8px 10px; border-bottom: 1px solid #e5e7eb; }
              th { background-color: #f9fafb; font-size: 11px; text-transform: uppercase; }
              .text-right { text-align: right; }
              .text-center { text-align: center; }
              .font-bold { font-weight: bold; }
              .flex { display: flex; }
              .justify-between { justify-content: space-between; }
              .items-start { align-items: flex-start; }
              .grid { display: grid; }
              .grid-cols-2 { grid-template-columns: 1fr 1fr; gap: 32px; }
              .border-t { border-top: 1px solid #e5e7eb; }
              .border-b { border-bottom: 1px solid #e5e7eb; }
              .pb-4 { padding-bottom: 16px; }
              .pt-4 { padding-top: 16px; }
              .text-xs { font-size: 12px; }
              .text-sm { font-size: 14px; }
              .text-lg { font-size: 18px; }
              .text-2xl { font-size: 24px; }
              .text-gray-500 { color: #6b7280; }
              .text-gray-700 { color: #374151; }
              .w-64 { width: 256px; }
              .space-y-2 > * + * { margin-top: 8px; }
              .space-y-8 > * + * { margin-top: 32px; }
            </style>
          </head>
          <body>${printContent}</body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 250);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50/50">
        <RoboLoader size="xl" label="Loading order details..." />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="p-6 text-center text-gray-500 min-h-screen bg-gray-50/50">
        Order not found
      </div>
    );
  }

  // Status mapping
  const statuses = ['Placed', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'];
  const activeIndex = statuses.indexOf(order.orderStatus);

  return (
    <div className="min-h-screen bg-gray-50/50 flex flex-col w-full">
      <AdminHeader title={`Order ${order.orderNumber || `RoBo-IND-${String(order._id || '').slice(-6).toUpperCase()}`}`} />
      
      <div className="p-4 sm:p-6 w-full flex-1 space-y-6">
        
        {/* Back and actions toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => navigate('/admin/orders')}
            className="flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-gray-900 transition-colors"
          >
            <FiArrowLeft /> Back to Orders
          </button>
          
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setShowInvoiceModal(true)} className="flex items-center gap-2 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-600 text-xs font-bold rounded-lg transition-all shadow-sm border border-blue-200">
              <FiFileText /> View Invoice
            </button>
            <button onClick={() => setShowEditModal(true)} className="flex items-center gap-2 px-3.5 py-2 bg-amber-50 hover:bg-amber-100 text-amber-600 text-xs font-bold rounded-lg transition-all shadow-sm border border-amber-200">
              <FiEdit /> Edit Details
            </button>
            <button onClick={() => setShowStatusModal(true)} className="flex items-center gap-2 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-600 text-xs font-bold rounded-lg transition-all shadow-sm border border-blue-200">
              <FiLayers /> Update Status
            </button>
            <button onClick={() => setShowCourierModal(true)} className="flex items-center gap-2 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-600 text-xs font-bold rounded-lg transition-all shadow-sm border border-emerald-200">
              <FiTruck /> Assign Courier
            </button>
            <button onClick={() => setShowDelayModal(true)} className="flex items-center gap-2 px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-500 text-xs font-bold rounded-lg transition-all shadow-sm border border-red-200">
              <FiAlertTriangle /> Mark Delayed
            </button>
          </div>
        </div>

        {/* Delay alert banner */}
        {order.delayDays > 0 && (
          <motion.div
            initial={{ scale: 0.98, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-red-50 border border-red-200 p-4 rounded-xl flex items-start gap-3"
          >
            <FiAlertTriangle className="text-red-500 text-lg mt-0.5 shrink-0" />
            <div>
              <p className="font-bold text-red-700 text-sm">⚠ Delivery Delayed</p>
              <p className="text-xs text-red-600 mt-0.5">
                <strong>Reason:</strong> {order.delayReason}. {order.delayMessage}
              </p>
              <p className="text-[10px] text-red-500 font-semibold mt-1">
                Delayed by {order.delayDays} days. New delivery target is {new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN')}.
              </p>
            </div>
          </motion.div>
        )}

        {/* Order visual timeline */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-6">Delivery Progress Timeline</p>
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 relative">
            <div className="absolute left-1/2 md:left-0 md:top-1/2 -translate-x-1/2 md:-translate-y-1/2 w-0.5 h-full md:w-full md:h-0.5 bg-gray-100 -z-10" />
            
            {statuses.map((s, idx) => {
              const isPassed = idx <= activeIndex;
              const isCurrent = idx === activeIndex;
              return (
                <div key={s} className="flex md:flex-col items-center gap-3 bg-white px-2 z-10 text-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                      isPassed
                        ? 'bg-blue-600 text-white ring-4 ring-blue-100'
                        : 'bg-gray-100 text-gray-400'
                    } ${isCurrent ? 'animate-pulse' : ''}`}
                  >
                    {isPassed ? <FiCheckCircle className="text-sm" /> : <FiClock className="text-sm" />}
                  </div>
                  <div>
                    <p className={`text-xs font-bold ${isPassed ? 'text-gray-800' : 'text-gray-400'}`}>{s}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Return request verification block */}
        {order.orderStatus === 'Returned' && (
          <motion.div
            initial={{ scale: 0.98, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-amber-50 border border-amber-200 rounded-2xl p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between flex-wrap gap-2 border-b border-amber-200 pb-3">
              <div>
                <h3 className="font-display font-black text-amber-800 text-sm flex items-center gap-2">
                  <span>↺ Customer Return Verification Request</span>
                  <span className="text-[10px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                    Required Action
                  </span>
                </h3>
                <p className="text-[11px] text-amber-700/80 mt-0.5">Please verify the product photo proof and process the refund accordingly.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-gray-700">
              
              {/* Return Reason */}
              <div className="space-y-1 md:col-span-2">
                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">Reason for Return</span>
                <div className="bg-white border border-gray-200/60 p-4 rounded-xl font-bold leading-relaxed text-gray-800">
                  {order.returnReason || 'No reason specified'}
                </div>
              </div>

              {/* Photo Proof */}
              {order.returnImage && (
                <div className="space-y-1">
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">Uploaded Condition Photo</span>
                  <div className="bg-white border border-gray-200/60 p-2.5 rounded-xl flex items-center justify-center">
                    <a href={getMediaUrl(order.returnImage)} target="_blank" rel="noopener noreferrer" className="relative group">
                      <img 
                        src={getMediaUrl(order.returnImage)} 
                        alt="Return Verification" 
                        className="max-h-24 object-contain rounded-lg border border-gray-100 hover:opacity-90 transition" 
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 rounded-lg flex items-center justify-center text-white text-[10px] font-bold transition">
                        View Full Screen
                      </div>
                    </a>
                  </div>
                </div>
              )}
            </div>

            {/* Refund account target details */}
            <div className="border-t border-amber-200/60 pt-4">
              <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block mb-2">Refund Disbursement Account</span>
              {order.refundMethod === 'Bank' && order.bankDetails ? (
                <div className="bg-white border border-gray-200/60 rounded-xl p-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-semibold text-gray-800">
                  <div>
                    <span className="text-[10px] text-gray-400 block mb-0.5">Account Holder Name</span>
                    <p className="font-bold text-gray-900">{order.bankDetails.accountHolderName}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-400 block mb-0.5">Bank Name</span>
                    <p className="font-bold text-gray-900">{order.bankDetails.bankName}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-400 block mb-0.5">Account Number</span>
                    <p className="font-mono text-gray-900 font-bold">{order.bankDetails.accountNumber}</p>
                  </div>
                  <div>
                    <span className="text-[10px] text-gray-400 block mb-0.5">IFSC Code</span>
                    <p className="font-mono text-gray-900 font-bold uppercase">{order.bankDetails.ifscCode}</p>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-gray-200/60 rounded-xl p-3 text-xs">
                  Refund to: <strong className="text-gray-900">Original Payment Method ({order.paymentMethod})</strong>
                </div>
              )}
            </div>

            {/* Rejection / Cancellation action form */}
            <div className="border-t border-amber-200/60 pt-4 flex flex-col sm:flex-row items-end gap-3">
              <div className="flex-1 w-full">
                <label className="block text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1.5">
                  Reason to Cancel Return & Refund request
                </label>
                <input
                  type="text"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Enter rejection reason (e.g. Return proof not matching)..."
                  className="w-full text-xs px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 font-semibold text-gray-800"
                />
              </div>
              <button
                onClick={handleRejectReturn}
                disabled={rejectingReturn || !rejectReason.trim()}
                className="w-full sm:w-auto px-5 py-2.5 bg-red-600 hover:bg-red-700 disabled:bg-gray-300 text-white text-xs font-bold rounded-xl transition shadow-sm shrink-0 flex items-center justify-center gap-2"
              >
                {rejectingReturn ? 'Processing...' : 'Cancel Return & Refund request'}
              </button>
            </div>

          </motion.div>
        )}

        {/* Details 2-column info grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Card 1: User & Shipping Address */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-gray-50 pb-2.5">
              <FiUser className="text-gray-400" />
              <h3 className="font-bold text-gray-800 text-xs uppercase tracking-wide">Customer & Delivery Info</h3>
            </div>
            
            <div className="space-y-2.5 text-xs text-gray-600">
              <div>
                <p className="text-[10px] text-gray-400 font-semibold mb-0.5">FullName</p>
                <p className="font-bold text-gray-800">{order.user?.fullName}</p>
              </div>
              <div>
                <p className="text-[10px] text-gray-400 font-semibold mb-0.5">Contact Number</p>
                <p className="font-bold text-gray-800">{order.shippingAddress?.mobile || order.user?.mobile || '—'}</p>
              </div>
              <div>
                <p className="text-[10px] text-gray-400 font-semibold mb-0.5">Shipping Address</p>
                <p className="leading-relaxed">
                  {order.shippingAddress?.addressLine},<br />
                  {order.shippingAddress?.city}, {order.shippingAddress?.state} - <strong>{order.shippingAddress?.pincode}</strong>
                </p>
              </div>
            </div>
          </div>

          {/* Card 2: Shipments Estimations */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-gray-50 pb-2.5">
              <FiTruck className="text-gray-400" />
              <h3 className="font-bold text-gray-800 text-xs uppercase tracking-wide">Shipment Details</h3>
            </div>
            
            <div className="space-y-2.5 text-xs text-gray-600">
              <div>
                <p className="text-[10px] text-gray-400 font-semibold mb-0.5">Courier Partner</p>
                <p className="font-bold text-gray-800 capitalize">{order.courierPartner || 'Not Assigned Yet'}</p>
              </div>
              <div>
                <p className="text-[10px] text-gray-400 font-semibold mb-0.5">Tracking Number</p>
                <p className="font-bold text-gray-800 font-mono text-[11px]">
                  {order.trackingNumber ? (
                    order.courierId?.trackingUrl ? (
                      <a href={`${order.courierId.trackingUrl}${order.trackingNumber}`} target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline">
                        {order.trackingNumber}
                      </a>
                    ) : order.trackingNumber
                  ) : 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-gray-400 font-semibold mb-0.5">Estimated Delivery</p>
                <p className="font-bold text-gray-800">
                  {order.estimatedDeliveryDate ? new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN') : 'N/A'}
                  {daysLeft > 0 && order.orderStatus !== 'Delivered' && (
                    <span className="text-[10px] text-green-600 font-bold bg-green-50 px-1.5 py-0.5 rounded-full ml-2">
                      {daysLeft} Days Left
                    </span>
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Card 3: Payments Details */}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-gray-50 pb-2.5">
              <FiCreditCard className="text-gray-400" />
              <h3 className="font-bold text-gray-800 text-xs uppercase tracking-wide">Payment Details</h3>
            </div>
            
            <div className="space-y-2.5 text-xs text-gray-600">
              <div>
                <p className="text-[10px] text-gray-400 font-semibold mb-0.5">Payment Method</p>
                <p className="font-bold text-gray-800 tracking-wider">{order.paymentMethod}</p>
              </div>
              <div>
                <p className="text-[10px] text-gray-400 font-semibold mb-0.5">Payment Status</p>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                  order.paymentStatus === 'Paid' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
                }`}>{order.paymentStatus}</span>
              </div>
              <div>
                <p className="text-[10px] text-gray-400 font-semibold mb-0.5">Order Placed Date</p>
                <p className="font-semibold">{new Date(order.createdAt).toLocaleString('en-IN')}</p>
              </div>
            </div>
          </div>

        </div>

        {/* Products Order Details list */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-50 bg-gray-50/50">
            <h4 className="font-bold text-gray-800 text-xs uppercase tracking-wide">Ordered Products</h4>
          </div>
          
          <table className="w-full text-sm">
            <thead className="bg-gray-50/30 border-b border-gray-50 text-xs text-gray-400 uppercase font-semibold">
              <tr>
                <th className="px-5 py-3 text-left">Product</th>
                <th className="px-5 py-3 text-left">Price</th>
                <th className="px-5 py-3 text-center">Qty</th>
                <th className="px-5 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 text-xs">
              {order.items?.map(item => (
                <tr key={item._id} className="hover:bg-gray-50/50">
                  <td className="px-5 py-3.5 flex items-center gap-3">
                    <div className="w-10 h-10 border border-gray-100 bg-gray-50 rounded-lg overflow-hidden flex items-center justify-center p-1 shrink-0">
                      {item.image && <img src={getMediaUrl(item.image)} alt={item.name} className="w-full h-full object-contain" />}
                    </div>
                    <span className="font-bold text-gray-800 leading-snug line-clamp-2 max-w-sm">{item.name}</span>
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-gray-700">₹{item.price?.toLocaleString('en-IN')}</td>
                  <td className="px-5 py-3.5 text-center font-bold text-gray-600">{item.quantity}</td>
                  <td className="px-5 py-3.5 text-right font-extrabold text-gray-900">₹{(item.price * item.quantity)?.toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Pricing breakdowns Summary */}
          <div className="border-t border-gray-50 bg-gray-50/30 px-6 py-4 flex flex-col items-end gap-2.5 text-xs">
            <div className="flex justify-between w-64 text-gray-500 font-semibold">
              <span>Subtotal:</span>
              <span className="text-gray-700 font-bold">₹{order.subtotal?.toLocaleString('en-IN')}</span>
            </div>
            {order.couponDiscount > 0 && (
              <div className="flex justify-between w-64 text-green-600 font-bold">
                <span>Coupon Discount ({order.couponCode}):</span>
                <span>-₹{order.couponDiscount?.toLocaleString('en-IN')}</span>
              </div>
            )}
            <div className="flex justify-between w-64 text-gray-500 font-semibold">
              <span>GST (18% inclusive):</span>
              <span className="text-gray-700 font-bold">₹{Math.round(order.subtotal * 0.18).toLocaleString('en-IN')}</span>
            </div>
            {Number(order.shippingCharge || 0) > 0 && (
              <div className="flex justify-between w-64 text-gray-500 font-semibold">
                <span>Shipping Charge:</span>
                <span className="text-gray-700 font-bold">₹{Number(order.shippingCharge).toLocaleString('en-IN')}</span>
              </div>
            )}
            {Array.isArray(order.extraFees) && order.extraFees.map((fee, idx) => (
              <div key={fee._id || `${fee.name}-${idx}`} className="flex justify-between w-64 text-gray-500 font-semibold">
                <span>{fee.name}:</span>
                <span className="text-gray-700 font-bold">₹{Number(fee.amount || 0).toLocaleString('en-IN')}</span>
              </div>
            ))}
            <div className="flex justify-between w-64 border-t border-gray-200 pt-2.5 text-sm font-black text-gray-900">
              <span>Total Paid:</span>
              <span className="text-primary-600 text-base font-extrabold">₹{order.totalAmount?.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        {/* Order History Timeline Logs */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-4">Detailed Action & Status Logs</p>
          <div className="space-y-4 relative pl-5 border-l-2 border-gray-100">
            {order.trackingHistory?.map((h, i) => (
              <div key={i} className="relative space-y-0.5">
                <div className="absolute -left-[27px] top-1.5 w-3.5 h-3.5 rounded-full bg-blue-500 border-2 border-white" />
                <p className="text-xs font-bold text-gray-800 capitalize">{h.status}</p>
                <p className="text-[11px] text-gray-500">{h.notes}</p>
                <p className="text-[10px] text-gray-400 font-medium">{new Date(h.updatedAt).toLocaleString('en-IN')}</p>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* ── Invoice Print Template (Hidden from screen view) ── */}
      <div className="hidden">
        <div ref={invoiceRef} className="p-8 text-black bg-white space-y-8 font-sans max-w-4xl mx-auto" style={{ color: '#000' }}>
          <div className="flex justify-between items-start border-b pb-4">
            <div>
              <img
                src="/images/componentsdukan-logo.png"
                alt="ComponentsDukan"
                className="h-12 w-auto object-contain mb-1"
              />
              <p className="text-xs text-gray-500 mt-1">Autonomous Store Automation Ltd.</p>
            </div>
            <div className="text-right">
              <h2 className="text-lg font-bold">INVOICE</h2>
              <p className="text-xs text-gray-500 mt-0.5">Order ID: {order.orderNumber || `RoBo-IND-${String(order._id || '').slice(-6).toUpperCase()}`}</p>
              <p className="text-xs text-gray-500">Date: {new Date(order.createdAt).toLocaleDateString('en-IN')}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 text-xs">
            <div>
              <h3 className="font-bold text-gray-700 border-b pb-1 mb-2">Sold By</h3>
              <p className="font-bold text-sm">ComponentsDukan Tech Center</p>
              <p className="text-gray-500 mt-1 leading-relaxed">
                Industrial Area Hub Road,<br />
                Bengaluru, Karnataka - 560001
              </p>
            </div>
            <div>
              <h3 className="font-bold text-gray-700 border-b pb-1 mb-2">Billing & Shipping Address</h3>
              <p className="font-bold text-sm">{order.user?.fullName}</p>
              <p className="text-gray-500 mt-1 leading-relaxed">
                {order.shippingAddress?.addressLine},<br />
                {order.shippingAddress?.city}, {order.shippingAddress?.state} - <strong>{order.shippingAddress?.pincode}</strong><br />
                Ph: {order.shippingAddress?.mobile || order.user?.mobile}
              </p>
            </div>
          </div>

          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-t font-bold bg-gray-50 text-gray-700">
                <th className="py-2 text-left px-2">Description</th>
                <th className="py-2 text-right px-2">Price</th>
                <th className="py-2 text-center px-2">Qty</th>
                <th className="py-2 text-right px-2">Net Amount</th>
              </tr>
            </thead>
            <tbody>
              {order.items?.map((item, i) => (
                <tr key={i} className="border-b">
                  <td className="py-3 px-2">
                    <p className="font-bold">{item.name}</p>
                    <p className="text-[10px] text-gray-500 mt-0.5">Product ID: {item.product?._id || item.product}</p>
                  </td>
                  <td className="py-3 text-right px-2 font-semibold">₹{item.price?.toLocaleString('en-IN')}</td>
                  <td className="py-3 text-center px-2 font-bold">{item.quantity}</td>
                  <td className="py-3 text-right px-2 font-bold">₹{(item.price * item.quantity)?.toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-end text-xs">
            <div className="w-64 space-y-2 border-t pt-3">
              <div className="flex justify-between text-gray-500">
                <span>Subtotal:</span>
                <span className="font-semibold">₹{order.subtotal?.toLocaleString('en-IN')}</span>
              </div>
              {order.couponDiscount > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Coupon Discount:</span>
                  <span className="font-bold">-₹{order.couponDiscount?.toLocaleString('en-IN')}</span>
                </div>
              )}
              {Number(order.shippingCharge || 0) > 0 && (
                <div className="flex justify-between text-gray-500">
                  <span>Shipping Charge:</span>
                  <span className="font-semibold">₹{Number(order.shippingCharge).toLocaleString('en-IN')}</span>
                </div>
              )}
              {Array.isArray(order.extraFees) && order.extraFees.map((fee, idx) => (
                <div key={fee._id || `${fee.name}-${idx}`} className="flex justify-between text-gray-500">
                  <span>{fee.name}:</span>
                  <span className="font-semibold">₹{Number(fee.amount || 0).toLocaleString('en-IN')}</span>
                </div>
              ))}
              <div className="flex justify-between font-bold border-t pt-2 text-sm">
                <span>Grand Total:</span>
                <span>₹{order.totalAmount?.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          <div className="text-[10px] text-gray-400 text-center border-t pt-4">
            This is a computer-generated invoice and does not require a physical signature. Thank you for shopping with ComponentsDukan!
          </div>
        </div>
      </div>

      {/* ── Status Update Modal ── */}
      <AnimatePresence>
        {showStatusModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl max-w-sm w-full overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b">
                <h3 className="font-display font-bold text-gray-900 text-sm">Update Order & Payment Status</h3>
                <button onClick={() => setShowStatusModal(false)} className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center hover:bg-gray-200"><FiX /></button>
              </div>
              <form onSubmit={handleUpdateStatus} className="p-5 space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Order Status</label>
                  <select value={statusForm.orderStatus} onChange={e => setStatusForm({ ...statusForm, orderStatus: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20">
                    {statuses.concat(['Delayed', 'Cancelled', 'Returned']).map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Payment Status</label>
                  <select value={statusForm.paymentStatus} onChange={e => setStatusForm({ ...statusForm, paymentStatus: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20">
                    {['Pending', 'Paid', 'Failed', 'Refunded'].map(p => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Action Log Notes (Optional)</label>
                  <textarea rows={2.5} placeholder="e.g. Processing at warehouse, QC passed..." value={statusForm.notes} onChange={e => setStatusForm({ ...statusForm, notes: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 resize-none" />
                </div>
                <div className="flex justify-end gap-2 border-t pt-3">
                  <button type="button" onClick={() => setShowStatusModal(false)} className="px-4 py-2 rounded-lg bg-gray-100 text-gray-700 font-semibold">Cancel</button>
                  <button type="submit" className="px-4 py-2 rounded-lg text-white font-bold" style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}>Update Status</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Assign Courier Modal ── */}
      <AnimatePresence>
        {showCourierModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl max-w-sm w-full overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b">
                <h3 className="font-display font-bold text-gray-900 text-sm">Assign Courier Partner</h3>
                <button onClick={() => setShowCourierModal(false)} className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center hover:bg-gray-200"><FiX /></button>
              </div>
              <form onSubmit={handleAssignCourier} className="p-5 space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Courier Partner *</label>
                  <select value={courierForm.courierId} required onChange={e => setCourierForm({ ...courierForm, courierId: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20">
                    <option value="">Select Partner...</option>
                    {couriers.map(c => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Tracking Number *</label>
                  <input type="text" required placeholder="e.g. BD-99210-IN" value={courierForm.trackingNumber} onChange={e => setCourierForm({ ...courierForm, trackingNumber: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20" />
                </div>
                <div className="flex justify-end gap-2 border-t pt-3">
                  <button type="button" onClick={() => setShowCourierModal(false)} className="px-4 py-2 rounded-lg bg-gray-100 text-gray-700 font-semibold">Cancel</button>
                  <button type="submit" className="px-4 py-2 rounded-lg text-white font-bold" style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}>Assign & Ship</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Mark Delayed Modal ── */}
      <AnimatePresence>
        {showDelayModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl max-w-sm w-full overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b">
                <h3 className="font-display font-bold text-gray-900 text-sm">Flag Shipment as Delayed</h3>
                <button onClick={() => setShowDelayModal(false)} className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center hover:bg-gray-200"><FiX /></button>
              </div>
              <form onSubmit={handleMarkDelay} className="p-5 space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Added Delay Days *</label>
                  <input type="number" required min={1} value={delayForm.delayDays} onChange={e => setDelayForm({ ...delayForm, delayDays: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-gray-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20" />
                </div>
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Delay Reason *</label>
                  <select value={delayForm.delayReason} onChange={e => setDelayForm({ ...delayForm, delayReason: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20">
                    {['Bad Weather', 'Stock Not Available', 'Courier Delay', 'Festival Rush', 'Natural Disaster', 'Technical Issue', 'Other'].map(r => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Detailed Message to Customer</label>
                  <textarea rows={2.5} placeholder="e.g. Heavy rainfall in transit hub, courier operations paused for 48 hours..." value={delayForm.delayMessage} onChange={e => setDelayForm({ ...delayForm, delayMessage: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20 resize-none" />
                </div>
                <div className="flex justify-end gap-2 border-t pt-3">
                  <button type="button" onClick={() => setShowDelayModal(false)} className="px-4 py-2 rounded-lg bg-gray-100 text-gray-700 font-semibold">Cancel</button>
                  <button type="submit" className="px-4 py-2 rounded-lg text-white font-bold bg-red-600 hover:bg-red-700">Flag Delay</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── Edit Delivery Dates Modal ── */}
      <AnimatePresence>
        {showEditModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl max-w-sm w-full overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b">
                <h3 className="font-display font-bold text-gray-900 text-sm">Edit Delivery Specifications</h3>
                <button onClick={() => setShowEditModal(false)} className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center hover:bg-gray-200"><FiX /></button>
              </div>
              <form onSubmit={handleEditDetails} className="p-5 space-y-4 text-xs">
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Estimated Delivery Date *</label>
                  <input type="date" required value={editForm.estimatedDeliveryDate} onChange={e => setEditForm({ ...editForm, estimatedDeliveryDate: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20" />
                </div>
                <div>
                  <label className="block font-semibold text-gray-600 mb-1">Transit Time (Days) *</label>
                  <input type="number" required min={1} value={editForm.deliveryDays} onChange={e => setEditForm({ ...editForm, deliveryDays: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-gray-50 border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500/20" />
                </div>
                <div className="flex justify-end gap-2 border-t pt-3">
                  <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 rounded-lg bg-gray-100 text-gray-700 font-semibold">Cancel</button>
                  <button type="submit" className="px-4 py-2 rounded-lg text-white font-bold" style={{ background: 'linear-gradient(135deg,#2563EB,#06B6D4)' }}>Save Specifications</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ── View Invoice Modal ── */}
      <AnimatePresence>
        {showInvoiceModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-gray-100"
            >
              {/* Modal Top Bar */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/80">
                <div className="flex items-center gap-2">
                  <FiFileText className="text-[#2563eb] text-lg" />
                  <h3 className="font-display font-black text-gray-800 text-base">
                    Order Invoice <span className="text-xs font-mono text-[#2563eb]">#{order.orderNumber || `RoBo-IND-${order._id.slice(-6).toUpperCase()}`}</span>
                  </h3>
                </div>
                <button
                  onClick={() => setShowInvoiceModal(false)}
                  className="w-8 h-8 rounded-full bg-white text-gray-400 hover:text-red-500 hover:bg-red-50 flex items-center justify-center transition border border-gray-200 shadow-sm"
                >
                  <FiX className="text-base" />
                </button>
              </div>

              {/* Scrollable Invoice Details */}
              <div className="p-6 overflow-y-auto flex-1 space-y-6 text-gray-800">
                {/* Header Branding */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-5 border-b border-gray-200">
                  <div>
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: 'linear-gradient(135deg, #2563EB 0%, #06B6D4 100%)' }}>
                        <span className="text-white font-black text-xs">⚡</span>
                      </div>
                      <span className="font-display font-black text-xl text-[#0F172A]">
                        Components<span className="text-[#2563eb]">Dukan</span>
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-1 font-medium">India's Trusted IoT & Robotics Component Store</p>
                    <p className="text-[11px] text-gray-400">Email: componentsdukan@gmail.com | GSTIN: 29AAAAA0000A1Z5</p>
                  </div>
                  <div className="text-left sm:text-right bg-blue-50/60 p-3 rounded-xl border border-blue-100 min-w-[180px]">
                    <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest block">Tax Invoice</span>
                    <p className="font-mono text-sm font-bold text-gray-800 mt-0.5">#{order.orderNumber || `RoBo-IND-${order._id.slice(-6).toUpperCase()}`}</p>
                    <p className="text-xs text-gray-500">Date: {new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  </div>
                </div>

                {/* Customer & Order Metadata */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Billed & Shipped To</span>
                    {typeof order.shippingAddress === 'object' && order.shippingAddress ? (
                      <div className="space-y-1 font-medium text-gray-700">
                        <p className="font-bold text-gray-900 text-sm">{order.shippingAddress.fullName || order.user?.fullName}</p>
                        <p>📞 {order.shippingAddress.mobile || order.user?.mobile}</p>
                        <p className="leading-relaxed">{order.shippingAddress.addressLine}</p>
                        <p>{order.shippingAddress.city}, {order.shippingAddress.state} - <strong>{order.shippingAddress.pincode}</strong></p>
                      </div>
                    ) : (
                      <p className="font-medium text-gray-700">{order.shippingAddress || 'No address provided'}</p>
                    )}
                  </div>

                  <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-2 font-medium">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Payment & Order Details</span>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Payment Status:</span>
                      <span className="font-bold text-gray-800">{order.paymentStatus}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Payment Method:</span>
                      <span className="font-bold text-gray-800">{order.paymentMethod}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Order Status:</span>
                      <span className="font-bold text-blue-600">{order.orderStatus}</span>
                    </div>
                  </div>
                </div>

                {/* Items Table */}
                <div>
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Order Items</h4>
                  <div className="border border-gray-200 rounded-xl overflow-hidden text-xs">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-gray-50 text-gray-600 font-bold border-b border-gray-200">
                        <tr>
                          <th className="p-3">Item Description</th>
                          <th className="p-3 text-center">Unit Price</th>
                          <th className="p-3 text-center">Qty</th>
                          <th className="p-3 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {order.items?.map((item, idx) => (
                          <tr key={idx}>
                            <td className="p-3 font-semibold text-gray-800">{item.name}</td>
                            <td className="p-3 text-center text-gray-600">₹{item.price?.toLocaleString('en-IN')}</td>
                            <td className="p-3 text-center font-bold">{item.quantity}</td>
                            <td className="p-3 text-right font-bold text-gray-900">₹{(item.price * item.quantity)?.toLocaleString('en-IN')}.00</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Totals Summary */}
                <div className="flex justify-end pt-2">
                  <div className="w-full sm:w-64 space-y-2 text-xs bg-gray-50/70 p-4 rounded-xl border border-gray-100">
                    <div className="flex justify-between text-gray-600">
                      <span>Subtotal</span>
                      <span className="font-semibold text-gray-800">₹{order.subtotal?.toLocaleString('en-IN')}.00</span>
                    </div>
                    {order.couponDiscount > 0 && (
                      <div className="flex justify-between text-green-600 font-bold">
                        <span>Coupon Discount</span>
                        <span>-₹{order.couponDiscount?.toLocaleString('en-IN')}.00</span>
                      </div>
                    )}
                    {Number(order.shippingCharge || 0) > 0 && (
                      <div className="flex justify-between text-gray-600">
                        <span>Delivery Charge</span>
                        <span className="font-semibold text-gray-800">
                          ₹{Number(order.shippingCharge).toLocaleString('en-IN')}.00
                        </span>
                      </div>
                    )}
                    {Array.isArray(order.extraFees) && order.extraFees.map((fee, idx) => (
                      <div key={fee._id || `${fee.name}-${idx}`} className="flex justify-between text-gray-600">
                        <span>{fee.name}</span>
                        <span className="font-semibold text-gray-800">₹{Number(fee.amount || 0).toLocaleString('en-IN')}.00</span>
                      </div>
                    ))}
                    <div className="border-t border-gray-200 pt-2 flex justify-between text-sm font-black text-[#2563eb]">
                      <span>Grand Total</span>
                      <span>₹{order.totalAmount?.toLocaleString('en-IN')}.00</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Bottom Footer with Download / Print Button */}
              <div className="flex items-center justify-between p-4 px-6 border-t border-gray-100 bg-gray-50/80">
                <button
                  onClick={() => setShowInvoiceModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-100 transition"
                >
                  Close
                </button>
                
                <button
                  onClick={() => {
                    setShowInvoiceModal(false);
                    printInvoice();
                  }}
                  className="flex items-center gap-2 text-xs font-bold text-white px-5 py-2.5 rounded-xl transition shadow-md hover:opacity-95"
                  style={{ background: 'linear-gradient(135deg, #2563EB 0%, #06B6D4 100%)' }}
                >
                  <FiDownload className="text-sm" /> Download Invoice
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
