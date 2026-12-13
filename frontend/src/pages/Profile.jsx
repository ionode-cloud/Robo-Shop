import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiUser, FiShoppingBag, FiMapPin, FiHeart, FiLogOut, FiEdit2, FiCheck, FiUploadCloud, FiMail, FiPhone, FiLock,
  FiChevronDown, FiChevronUp, FiDownload, FiHome, FiBriefcase, FiMoreHorizontal, FiPlus, FiNavigation, FiLoader, FiTrash2, FiRotateCcw,
  FiAlertTriangle, FiTruck, FiXCircle, FiFileText, FiX
} from 'react-icons/fi';
import api, { getMediaUrl } from '../lib/api';
import { handleUserLogoutSession } from '../lib/authSession';
import { getSocket } from '../lib/socket';

const TABS = [
  { id: 'profile', label: 'My Profile', icon: FiUser },
  { id: 'orders', label: 'My Orders', icon: FiShoppingBag },
  { id: 'returns', label: 'Returns & Refunds', icon: FiRotateCcw },
  { id: 'address', label: 'My Address', icon: FiMapPin }
];

export default function Profile() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'profile';
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [viewingInvoiceOrder, setViewingInvoiceOrder] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingIdx, setEditingIdx] = useState(null);

  // Edit details form states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [avatar, setAvatar] = useState('');

  // UI state
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  // Return Modal states
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returningOrderId, setReturningOrderId] = useState(null);
  const [returnReason, setReturnReason] = useState('');
  const [returnImage, setReturnImage] = useState('');
  const [refundMethod, setRefundMethod] = useState('Original');
  const [bankDetails, setBankDetails] = useState({
    accountHolderName: '',
    bankName: '',
    accountNumber: '',
    ifscCode: ''
  });
  const [uploadingReturnImg, setUploadingReturnImg] = useState(false);
  const [submittingReturn, setSubmittingReturn] = useState(false);

  const ADDR_STORAGE_KEY = 'robo_shop_addresses';

  const loadAddresses = () => {
    try {
      const list = JSON.parse(localStorage.getItem(ADDR_STORAGE_KEY)) || [];
      setAddresses(list);
    } catch {
      setAddresses([]);
    }
  };

  useEffect(() => {
    loadAddresses();
  }, []);

  const handleSaveAddress = (form) => {
    let updated;
    if (editingIdx !== null) {
      updated = addresses.map((a, i) => i === editingIdx ? form : a);
      setEditingIdx(null);
    } else {
      updated = [...addresses, form];
    }
    setAddresses(updated);
    localStorage.setItem(ADDR_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('storage'));
    setShowAddForm(false);
  };

  const handleDeleteAddress = (idx) => {
    if (!window.confirm('Are you sure you want to delete this address?')) return;
    const updated = addresses.filter((_, i) => i !== idx);
    setAddresses(updated);
    localStorage.setItem(ADDR_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('storage'));
  };

  const syncProfileState = useCallback(() => {
    const profile = localStorage.getItem('user_profile');
    if (!profile) {
      navigate('/');
      return;
    }
    try {
      const u = JSON.parse(profile);
      setUser(u);
      setFullName(u.fullName || '');
      setEmail(u.email || '');
      setMobile(u.mobile || '');
      setAddress(u.address || '');
      setAvatar(u.avatar || '');
    } catch (e) {
      console.error('Invalid profile JSON', e);
    } finally {
      setLoadingProfile(false);
    }
  }, [navigate]);

  useEffect(() => {
    syncProfileState();
  }, [syncProfileState]);

  const loadUserOrders = async () => {
    setLoadingOrders(true);
    try {
      const { data } = await api.get('/auth/orders');
      setOrders(data.orders || []);
    } catch (err) {
      console.error('Failed to load orders:', err);
    } finally {
      setLoadingOrders(false);
    }
  };

  // Load orders if "orders" or "returns" tab is active + real-time Socket.IO updates
  useEffect(() => {
    if ((activeTab === 'orders' || activeTab === 'returns') && user) {
      loadUserOrders();
    }

    const socket = getSocket();
    const handleUpdate = () => {
      if (user) loadUserOrders();
    };
    socket.on('orders_update', handleUpdate);
    return () => {
      socket.off('orders_update', handleUpdate);
    };
  }, [activeTab, user]);

  const toggleOrderExpand = (orderId) => {
    setExpandedOrderId(prev => prev === orderId ? null : orderId);
  };

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    try {
      const { data } = await api.put(`/orders/${orderId}/user-status`, { status: 'Cancelled' });
      if (data.success) {
        alert('Order has been cancelled successfully.');
        loadUserOrders();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to cancel order.');
    }
  };

  const triggerReturnFlow = (orderId) => {
    setReturningOrderId(orderId);
    setReturnReason('');
    setReturnImage('');
    setRefundMethod('Original');
    setBankDetails({
      accountHolderName: '',
      bankName: '',
      accountNumber: '',
      ifscCode: ''
    });
    setShowReturnModal(true);
  };

  const handleReturnImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert('Return product image size exceeds 5MB limit!');
      return;
    }

    setUploadingReturnImg(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const { data } = await api.post('/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        }
      });
      if (data.success) {
        setReturnImage(data.url);
      }
    } catch (err) {
      alert('Product photo upload failed. Please try again.');
    } finally {
      setUploadingReturnImg(false);
    }
  };

  const submitReturnRequest = async (e) => {
    e.preventDefault();
    if (!returnReason) {
      alert('Please select a reason for the return.');
      return;
    }
    if (!returnImage) {
      alert('Product condition photo is mandatory for verification.');
      return;
    }

    if (refundMethod === 'Bank') {
      if (!bankDetails.accountHolderName.trim() ||
          !bankDetails.bankName.trim() ||
          !bankDetails.accountNumber.trim() ||
          !bankDetails.ifscCode.trim()) {
        alert('Please fill out all bank transfer details.');
        return;
      }
    }

    setSubmittingReturn(true);
    try {
      const payload = {
        status: 'Returned',
        returnReason,
        returnImage,
        refundMethod,
        bankDetails: refundMethod === 'Bank' ? bankDetails : undefined
      };

      const { data } = await api.put(`/orders/${returningOrderId}/user-status`, payload);

      if (data.success) {
        alert('Your return request has been submitted successfully.');
        setShowReturnModal(false);
        loadUserOrders();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to submit return request.');
    } finally {
      setSubmittingReturn(false);
    }
  };

  const downloadInvoice = (order) => {
    if (!order) return;
    const escapeHtml = (val) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const itemsHtml = order.items?.map(item => `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #eee;">${escapeHtml(item.name)}</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: center;">₹${escapeHtml(Number(item.price || 0).toLocaleString('en-IN'))}</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: center;">${escapeHtml(item.quantity)}</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">₹${escapeHtml((Number(item.price || 0) * Number(item.quantity || 0)).toLocaleString('en-IN'))}</td>
      </tr>
    `).join('') || '';

    const addressObj = order.shippingAddress;
    const addressStr = typeof addressObj === 'object' && addressObj
      ? `${escapeHtml(addressObj.fullName)}<br>Phone: ${escapeHtml(addressObj.mobile)}<br>${escapeHtml(addressObj.addressLine)}, ${escapeHtml(addressObj.city)}, ${escapeHtml(addressObj.state)} - ${escapeHtml(addressObj.pincode)}`
      : escapeHtml(addressObj || 'No address provided');

    const orderRef = escapeHtml(order.orderNumber || `RoBo-IND-${String(order._id || '').slice(-6).toUpperCase()}`);
    const orderDate = escapeHtml(new Date(order.createdAt).toLocaleDateString('en-IN'));
    const subtotalText = escapeHtml(Number(order.subtotal || 0).toLocaleString('en-IN'));
    const couponHtml = Number(order.couponDiscount || 0) > 0
      ? `<div style="color: #16a34a;">Coupon Discount: <strong>-₹${escapeHtml(Number(order.couponDiscount || 0).toLocaleString('en-IN'))}.00</strong></div>`
      : '';
    const extraFeesHtml = Array.isArray(order.extraFees) && order.extraFees.length > 0
      ? order.extraFees
          .map((fee) => `<div>${escapeHtml(fee.name)}: <strong>₹${escapeHtml(Number(fee.amount || 0).toLocaleString('en-IN'))}.00</strong></div>`)
          .join('')
      : '';
    const shippingHtml = Number(order.shippingCharge || 0) > 0
      ? `<div>Delivery Charges: <strong>₹${escapeHtml(Number(order.shippingCharge || 0).toLocaleString('en-IN'))}.00</strong></div>`
      : '';
    const totalText = escapeHtml(Number(order.totalAmount || 0).toLocaleString('en-IN'));

    const htmlContent = `
      <html>
        <head>
          <title>Invoice - #${orderRef}</title>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #333; margin: 40px; }
            .header { display: flex; justify-content: space-between; border-bottom: 2px solid #2563eb; padding-bottom: 20px; }
            .logo { font-size: 24px; font-weight: 800; color: #2563eb; letter-spacing: -0.5px; }
            .details { margin: 30px 0; display: flex; justify-content: space-between; font-size: 13px; line-height: 1.6; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th { background: #f8fafc; padding: 12px; font-size: 12px; text-transform: uppercase; border-bottom: 2px solid #e2e8f0; font-weight: bold; }
            .totals { margin-top: 30px; text-align: right; font-size: 13px; line-height: 1.8; }
            .footer { margin-top: 50px; text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 20px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <div class="logo">ComponentsDukan</div>
              <div style="font-size: 12px; color: #64748b;">India's trusted IoT component store</div>
            </div>
            <div style="text-align: right; font-size: 13px;">
              <h2 style="margin: 0; color: #1e293b; font-size: 20px;">INVOICE</h2>
              <div style="margin-top: 5px;">Order Ref: <strong>#${orderRef}</strong></div>
              <div>Date: ${orderDate}</div>
            </div>
          </div>
          <div class="details">
            <div>
              <strong style="font-size: 14px; color: #1e293b;">Delivery Address:</strong><br>
              <div style="margin-top: 5px; color: #475569;">${addressStr}</div>
            </div>
            <div style="text-align: right; color: #475569;">
              <strong style="font-size: 14px; color: #1e293b;">Order Information:</strong><br>
              <div style="margin-top: 5px;">Payment Status: <strong>${escapeHtml(order.paymentStatus)}</strong></div>
              <div>Payment Method: <strong>${escapeHtml(order.paymentMethod)}</strong></div>
              <div>Order Status: <strong>${escapeHtml(order.orderStatus)}</strong></div>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th style="text-align: left;">Item Description</th>
                <th style="text-align: center; width: 100px;">Price</th>
                <th style="text-align: center; width: 60px;">Qty</th>
                <th style="text-align: right; width: 120px;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
          </table>
          <div class="totals">
            <div>Subtotal: <strong>₹${subtotalText}.00</strong></div>
            ${couponHtml}
            ${shippingHtml}
            ${extraFeesHtml}
            <div style="font-size: 16px; margin-top: 10px; color: #2563eb; border-top: 1px solid #e2e8f0; padding-top: 10px;">
              Grand Total: <strong>₹${totalText}.00</strong>
            </div>
          </div>
          <div class="footer">
            Thank you for choosing ComponentsDukan for your maker & robotics projects!<br>
            If you have any questions about this invoice, please reach out to support@robo-shop.in
          </div>
        </body>
      </html>
    `;

    const printWindow = window.open('', '_blank', 'width=850,height=900');
    if (printWindow) {
      printWindow.opener = null;
      printWindow.document.open();
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        try {
          printWindow.print();
        } catch {
          // Ignore print dialog cancellation
        }
      }, 250);
      return;
    }

    // Fallback when browser popup blocker blocks window.open
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(htmlContent);
      doc.close();
      setTimeout(() => {
        try {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
        } finally {
          setTimeout(() => iframe.remove(), 1000);
        }
      }, 250);
    } else {
      iframe.remove();
    }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });

    if (password && password !== confirmPassword) {
      setMsg({ type: 'error', text: 'Passwords do not match!' });
      return;
    }

    setSaving(true);
    try {
      const payload = { fullName, email, mobile, address, avatar };
      if (password) payload.password = password;

      const { data } = await api.put('/auth/profile', payload);

      if (data.success) {
        localStorage.setItem('user_profile', JSON.stringify(data.user));
        setUser(data.user);
        setPassword('');
        setConfirmPassword('');
        setMsg({ type: 'success', text: 'Profile details updated successfully!' });
        
        // Notify header dropdown of profile update
        window.dispatchEvent(new Event('userProfileUpdate'));
      }
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Failed to update profile' });
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      alert('Avatar image size exceeds 2MB limit!');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const { data } = await api.post('/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        }
      });
      if (data.success) {
        setAvatar(data.url);
        // Automatically save avatar update to database
        const updateRes = await api.put('/auth/profile', { avatar: data.url });
        if (updateRes.data.success) {
          localStorage.setItem('user_profile', JSON.stringify(updateRes.data.user));
          setUser(updateRes.data.user);
          window.dispatchEvent(new Event('userProfileUpdate'));
        }
      }
    } catch (err) {
      alert('Avatar upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleLogout = () => {
    handleUserLogoutSession();
    window.dispatchEvent(new Event('userLogin'));
    navigate('/');
  };

  if (loadingProfile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-0 sm:py-6 px-0 sm:px-4 md:px-6 w-full">
      <div className="w-full max-w-full sm:max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row gap-0 md:gap-8 items-stretch md:items-start w-full">
          
          {/* ── RESPONSIVE SIDEBAR / NAVIGATION ── */}
          <aside className="w-full md:w-64 shrink-0 md:sticky md:top-28 md:max-h-[calc(100vh-8rem)] bg-white rounded-none sm:rounded-2xl border-x-0 border-t-0 sm:border border-gray-100 shadow-sm overflow-hidden md:overflow-y-auto p-4 sm:p-5">
            {/* User overview block */}
            <div className="flex md:flex-col items-center justify-between md:justify-center text-left md:text-center pb-3.5 md:pb-5 mb-3.5 md:mb-5 border-b border-gray-100 gap-3">
              <div className="flex items-center md:flex-col gap-3 md:gap-0">
                <div className="relative group w-14 h-14 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 text-white font-bold flex items-center justify-center text-xl sm:text-2xl shadow-md overflow-hidden shrink-0 md:mb-3">
                  {avatar ? (
                    <img src={getMediaUrl(avatar)} alt="Profile avatar" className="w-full h-full object-cover" />
                  ) : (
                    user?.fullName?.[0]?.toUpperCase() || 'U'
                  )}
                  
                  {/* Upload Hover Overlay */}
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[9px] sm:text-[10px] font-bold cursor-pointer"
                  >
                    <FiUploadCloud className="text-sm sm:text-base mb-0.5" />
                    <span>Update</span>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    ref={fileInputRef}
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </div>

                <div className="min-w-0">
                  {uploading && <p className="text-[10px] text-primary-600 animate-pulse font-bold mb-0.5">Uploading...</p>}
                  <h3 className="font-display font-black text-gray-800 text-sm sm:text-base truncate max-w-[180px] sm:max-w-full">{user?.fullName}</h3>
                  <p className="text-gray-400 text-xs truncate max-w-[180px] sm:max-w-full">{user?.email}</p>
                </div>
              </div>

              {/* Mobile Sign Out Button */}
              <button
                onClick={handleLogout}
                className="md:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-red-500 hover:bg-red-50 transition border border-red-100 shrink-0"
              >
                <FiLogOut className="text-xs" />
                <span>Logout</span>
              </button>
            </div>

            {/* Sidebar menu items - Swipeable horizontally on mobile */}
            <div className="flex md:flex-col overflow-x-auto gap-1.5 pb-1 md:pb-0 scrollbar-none">
              {TABS.map(tab => {
                const Icon = tab.icon;
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setSearchParams({ tab: tab.id })}
                    className={`flex items-center gap-2 sm:gap-3 px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition shrink-0 whitespace-nowrap md:w-full ${
                      isSelected
                        ? 'bg-primary-600 text-white shadow-md'
                        : 'text-gray-600 bg-gray-50 md:bg-transparent hover:bg-gray-100 md:hover:bg-gray-50 hover:text-primary-600'
                    }`}
                  >
                    <Icon className="text-sm sm:text-base shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}

              <button
                onClick={handleLogout}
                className="hidden md:flex w-full items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold text-red-500 hover:bg-red-50 transition mt-4 border-t border-gray-50 pt-4"
              >
                <FiLogOut className="text-base" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>

          {/* ── RIGHT PANEL CONTENT ── */}
          <main className="flex-1 w-full bg-white rounded-none sm:rounded-2xl border-x-0 border-b-0 sm:border border-gray-100 shadow-sm overflow-hidden p-4 sm:p-6 md:p-8 min-w-0">
            {msg.text && (
              <div className={`mb-5 p-3 rounded-lg text-xs font-semibold border ${
                msg.type === 'success' ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'
              }`}>
                {msg.text}
              </div>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25 }}
              >
                {/* ── TAB: PROFILE DETAILS ── */}
                {activeTab === 'profile' && (
                  <div>
                    <h2 className="font-display font-black text-xl text-gray-800 mb-6 flex items-center gap-2">
                      <FiUser className="text-primary-600" /> Account Information
                    </h2>

                    <form onSubmit={handleProfileUpdate} className="space-y-4 max-w-xl">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-gray-500 mb-1">Full Name</label>
                          <input
                            type="text"
                            value={fullName}
                            onChange={e => setFullName(e.target.value)}
                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-500 mb-1">Mobile Number</label>
                          <input
                            type="tel"
                            value={mobile}
                            onChange={e => setMobile(e.target.value)}
                            className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                            placeholder="e.g. 9876543210"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-500 mb-1">Email Address</label>
                        <input
                          type="email"
                          value={email}
                          onChange={e => setEmail(e.target.value)}
                          className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                          required
                        />
                      </div>

                      <div className="border-t border-gray-100 pt-5 mt-6">
                        <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">Change Password (optional)</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-gray-500 mb-1">New Password</label>
                            <input
                              type="password"
                              value={password}
                              onChange={e => setPassword(e.target.value)}
                              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                              placeholder="Minimum 6 characters"
                              minLength="6"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-gray-500 mb-1">Confirm New Password</label>
                            <input
                              type="password"
                              value={confirmPassword}
                              onChange={e => setConfirmPassword(e.target.value)}
                              className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                              placeholder="Re-type password"
                            />
                          </div>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={saving}
                        className="btn-primary py-2.5 px-6 font-bold shadow-md rounded-xl text-sm transition disabled:opacity-60"
                      >
                        {saving ? 'Saving Details...' : 'Save Profile Changes'}
                      </button>
                    </form>
                  </div>
                )}

                {/* ── TAB: ORDERS ── */}
                {activeTab === 'orders' && (
                  <div>
                    <h2 className="font-display font-black text-xl text-gray-800 mb-6 flex items-center gap-2">
                      <FiShoppingBag className="text-primary-600" /> My Order History
                    </h2>

                    {loadingOrders ? (
                      <div className="flex items-center justify-center py-12">
                        <div className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
                      </div>
                    ) : orders.length === 0 ? (
                      <div className="text-center py-10 bg-gray-50 rounded-2xl border border-gray-100">
                        <p className="text-sm text-gray-400 italic">You haven't placed any orders yet 🛒</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {orders.map(order => {
                          const isExpanded = expandedOrderId === order._id;
                          const addressObj = order.shippingAddress;
                          const hasTimeline = !['Cancelled', 'Returned'].includes(order.orderStatus);
                          const steps = ['Placed', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'];
                          const currentStepIdx = steps.indexOf(order.orderStatus);

                          // Calculate remaining days
                          const getRemainingDays = (estDate) => {
                            if (!estDate || order.orderStatus === 'Delivered') return 0;
                            const est = new Date(estDate);
                            const diff = est.getTime() - Date.now();
                            return Math.ceil(diff / (1000 * 60 * 60 * 24));
                          };
                          const daysLeft = getRemainingDays(order.estimatedDeliveryDate);

                          return (
                            <div key={order._id} className="border border-gray-100 rounded-2xl overflow-hidden bg-white shadow-sm transition-all duration-300 hover:shadow-md">
                              {/* Order Card Header (clickable to expand) */}
                              <div 
                                onClick={() => toggleOrderExpand(order._id)}
                                className="flex justify-between items-center flex-wrap gap-4 p-5 bg-gray-50/70 hover:bg-gray-50 border-b border-gray-100 cursor-pointer select-none"
                              >
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 sm:gap-4 flex-1">
                                  <div>
                                    <span className="text-[10px] text-gray-400 font-bold uppercase block tracking-wider mb-0.5">Order Reference</span>
                                    <span className="font-mono text-xs font-bold text-primary-600">{order.orderNumber || `RoBo-IND-${order._id.slice(-6).toUpperCase()}`}</span>
                                  </div>
                                  <div>
                                    <span className="text-[10px] text-gray-400 font-bold uppercase block tracking-wider mb-0.5">Order Date</span>
                                    <span className="text-xs text-gray-700 font-semibold">{new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                                  </div>
                                  <div>
                                    <span className="text-[10px] text-gray-400 font-bold uppercase block tracking-wider mb-0.5">Total Amount</span>
                                    <span className="text-xs font-extrabold text-[#2563eb]">₹{order.totalAmount?.toLocaleString('en-IN')}.00</span>
                                  </div>
                                  <div>
                                    <span className="text-[10px] text-gray-400 font-bold uppercase block tracking-wider mb-0.5">Est. Delivery</span>
                                    <span className="text-xs font-bold text-blue-600 block">
                                      {order.estimatedDeliveryDate ? new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN') : 'N/A'}
                                      {daysLeft > 0 && (
                                        <span className="text-[9px] font-bold text-green-600 bg-green-50 px-1 py-0.5 rounded ml-1">
                                          {daysLeft}d left
                                        </span>
                                      )}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-[10px] text-gray-400 font-bold uppercase block tracking-wider mb-0.5">Status</span>
                                    <span className={`inline-flex px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                                      order.orderStatus === 'Delivered' ? 'bg-green-50 text-green-700 border border-green-200' :
                                      order.orderStatus === 'Cancelled' ? 'bg-red-50 text-red-700 border border-red-200' :
                                      order.orderStatus === 'Returned' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                                      'bg-blue-50 text-blue-700 border border-blue-200'
                                    }`}>
                                      {order.orderStatus}
                                    </span>
                                  </div>
                                </div>
                                <div className="text-gray-400 hover:text-gray-600 pr-1">
                                  {isExpanded ? <FiChevronUp className="text-lg" /> : <FiChevronDown className="text-lg" />}
                                </div>
                              </div>

                              {/* Order Simple Summary (when collapsed) */}
                              {!isExpanded && (
                                <div className="p-4 flex items-center justify-between text-xs text-gray-500">
                                  <div className="flex gap-2 items-center">
                                    <span className="font-semibold text-gray-700">{order.items?.length || 0} Item(s)</span>
                                    <span>•</span>
                                    <span className="truncate max-w-[200px] sm:max-w-sm">
                                      {order.items?.map(i => i.name).join(', ')}
                                    </span>
                                  </div>
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); toggleOrderExpand(order._id); }}
                                    className="text-xs text-[#2563eb] font-bold hover:underline"
                                  >
                                    View Details
                                  </button>
                                </div>
                              )}

                              {/* Expanded Detailed View (Flipkart Style) */}
                              <AnimatePresence>
                                {isExpanded && (
                                  <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: 'auto' }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className="border-t border-gray-100"
                                  >
                                    <div className="p-5 space-y-6">
                                      {/* Delay alert banner */}
                                      {order.delayDays > 0 && (
                                        <div className="bg-red-50 border border-red-200 p-4 rounded-xl flex items-start gap-3">
                                          <FiAlertTriangle className="text-red-500 text-lg mt-0.5 shrink-0" />
                                          <div className="text-xs">
                                            <p className="font-bold text-red-700">⚠ Delivery Delayed</p>
                                            <p className="text-red-600 mt-0.5">
                                              <strong>Reason:</strong> {order.delayReason}. {order.delayMessage}
                                            </p>
                                            <p className="text-[10px] text-red-500 font-semibold mt-1">
                                              Delayed by {order.delayDays} days. New delivery target is {new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN')}.
                                            </p>
                                          </div>
                                        </div>
                                      )}

                                      {/* Return Rejection Reason Banner */}
                                      {order.returnRejectReason && (
                                        <div className="bg-red-50 border border-red-200 p-4 rounded-xl flex items-start gap-3">
                                          <FiXCircle className="text-red-500 text-lg mt-0.5 shrink-0" />
                                          <div className="text-xs">
                                            <p className="font-bold text-red-700">↺ Return Request Cancelled / Rejected</p>
                                            <p className="text-red-600 mt-1">
                                              <strong>Reason for cancellation:</strong> {order.returnRejectReason}
                                            </p>
                                            <p className="text-[10px] text-red-400 mt-1.5 font-medium">Your request for a refund has been rejected by the support admin.</p>
                                          </div>
                                        </div>
                                      )}

                                      {/* Return Details (Flipkart style) */}
                                      {order.orderStatus === 'Returned' && (
                                        <div className="bg-amber-50/50 border border-amber-200 p-4 rounded-xl space-y-3 text-xs">
                                          <p className="font-bold text-amber-800 flex items-center gap-1.5">
                                            <span>↺ Return & Refund Details</span>
                                            <span className="text-[10px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-bold uppercase">
                                              Requested
                                            </span>
                                          </p>
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="space-y-1">
                                              <p className="text-gray-500">Reason for Return:</p>
                                              <p className="font-bold text-gray-800 bg-white border border-gray-100 p-2 rounded-lg leading-tight">
                                                {order.returnReason || 'No reason specified'}
                                              </p>
                                            </div>
                                            {order.returnImage && (
                                              <div>
                                                <p className="text-gray-500 mb-1">Product Photo Proof:</p>
                                                <a href={getMediaUrl(order.returnImage)} target="_blank" rel="noopener noreferrer">
                                                  <img 
                                                    src={getMediaUrl(order.returnImage)} 
                                                    alt="Return Proof" 
                                                    className="w-16 h-16 object-contain bg-white rounded-lg border border-gray-200 p-1 hover:border-blue-400 transition" 
                                                  />
                                                </a>
                                              </div>
                                            )}
                                          </div>
                                          
                                          <div className="border-t border-amber-200/50 pt-2.5 space-y-1">
                                            <p className="text-gray-500">Refund Destination:</p>
                                            {order.refundMethod === 'Bank' && order.bankDetails ? (
                                              <div className="bg-white border border-gray-100 p-2.5 rounded-lg grid grid-cols-2 gap-2 text-gray-700">
                                                <div><span className="text-[10px] text-gray-400 block">Bank Name</span> <strong className="font-semibold">{order.bankDetails.bankName}</strong></div>
                                                <div><span className="text-[10px] text-gray-400 block">Account Holder</span> <strong className="font-semibold">{order.bankDetails.accountHolderName}</strong></div>
                                                <div><span className="text-[10px] text-gray-400 block">Account Number</span> <strong className="font-mono">{order.bankDetails.accountNumber}</strong></div>
                                                <div><span className="text-[10px] text-gray-400 block">IFSC Code</span> <strong className="font-mono uppercase">{order.bankDetails.ifscCode}</strong></div>
                                              </div>
                                            ) : (
                                              <p className="font-bold text-gray-800">Original Payment Method ({order.paymentMethod})</p>
                                            )}
                                          </div>
                                        </div>
                                      )}

                                      {/* Courier logistics log details */}
                                      {order.courierPartner && (
                                        <div className="bg-gray-50 border border-gray-200 p-4 rounded-xl flex items-start gap-3 text-xs">
                                          <FiTruck className="text-primary-600 text-lg mt-0.5 shrink-0" />
                                          <div className="space-y-1">
                                            <p className="font-bold text-gray-800">Logistics Information</p>
                                            <p className="text-gray-600">Courier Partner: <strong className="capitalize text-gray-800">{order.courierPartner}</strong></p>
                                            {order.trackingNumber && (
                                              <p className="text-gray-600">
                                                Tracking Number:{' '}
                                                <strong className="font-mono text-gray-800">
                                                  {order.courierId?.trackingUrl ? (
                                                    <a href={`${order.courierId.trackingUrl}${order.trackingNumber}`} target="_blank" rel="noopener noreferrer" className="text-primary-600 hover:underline">
                                                      {order.trackingNumber}
                                                    </a>
                                                  ) : (
                                                    order.trackingNumber
                                                  )}
                                                </strong>
                                              </p>
                                            )}
                                          </div>
                                        </div>
                                      )}
                                      
                                      {/* ── TRACKING TIMELINE ── */}
                                      <div className="bg-gray-50/50 rounded-xl p-4 border border-gray-100">
                                        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Order Status Timeline</h4>
                                        {hasTimeline ? (
                                          <div className="relative flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 sm:gap-2 px-2 pt-2">
                                            {/* Progress Line */}
                                            <div className="absolute top-[10px] left-5 sm:left-[10%] right-5 sm:right-[10%] h-0.5 bg-gray-200 -z-0 hidden sm:block" />
                                            <div 
                                              className="absolute top-[10px] left-[10%] h-0.5 bg-[#388E3C] transition-all duration-500 -z-0 hidden sm:block" 
                                              style={{ width: `${(currentStepIdx / (steps.length - 1)) * 80}%` }}
                                            />

                                            {steps.map((stepName, sIdx) => {
                                              const isDone = sIdx <= currentStepIdx;
                                              const isCurrent = sIdx === currentStepIdx;
                                              return (
                                                <div key={stepName} className="flex sm:flex-col items-center sm:text-center gap-3 sm:gap-1.5 flex-1 relative z-10 w-full sm:w-auto">
                                                  <div className={`w-5 h-5 rounded-full flex items-center justify-center border-2 text-[10px] font-bold ${
                                                    isDone 
                                                      ? 'bg-[#388E3C] border-[#388E3C] text-white' 
                                                      : 'bg-white border-gray-300 text-gray-400'
                                                  } ${isCurrent ? 'ring-4 ring-green-100' : ''}`}>
                                                    {isDone ? '✓' : sIdx + 1}
                                                  </div>
                                                  <span className={`text-[11px] font-bold ${isDone ? 'text-gray-800' : 'text-gray-400'} ${isCurrent ? 'text-[#388E3C]' : ''}`}>
                                                    {stepName}
                                                  </span>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        ) : (
                                          <div className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold border ${
                                            order.orderStatus === 'Cancelled' ? 'bg-red-50 border-red-100 text-red-700' : 'bg-amber-50 border-amber-100 text-amber-700'
                                          }`}>
                                            {order.orderStatus === 'Cancelled' ? (
                                              <>✕ This order has been Cancelled.</>
                                            ) : (
                                              <>↺ This order has been Returned.</>
                                            )}
                                          </div>
                                        )}
                                      </div>

                                      {/* ── PRODUCTS GRID (Flipkart Style) ── */}
                                      <div>
                                        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Items Ordered</h4>
                                        <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl overflow-hidden bg-white">
                                          {order.items?.map((item, idx) => (
                                            <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 hover:bg-gray-50/40">
                                              <div className="flex items-center gap-4">
                                                <img 
                                                  src={getMediaUrl(item.image) || '/favicon.svg'} 
                                                  alt={item.name} 
                                                  className="w-14 h-14 object-contain bg-gray-50 rounded-lg border border-gray-100 p-1 shrink-0" 
                                                  onError={(e) => { e.target.src = '/favicon.svg'; }}
                                                />
                                                <div className="min-w-0">
                                                  <h5 className="text-sm font-bold text-gray-800 leading-tight mb-1 truncate max-w-xs sm:max-w-md">{item.name}</h5>
                                                  <p className="text-xs text-gray-400 font-medium">Quantity: {item.quantity}</p>
                                                </div>
                                              </div>
                                              <div className="flex items-baseline sm:flex-col items-end gap-2 sm:gap-0.5 justify-between">
                                                <span className="text-xs text-gray-400 sm:text-right">Unit Price: ₹{item.price.toLocaleString('en-IN')}</span>
                                                <span className="text-sm font-extrabold text-gray-800 sm:text-right">₹{(item.price * item.quantity).toLocaleString('en-IN')}.00</span>
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      </div>

                                      {/* ── SHIPPING & BILLING DETAILS ── */}
                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                        {/* Shipping Address */}
                                        <div className="border border-gray-100 rounded-xl p-4 bg-gray-50/30">
                                          <h5 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Delivery Address</h5>
                                          {typeof addressObj === 'object' && addressObj ? (
                                            <div className="text-xs text-gray-600 space-y-1.5 font-medium">
                                              <p className="text-sm font-bold text-gray-800">{addressObj.fullName}</p>
                                              <p className="flex items-center gap-1.5">📞 Phone: <span className="text-gray-800 font-semibold">{addressObj.mobile}</span></p>
                                              <p className="leading-relaxed">{addressObj.addressLine}</p>
                                              <p>{addressObj.city}, {addressObj.state} - <span className="font-bold text-gray-800">{addressObj.pincode}</span></p>
                                            </div>
                                          ) : (
                                            <p className="text-xs text-gray-600 leading-relaxed font-medium">{addressObj || 'No address provided'}</p>
                                          )}
                                        </div>

                                        {/* Billing Breakdown */}
                                        <div className="border border-gray-100 rounded-xl p-4 bg-gray-50/30 flex flex-col">
                                          <h5 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Payment details</h5>
                                          <div className="text-xs text-gray-600 space-y-2 font-medium flex-1">
                                            <div className="flex justify-between">
                                              <span>Items Subtotal</span>
                                              <span className="text-gray-800">₹{order.subtotal?.toLocaleString('en-IN')}.00</span>
                                            </div>
                                            {order.couponDiscount > 0 && (
                                              <div className="flex justify-between text-emerald-600">
                                                <span>Coupon Discount</span>
                                                <span>−₹{order.couponDiscount?.toLocaleString('en-IN')}.00</span>
                                              </div>
                                            )}
                                            {Number(order.shippingCharge || 0) > 0 && (
                                              <div className="flex justify-between">
                                                <span>Delivery Charges</span>
                                                <span className="text-gray-800">₹{Number(order.shippingCharge).toLocaleString('en-IN')}.00</span>
                                              </div>
                                            )}
                                            {Array.isArray(order.extraFees) && order.extraFees.map((fee, idx) => (
                                              <div key={fee._id || `${fee.name}-${idx}`} className="flex justify-between">
                                                <span>{fee.name}</span>
                                                <span className="text-gray-800">₹{Number(fee.amount || 0).toLocaleString('en-IN')}.00</span>
                                              </div>
                                            ))}
                                            <div className="border-t border-dashed border-gray-200 pt-2 flex justify-between font-extrabold text-sm text-[#2563eb] mt-1.5">
                                              <span>Grand Total</span>
                                              <span>₹{order.totalAmount?.toLocaleString('en-IN')}.00</span>
                                            </div>
                                            <div className="text-[10px] text-gray-400 pt-2 border-t border-gray-100 mt-2 flex items-center justify-between">
                                              <span>Method: <strong>{order.paymentMethod}</strong></span>
                                              <span>Status: <strong>{order.paymentStatus}</strong></span>
                                            </div>
                                          </div>
                                        </div>
                                      </div>

                                      {/* ── ACTION BUTTONS ── */}
                                      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 pt-3 border-t border-gray-100 justify-end w-full">
                                        <button
                                          onClick={() => setViewingInvoiceOrder(order)}
                                          className="w-full sm:w-auto flex items-center justify-center gap-2 text-xs font-bold text-[#2563eb] border border-[#2563eb]/30 bg-blue-50/50 px-4 py-2.5 rounded-lg hover:bg-blue-100/50 transition"
                                        >
                                          <FiFileText className="text-sm" /> View Invoice
                                        </button>

                                        {['Placed', 'Confirmed'].includes(order.orderStatus) && (
                                          <button
                                            onClick={() => handleCancelOrder(order._id)}
                                            className="w-full sm:w-auto flex items-center justify-center gap-2 text-xs font-bold text-red-600 border border-red-100 bg-red-50/30 px-4 py-2.5 rounded-lg hover:bg-red-50 transition"
                                          >
                                            ✕ Cancel Order
                                          </button>
                                        )}

                                        {order.orderStatus === 'Delivered' && !order.returnRejectReason && (
                                          <button
                                            onClick={() => triggerReturnFlow(order._id)}
                                            className="w-full sm:w-auto flex items-center justify-center gap-2 text-xs font-bold text-amber-600 border border-amber-100 bg-amber-50/30 px-4 py-2.5 rounded-lg hover:bg-amber-50 transition"
                                          >
                                            ↺ Return Order
                                          </button>
                                        )}
                                      </div>

                                    </div>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* ── TAB: RETURNS & REFUNDS ── */}
                {activeTab === 'returns' && (
                  <div>
                    <h2 className="font-display font-black text-xl text-gray-800 mb-6 flex items-center gap-2">
                      <FiRotateCcw className="text-primary-600" /> Returns & Refunds History
                    </h2>

                    {loadingOrders ? (
                      <div className="flex items-center justify-center py-12">
                        <div className="w-8 h-8 border-2 border-primary-200 border-t-primary-600 rounded-full animate-spin" />
                      </div>
                    ) : orders.filter(o => o.orderStatus === 'Returned' || o.paymentStatus === 'Refunded').length === 0 ? (
                      <div className="text-center py-10 bg-gray-50 rounded-2xl border border-gray-100">
                        <p className="text-sm text-gray-400 italic">No returned or refunded items found 📦</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {orders
                          .filter(o => o.orderStatus === 'Returned' || o.paymentStatus === 'Refunded')
                          .map(order => {
                            const isExpanded = expandedOrderId === order._id;
                            const addressObj = order.shippingAddress;

                            return (
                              <div key={order._id} className="border border-gray-100 rounded-2xl overflow-hidden bg-white shadow-sm transition-all duration-300 hover:shadow-md">
                                {/* Order Card Header */}
                                <div 
                                  onClick={() => toggleOrderExpand(order._id)}
                                  className="flex justify-between items-center flex-wrap gap-4 p-5 bg-gray-50/70 hover:bg-gray-50 border-b border-gray-100 cursor-pointer select-none"
                                >
                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 flex-1">
                                    <div>
                                      <span className="text-[10px] text-gray-400 font-bold uppercase block tracking-wider mb-0.5">Order Reference</span>
                                      <span className="font-mono text-xs font-bold text-gray-700">#{order._id.slice(-8).toUpperCase()}</span>
                                    </div>
                                    <div>
                                      <span className="text-[10px] text-gray-400 font-bold uppercase block tracking-wider mb-0.5">Order Date</span>
                                      <span className="text-xs text-gray-700 font-semibold">{new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                                    </div>
                                    <div>
                                      <span className="text-[10px] text-gray-400 font-bold uppercase block tracking-wider mb-0.5">Refund Amount</span>
                                      <span className="text-xs font-extrabold text-green-600">₹{order.totalAmount?.toLocaleString('en-IN')}.00</span>
                                    </div>
                                    <div>
                                      <span className="text-[10px] text-gray-400 font-bold uppercase block tracking-wider mb-0.5">Status</span>
                                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                                        order.paymentStatus === 'Refunded'
                                          ? 'bg-green-50 text-green-700 border border-green-200'
                                          : 'bg-amber-50 text-amber-700 border border-amber-200'
                                      }`}>
                                        {order.paymentStatus === 'Refunded' ? 'Refunded' : 'Returned'}
                                      </span>
                                    </div>
                                  </div>
                                  <div className="text-gray-400 hover:text-gray-600 pr-1">
                                    {isExpanded ? <FiChevronUp className="text-lg" /> : <FiChevronDown className="text-lg" />}
                                  </div>
                                </div>

                                {/* Order Simple Summary */}
                                {!isExpanded && (
                                  <div className="p-4 flex items-center justify-between text-xs text-gray-500">
                                    <div className="flex gap-2 items-center">
                                      <span className="font-semibold text-gray-700">{order.items?.length || 0} Item(s)</span>
                                      <span>•</span>
                                      <span className="truncate max-w-[200px] sm:max-w-sm">
                                        {order.items?.map(i => i.name).join(', ')}
                                      </span>
                                    </div>
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); toggleOrderExpand(order._id); }}
                                      className="text-xs text-[#2563eb] font-bold hover:underline"
                                    >
                                      View Details
                                    </button>
                                  </div>
                                )}

                                {/* Expanded View */}
                                <AnimatePresence>
                                  {isExpanded && (
                                    <motion.div
                                      initial={{ opacity: 0, height: 0 }}
                                      animate={{ opacity: 1, height: 'auto' }}
                                      exit={{ opacity: 0, height: 0 }}
                                      className="border-t border-gray-100"
                                    >
                                      <div className="p-5 space-y-6">
                                        {/* Status banner */}
                                        <div className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-semibold border ${
                                          order.paymentStatus === 'Refunded'
                                            ? 'bg-green-50 border-green-100 text-green-700'
                                            : 'bg-amber-50 border-amber-100 text-amber-700'
                                        }`}>
                                          {order.paymentStatus === 'Refunded' ? (
                                            <>✓ Refund of ₹{order.totalAmount} has been processed successfully.</>
                                          ) : (
                                            <>↺ Product has been returned. Refund is under process.</>
                                          )}
                                        </div>

                                        {/* Items list */}
                                        <div>
                                          <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Returned Items</h4>
                                          <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl overflow-hidden bg-white">
                                            {order.items?.map((item, idx) => (
                                              <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 hover:bg-gray-50/40">
                                                <div className="flex items-center gap-4">
                                                  <img 
                                                    src={getMediaUrl(item.image) || '/favicon.svg'} 
                                                    alt={item.name} 
                                                    className="w-14 h-14 object-contain bg-gray-50 rounded-lg border border-gray-100 p-1 shrink-0" 
                                                    onError={(e) => { e.target.src = '/favicon.svg'; }}
                                                  />
                                                  <div className="min-w-0">
                                                    <h5 className="text-sm font-bold text-gray-800 leading-tight mb-1 truncate max-w-xs sm:max-w-md">{item.name}</h5>
                                                    <p className="text-xs text-gray-400 font-medium">Quantity: {item.quantity}</p>
                                                  </div>
                                                </div>
                                                <div className="flex items-baseline sm:flex-col items-end gap-2 sm:gap-0.5 justify-between">
                                                  <span className="text-xs text-gray-400 sm:text-right">Unit Price: ₹{item.price.toLocaleString('en-IN')}</span>
                                                  <span className="text-sm font-extrabold text-gray-800 sm:text-right">₹{(item.price * item.quantity).toLocaleString('en-IN')}.00</span>
                                                </div>
                                              </div>
                                            ))}
                                          </div>
                                        </div>

                                        {/* Actions */}
                                        <div className="flex justify-end pt-2 border-t border-gray-100">
                                          <button
                                            onClick={() => setViewingInvoiceOrder(order)}
                                            className="flex items-center gap-2 text-xs font-bold text-[#2563eb] border border-[#2563eb]/30 bg-blue-50/50 px-4 py-2.5 rounded-lg hover:bg-blue-100/50 transition"
                                          >
                                            <FiFileText className="text-sm" /> View Invoice
                                          </button>
                                        </div>
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </div>
                )}

                {/* ── TAB: ADDRESS DETAILS ── */}
                {activeTab === 'address' && (
                  <div>
                    <div className="flex justify-between items-center mb-6">
                      <h2 className="font-display font-black text-xl text-gray-800 flex items-center gap-2">
                        <FiMapPin className="text-primary-600" /> Manage Shipping Addresses
                      </h2>
                      {!showAddForm && editingIdx === null && (
                        <button
                          onClick={() => setShowAddForm(true)}
                          className="flex items-center gap-1.5 bg-[#2563eb] hover:bg-blue-700 text-white text-xs font-bold px-4 py-2 rounded-lg transition"
                        >
                          <FiPlus className="text-sm" /> Add New Address
                        </button>
                      )}
                    </div>

                    {/* Edit form for existing address */}
                    {editingIdx !== null && (
                      <div className="border border-[#2563eb] rounded-xl p-5 bg-blue-50/10 mb-6">
                        <h4 className="text-sm font-bold text-gray-700 mb-4 flex items-center gap-2">
                          <FiEdit2 className="text-[#2563eb]" /> Edit Address Details
                        </h4>
                        <AddressForm
                          initial={addresses[editingIdx]}
                          onSave={handleSaveAddress}
                          onCancel={() => setEditingIdx(null)}
                        />
                      </div>
                    )}

                    {/* Add new address form */}
                    {showAddForm && editingIdx === null && (
                      <div className="border border-[#2563eb] rounded-xl p-5 bg-blue-50/10 mb-6">
                        <h4 className="text-sm font-bold text-gray-700 mb-4 flex items-center gap-2">
                          <FiPlus className="text-[#2563eb]" /> Add New Address
                        </h4>
                        <AddressForm
                          onSave={handleSaveAddress}
                          onCancel={() => setShowAddForm(false)}
                        />
                      </div>
                    )}

                    {/* Addresses list */}
                    {!showAddForm && editingIdx === null && (
                      <>
                        {addresses.length === 0 ? (
                          <div className="text-center py-10 bg-gray-50 rounded-2xl border border-gray-100">
                            <p className="text-sm text-gray-400 italic">No saved addresses found. Add one to get started!</p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            {addresses.map((addr, idx) => (
                              <AddressCard
                                key={idx}
                                address={addr}
                                onEdit={() => setEditingIdx(idx)}
                                onDelete={() => handleDeleteAddress(idx)}
                              />
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </main>

        </div>
      </div>

      {/* ── FLIPKART STYLE RETURN MODAL ── */}
      <AnimatePresence>
        {showReturnModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-gray-100 max-h-[90vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="px-6 py-4 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h3 className="font-display font-black text-gray-800 text-sm">Request Product Return</h3>
                  <p className="text-[10px] text-gray-400 font-bold uppercase mt-0.5">Order ID: #{returningOrderId?.slice(-6).toUpperCase()}</p>
                </div>
                <button
                  onClick={() => setShowReturnModal(false)}
                  className="text-gray-400 hover:text-gray-600 font-bold text-sm"
                >
                  ✕
                </button>
              </div>

              {/* Modal Body */}
              <form onSubmit={submitReturnRequest} className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
                
                {/* 1. Reason Selection */}
                <div>
                  <label className="block font-bold text-gray-700 mb-1.5">Reason for Return *</label>
                  <select
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    required
                    className="w-full text-xs px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:border-blue-500 font-medium"
                  >
                    <option value="">-- Select a reason --</option>
                    <option value="Item is physically damaged / broken">Item is physically damaged / broken</option>
                    <option value="Missing accessories / parts">Missing accessories / parts</option>
                    <option value="Received completely wrong item">Received completely wrong item</option>
                    <option value="Defective / product not working">Defective / product not working</option>
                    <option value="Item does not match descriptions / images">Item does not match descriptions / images</option>
                    <option value="Quality was not as expected">Quality was not as expected</option>
                  </select>
                </div>

                {/* 2. Mandatory Image Upload */}
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Upload Product Image (Mandatory) *</label>
                  <p className="text-[10px] text-gray-400 mb-2">Please upload a clear photo of the product showing its current condition to verify your claim.</p>
                  
                  <div className="flex items-center gap-3">
                    <label className="flex flex-col items-center justify-center w-24 h-24 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-blue-400 transition bg-gray-50/50 shrink-0">
                      <FiUploadCloud className="text-gray-400 text-lg mb-1" />
                      <span className="text-[9px] text-gray-400 font-bold">Choose File</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleReturnImageUpload}
                        className="hidden"
                      />
                    </label>

                    {/* Image Preview / Loader */}
                    {uploadingReturnImg ? (
                      <div className="w-24 h-24 rounded-xl border border-gray-100 flex items-center justify-center bg-gray-50">
                        <div className="w-5 h-5 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
                      </div>
                    ) : returnImage ? (
                      <div className="relative w-24 h-24 rounded-xl border border-gray-200 overflow-hidden bg-white p-1">
                        <img src={getMediaUrl(returnImage)} alt="Preview" className="w-full h-full object-contain" />
                        <button
                          type="button"
                          onClick={() => setReturnImage('')}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center hover:bg-red-600 shadow-md"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <div className="text-[10px] text-red-500 font-semibold italic">
                        ⚠️ No file selected
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Refund Mode Select */}
                <div>
                  <label className="block font-bold text-gray-700 mb-2">Refund Destination Option *</label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className={`border rounded-xl p-3 flex flex-col gap-1 cursor-pointer select-none transition ${
                      refundMethod === 'Original' ? 'border-blue-500 bg-blue-50/20' : 'border-gray-200 bg-white hover:bg-gray-50'
                    }`}>
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="refundMethod"
                          checked={refundMethod === 'Original'}
                          onChange={() => setRefundMethod('Original')}
                          className="text-blue-600 focus:ring-blue-500"
                        />
                        <span className="font-bold text-gray-800">Original Payment</span>
                      </div>
                      <span className="text-[10px] text-gray-400 pl-5">Refund back to original source</span>
                    </label>

                    <label className={`border rounded-xl p-3 flex flex-col gap-1 cursor-pointer select-none transition ${
                      refundMethod === 'Bank' ? 'border-blue-500 bg-blue-50/20' : 'border-gray-200 bg-white hover:bg-gray-50'
                    }`}>
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="refundMethod"
                          checked={refundMethod === 'Bank'}
                          onChange={() => setRefundMethod('Bank')}
                          className="text-blue-600 focus:ring-blue-500"
                        />
                        <span className="font-bold text-gray-800">Bank Transfer</span>
                      </div>
                      <span className="text-[10px] text-gray-400 pl-5">Transfer directly to bank account</span>
                    </label>
                  </div>
                </div>

                {/* 4. Bank Transfer Details Form */}
                {refundMethod === 'Bank' && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="border border-blue-100 rounded-xl p-4 bg-blue-50/10 space-y-3"
                  >
                    <p className="font-bold text-blue-800 text-[11px]">Enter Bank Account Credentials</p>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] font-semibold text-gray-500 mb-1">Account Holder Name *</label>
                        <input
                          type="text"
                          value={bankDetails.accountHolderName}
                          onChange={(e) => setBankDetails({ ...bankDetails, accountHolderName: e.target.value })}
                          required={refundMethod === 'Bank'}
                          placeholder="e.g. Rahul Kumar"
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 font-medium"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-gray-500 mb-1">Bank Name *</label>
                        <input
                          type="text"
                          value={bankDetails.bankName}
                          onChange={(e) => setBankDetails({ ...bankDetails, bankName: e.target.value })}
                          required={refundMethod === 'Bank'}
                          placeholder="e.g. HDFC Bank"
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 font-medium"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-gray-500 mb-1">Account Number *</label>
                        <input
                          type="text"
                          value={bankDetails.accountNumber}
                          onChange={(e) => setBankDetails({ ...bankDetails, accountNumber: e.target.value.replace(/\D/g, '') })}
                          required={refundMethod === 'Bank'}
                          placeholder="Account Number"
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 font-medium"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-gray-500 mb-1">IFSC Code *</label>
                        <input
                          type="text"
                          value={bankDetails.ifscCode}
                          onChange={(e) => setBankDetails({ ...bankDetails, ifscCode: e.target.value.toUpperCase().slice(0, 11) })}
                          required={refundMethod === 'Bank'}
                          placeholder="e.g. HDFC0001234"
                          className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:border-blue-500 font-medium uppercase"
                        />
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* Modal Action Buttons */}
                <div className="flex gap-3 justify-end pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowReturnModal(false)}
                    className="px-5 py-2.5 border border-gray-200 rounded-xl text-gray-600 font-bold hover:bg-gray-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReturn || uploadingReturnImg || !returnImage}
                    className="px-7 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition disabled:opacity-50 flex items-center gap-2"
                  >
                    {submittingReturn ? (
                      <>
                        <FiLoader className="animate-spin text-sm" /> Registering...
                      </>
                    ) : (
                      'Request Return'
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* ── INVOICE VIEW MODAL ── */}
      <AnimatePresence>
        {viewingInvoiceOrder && (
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
                    Order Invoice <span className="text-xs font-mono text-[#2563eb]">#{viewingInvoiceOrder.orderNumber || `RoBo-IND-${viewingInvoiceOrder._id.slice(-6).toUpperCase()}`}</span>
                  </h3>
                </div>
                <button
                  onClick={() => setViewingInvoiceOrder(null)}
                  className="w-8 h-8 rounded-full bg-white text-gray-400 hover:text-red-500 hover:bg-red-50 flex items-center justify-center transition border border-gray-200 shadow-sm"
                >
                  <FiX className="text-base" />
                </button>
              </div>

              {/* Scrollable Printable Bill Content */}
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
                    <p className="text-[11px] text-gray-400">Email: support@robo-shop.in | GSTIN: 29AAAAA0000A1Z5</p>
                  </div>
                  <div className="text-left sm:text-right bg-blue-50/60 p-3 rounded-xl border border-blue-100 min-w-[180px]">
                    <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest block">Tax Invoice</span>
                    <p className="font-mono text-sm font-bold text-gray-800 mt-0.5">#{viewingInvoiceOrder.orderNumber || `RoBo-IND-${viewingInvoiceOrder._id.slice(-6).toUpperCase()}`}</p>
                    <p className="text-xs text-gray-500">Date: {new Date(viewingInvoiceOrder.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  </div>
                </div>

                {/* Customer & Order Metadata */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Billed & Shipped To</span>
                    {typeof viewingInvoiceOrder.shippingAddress === 'object' && viewingInvoiceOrder.shippingAddress ? (
                      <div className="space-y-1 font-medium text-gray-700">
                        <p className="font-bold text-gray-900 text-sm">{viewingInvoiceOrder.shippingAddress.fullName}</p>
                        <p>📞 {viewingInvoiceOrder.shippingAddress.mobile}</p>
                        <p className="leading-relaxed">{viewingInvoiceOrder.shippingAddress.addressLine}</p>
                        <p>{viewingInvoiceOrder.shippingAddress.city}, {viewingInvoiceOrder.shippingAddress.state} - <strong>{viewingInvoiceOrder.shippingAddress.pincode}</strong></p>
                      </div>
                    ) : (
                      <p className="font-medium text-gray-700">{viewingInvoiceOrder.shippingAddress || 'No address provided'}</p>
                    )}
                  </div>

                  <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-2 font-medium">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Payment & Order Details</span>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Payment Status:</span>
                      <span className="font-bold text-gray-800">{viewingInvoiceOrder.paymentStatus}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Payment Method:</span>
                      <span className="font-bold text-gray-800">{viewingInvoiceOrder.paymentMethod}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Order Status:</span>
                      <span className="font-bold text-blue-600">{viewingInvoiceOrder.orderStatus}</span>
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
                        {viewingInvoiceOrder.items?.map((item, idx) => (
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
                      <span className="font-semibold text-gray-800">₹{viewingInvoiceOrder.subtotal?.toLocaleString('en-IN')}.00</span>
                    </div>
                    {viewingInvoiceOrder.couponDiscount > 0 && (
                      <div className="flex justify-between text-emerald-600 font-semibold">
                        <span>Coupon Discount</span>
                        <span>−₹{viewingInvoiceOrder.couponDiscount?.toLocaleString('en-IN')}.00</span>
                      </div>
                    )}
                    {Number(viewingInvoiceOrder.shippingCharge || 0) > 0 && (
                      <div className="flex justify-between text-gray-600">
                        <span>Delivery Charge</span>
                        <span className="font-semibold text-gray-800">
                          ₹{Number(viewingInvoiceOrder.shippingCharge).toLocaleString('en-IN')}.00
                        </span>
                      </div>
                    )}
                    {Array.isArray(viewingInvoiceOrder.extraFees) && viewingInvoiceOrder.extraFees.map((fee, idx) => (
                      <div key={fee._id || `${fee.name}-${idx}`} className="flex justify-between text-gray-600">
                        <span>{fee.name}</span>
                        <span className="font-semibold text-gray-800">₹{Number(fee.amount || 0).toLocaleString('en-IN')}.00</span>
                      </div>
                    ))}
                    <div className="border-t border-gray-200 pt-2 flex justify-between text-sm font-black text-[#2563eb]">
                      <span>Grand Total</span>
                      <span>₹{viewingInvoiceOrder.totalAmount?.toLocaleString('en-IN')}.00</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Modal Bottom Footer with Download / Print Button */}
              <div className="flex items-center justify-between p-4 px-6 border-t border-gray-100 bg-gray-50/80">
                <button
                  onClick={() => setViewingInvoiceOrder(null)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-100 transition"
                >
                  Close
                </button>
                
                <button
                  onClick={() => downloadInvoice(viewingInvoiceOrder)}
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

/* ───────────────────────────────────────────
   ADDRESS FORM (Profile version)
─────────────────────────────────────────── */
function AddressForm({ initial = {}, onSave, onCancel }) {
  const [form, setForm] = useState({
    name: initial.name || '',
    phone: initial.phone || '',
    altPhone: initial.altPhone || '',
    flat: initial.flat || '',
    area: initial.area || '',
    landmark: initial.landmark || '',
    pincode: initial.pincode || '',
    city: initial.city || '',
    state: initial.state || '',
    type: initial.type || 'Home',
  });
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState('');
  const [errors, setErrors] = useState({});

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const fetchLocation = () => {
    if (!navigator.geolocation) {
      setLocError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setLocError('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`,
            { headers: { 'Accept-Language': 'en' } }
          );
          const data = await res.json();
          const addr = data.address || {};
          setForm(f => ({
            ...f,
            area: [
              addr.road,
              addr.suburb || addr.neighbourhood || addr.quarter,
              addr.village || addr.town || addr.city_district
            ].filter(Boolean).join(', '),
            city: addr.city || addr.town || addr.county || '',
            state: addr.state || '',
            pincode: addr.postcode || '',
            landmark: addr.amenity || addr.building || '',
          }));
        } catch {
          setLocError('Could not fetch address. Please fill manually.');
        } finally {
          setLocating(false);
        }
      },
      (err) => {
        setLocating(false);
        if (err.code === 1) setLocError('Location access denied. Please allow location or fill manually.');
        else setLocError('Unable to get your location. Please fill manually.');
      },
      { timeout: 10000 }
    );
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!form.phone.trim() || !/^\d{10}$/.test(form.phone)) e.phone = 'Enter valid 10-digit mobile';
    if (!form.flat.trim()) e.flat = 'Flat/House/Building name is required';
    if (!form.area.trim()) e.area = 'Area / Locality is required';
    if (!form.pincode.trim() || !/^\d{6}$/.test(form.pincode)) e.pincode = 'Enter valid 6-digit pincode';
    if (!form.city.trim()) e.city = 'City is required';
    if (!form.state.trim()) e.state = 'State is required';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = () => {
    if (validate()) onSave(form);
  };

  return (
    <div className="space-y-4">
      {/* Use Current Location */}
      <div className="border border-dashed border-[#2563eb] rounded-lg p-4 bg-blue-50/50">
        <p className="text-sm font-semibold text-gray-700 mb-1">
          📍 Geolocation autofill
        </p>
        <p className="text-xs text-gray-500 mb-3">
          Use your current location to auto-fill the address fields.
        </p>
        <button
          onClick={fetchLocation}
          disabled={locating}
          className="flex items-center gap-2 bg-[#2563eb] hover:bg-blue-700 disabled:bg-blue-300 text-white text-xs font-bold px-5 py-2.5 rounded-lg transition"
        >
          {locating ? (
            <>
              <FiLoader className="animate-spin text-sm" /> Detecting location...
            </>
          ) : (
            <>
              <FiNavigation className="text-sm" /> Use Current Location
            </>
          )}
        </button>
        {locError && (
          <p className="text-xs text-red-500 font-medium mt-2 flex items-center gap-1">
            ⚠️ {locError}
          </p>
        )}
      </div>

      {/* Personal Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Full Name *</label>
          <input
            value={form.name}
            onChange={e => set('name', e.target.value)}
            placeholder="Recipient's Name"
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#2563eb] ${errors.name ? 'border-red-400' : 'border-gray-300'}`}
          />
          {errors.name && <p className="text-xs text-red-500 mt-0.5">{errors.name}</p>}
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Mobile Number *</label>
          <input
            value={form.phone}
            onChange={e => set('phone', e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="10-digit mobile"
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#2563eb] ${errors.phone ? 'border-red-400' : 'border-gray-300'}`}
          />
          {errors.phone && <p className="text-xs text-red-500 mt-0.5">{errors.phone}</p>}
        </div>
      </div>

      {/* Address Details */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Pincode *</label>
          <input
            value={form.pincode}
            onChange={e => set('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="6-digit pincode"
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#2563eb] ${errors.pincode ? 'border-red-400' : 'border-gray-300'}`}
          />
          {errors.pincode && <p className="text-xs text-red-500 mt-0.5">{errors.pincode}</p>}
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">City *</label>
          <input
            value={form.city}
            onChange={e => set('city', e.target.value)}
            placeholder="City/Town"
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#2563eb] ${errors.city ? 'border-red-400' : 'border-gray-300'}`}
          />
          {errors.city && <p className="text-xs text-red-500 mt-0.5">{errors.city}</p>}
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">State *</label>
          <input
            value={form.state}
            onChange={e => set('state', e.target.value)}
            placeholder="State"
            className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#2563eb] ${errors.state ? 'border-red-400' : 'border-gray-300'}`}
          />
          {errors.state && <p className="text-xs text-red-500 mt-0.5">{errors.state}</p>}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">Flat / House No. / Building *</label>
        <input
          value={form.flat}
          onChange={e => set('flat', e.target.value)}
          placeholder="Flat or House details"
          className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#2563eb] ${errors.flat ? 'border-red-400' : 'border-gray-300'}`}
        />
        {errors.flat && <p className="text-xs text-red-500 mt-0.5">{errors.flat}</p>}
      </div>

      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">Area / Locality *</label>
        <input
          value={form.area}
          onChange={e => set('area', e.target.value)}
          placeholder="Area details"
          className={`w-full text-sm px-3 py-2.5 border rounded-lg focus:outline-none focus:border-[#2563eb] ${errors.area ? 'border-red-400' : 'border-gray-300'}`}
        />
        {errors.area && <p className="text-xs text-red-500 mt-0.5">{errors.area}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Landmark (Optional)</label>
          <input
            value={form.landmark}
            onChange={e => set('landmark', e.target.value)}
            placeholder="Nearby landmark"
            className="w-full text-sm px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-[#2563eb]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Alternate Phone (Optional)</label>
          <input
            value={form.altPhone}
            onChange={e => set('altPhone', e.target.value.replace(/\D/g, '').slice(0, 10))}
            placeholder="Alternate mobile"
            className="w-full text-sm px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-[#2563eb]"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-2">Type of Address</label>
        <div className="flex gap-3">
          {['Home', 'Work', 'Other'].map(t => (
            <button
              key={t}
              onClick={() => set('type', t)}
              className={`flex items-center gap-1.5 text-xs font-semibold px-4 py-2 border rounded-lg transition ${
                form.type === t
                  ? 'border-[#2563eb] text-[#2563eb] bg-blue-50'
                  : 'border-gray-300 text-gray-600 hover:border-gray-400'
              }`}
            >
              {t === 'Home' ? <FiHome className="text-sm" /> : t === 'Work' ? <FiBriefcase className="text-sm" /> : <FiMoreHorizontal className="text-sm" />}
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-3 pt-2">
        <button
          onClick={handleSave}
          className="bg-primary-600 hover:bg-primary-700 text-white font-bold text-sm px-8 py-3 rounded-lg transition uppercase tracking-wide"
        >
          Save Address
        </button>
        {onCancel && (
          <button
            onClick={onCancel}
            className="text-sm font-semibold text-gray-500 hover:text-gray-700 px-4 py-3 border border-gray-300 rounded-lg transition"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────────────────────────
   ADDRESS CARD (Profile version)
─────────────────────────────────────────── */
function AddressCard({ address, onEdit, onDelete }) {
  const TypeIcon = address.type === 'Work' ? FiBriefcase : FiHome;
  return (
    <div className="border border-gray-200 rounded-xl p-4 bg-white shadow-sm hover:shadow transition">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-sm font-bold text-gray-800">{address.name}</span>
            <span className="text-xs text-gray-500">{address.phone}</span>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 border border-gray-300 rounded-lg text-gray-500 uppercase">
              <TypeIcon className="text-[10px]" /> {address.type}
            </span>
          </div>
          <p className="text-sm text-gray-600 leading-relaxed">
            {address.flat}, {address.area}
            {address.landmark ? `, ${address.landmark}` : ''}
            <br />
            {address.city}, {address.state} — <span className="font-semibold">{address.pincode}</span>
          </p>
          {address.altPhone && (
            <p className="text-xs text-gray-400 mt-1">Alt: {address.altPhone}</p>
          )}
        </div>
        <div className="shrink-0 flex items-center gap-3">
          <button
            onClick={onEdit}
            className="flex items-center gap-1 text-xs font-bold text-[#2563eb] hover:underline"
          >
            <FiEdit2 className="text-xs" /> Edit
          </button>
          <button
            onClick={onDelete}
            className="flex items-center gap-1 text-xs font-bold text-red-500 hover:underline"
          >
            <FiTrash2 className="text-xs" /> Delete
          </button>
        </div>
      </div>
    </div>
  );
}
