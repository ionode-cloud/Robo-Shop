import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiUser, FiShoppingBag, FiMapPin, FiHeart, FiLogOut, FiEdit2, FiCheck, FiUploadCloud, FiMail, FiPhone, FiLock
} from 'react-icons/fi';
import api from '../lib/api';

const TABS = [
  { id: 'profile', label: 'My Profile', icon: FiUser },
  { id: 'orders', label: 'My Orders', icon: FiShoppingBag },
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

  const syncProfileState = () => {
    const profile = localStorage.getItem('user_profile');
    if (!profile) {
      navigate('/');
      return;
    }
    const u = JSON.parse(profile);
    setUser(u);
    setFullName(u.fullName || '');
    setEmail(u.email || '');
    setMobile(u.mobile || '');
    setAddress(u.address || '');
    setAvatar(u.avatar || '');
    setLoadingProfile(false);
  };

  useEffect(() => {
    syncProfileState();
  }, [navigate]);

  // Load orders if "orders" tab is active
  useEffect(() => {
    if (activeTab === 'orders' && user) {
      const loadOrders = async () => {
        setLoadingOrders(true);
        try {
          const token = localStorage.getItem('user_token');
          const { data } = await api.get('/auth/orders', {
            headers: { Authorization: `Bearer ${token}` }
          });
          setOrders(data.orders || []);
        } catch (err) {
          console.error('Failed to load orders:', err);
        } finally {
          setLoadingOrders(false);
        }
      };
      loadOrders();
    }
  }, [activeTab, user]);

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });

    if (password && password !== confirmPassword) {
      setMsg({ type: 'error', text: 'Passwords do not match!' });
      return;
    }

    setSaving(true);
    try {
      const token = localStorage.getItem('user_token');
      const payload = { fullName, email, mobile, address, avatar };
      if (password) payload.password = password;

      const { data } = await api.put('/auth/profile', payload, {
        headers: { Authorization: `Bearer ${token}` }
      });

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
    const token = localStorage.getItem('user_token');
    const formData = new FormData();
    formData.append('file', file);

    try {
      const { data } = await api.post('/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${token}`
        }
      });
      if (data.success) {
        setAvatar(data.url);
        // Automatically save avatar update to database
        const updateRes = await api.put('/auth/profile', { avatar: data.url }, {
          headers: { Authorization: `Bearer ${token}` }
        });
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
    localStorage.removeItem('user_token');
    localStorage.removeItem('user_profile');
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
    <div className="min-h-screen bg-gray-50 py-10">
      <div className="container-custom max-w-6xl">
        <div className="flex flex-col md:flex-row gap-8 items-start">
          
          {/* ── LEFT SIDEBAR NAVIGATION ── */}
          <aside className="w-full md:w-64 shrink-0 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden p-4">
            {/* User overview block */}
            <div className="flex flex-col items-center text-center pb-5 mb-5 border-b border-gray-100">
              <div className="relative group w-20 h-20 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 text-white font-bold flex items-center justify-center text-2xl shadow-md overflow-hidden mb-3">
                {avatar ? (
                  <img src={avatar} alt="Profile avatar" className="w-full h-full object-cover" />
                ) : (
                  user?.fullName?.[0]?.toUpperCase() || 'U'
                )}
                
                {/* Upload Hover Overlay */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-white text-[10px] font-bold cursor-pointer"
                >
                  <FiUploadCloud className="text-base mb-0.5" />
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

              {uploading && <p className="text-[10px] text-primary-600 animate-pulse font-bold mb-1">Uploading Image...</p>}
              <h3 className="font-display font-black text-gray-800 text-sm">{user?.fullName}</h3>
              <p className="text-gray-400 text-xs truncate max-w-full">{user?.email}</p>
            </div>

            {/* Sidebar menu items */}
            <div className="space-y-1">
              {TABS.map(tab => {
                const Icon = tab.icon;
                const isSelected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setSearchParams({ tab: tab.id })}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold transition ${
                      isSelected
                        ? 'bg-primary-600 text-white shadow-md'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-primary-600'
                    }`}
                  >
                    <Icon className="text-base" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}

              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold text-red-500 hover:bg-red-50 transition mt-4 border-t border-gray-50 pt-4"
              >
                <FiLogOut className="text-base" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>

          {/* ── RIGHT PANEL CONTENT ── */}
          <main className="flex-1 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden p-6 md:p-8 min-w-0">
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
                        {orders.map(order => (
                          <div key={order._id} className="border border-gray-100 rounded-2xl overflow-hidden bg-gray-50/50 shadow-sm p-4">
                            <div className="flex justify-between items-start flex-wrap gap-2 pb-3 mb-3 border-b border-gray-100">
                              <div>
                                <span className="text-[10px] text-gray-400 font-bold uppercase block">Order Reference</span>
                                <span className="font-mono text-xs font-semibold text-gray-600">#{order._id.slice(-8).toUpperCase()}</span>
                              </div>
                              <div>
                                <span className="text-[10px] text-gray-400 font-bold uppercase block text-right">Order Date</span>
                                <span className="text-xs text-gray-600 font-medium">{new Date(order.createdAt).toLocaleDateString('en-IN')}</span>
                              </div>
                              <div>
                                <span className="text-[10px] text-gray-400 font-bold uppercase block text-right">Total Amount</span>
                                <span className="text-xs font-bold text-primary-600">₹{order.totalAmount?.toLocaleString('en-IN')}.00</span>
                              </div>
                              <div>
                                <span className="text-[10px] text-gray-400 font-bold uppercase block text-right">Status</span>
                                <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                  order.orderStatus === 'Delivered' ? 'bg-green-100 text-green-700' :
                                  order.orderStatus === 'Cancelled' ? 'bg-red-100 text-red-700' :
                                  'bg-blue-100 text-blue-700'
                                }`}>
                                  {order.orderStatus}
                                </span>
                              </div>
                            </div>

                            <div className="space-y-2">
                              {order.orderItems?.map((item, idx) => (
                                <div key={idx} className="flex justify-between items-center text-xs">
                                  <div className="flex items-center gap-2">
                                    <span className="w-5 h-5 rounded bg-gray-100 flex items-center justify-center shrink-0 font-bold text-gray-500 text-[10px]">
                                      {item.quantity}x
                                    </span>
                                    <span className="text-gray-700 font-medium">{item.product?.name || 'IoT Component'}</span>
                                  </div>
                                  <span className="font-semibold text-gray-600">₹{(item.price * item.quantity).toLocaleString('en-IN')}</span>
                                </div>
                              ))}
                            </div>
                            
                            {order.shippingAddress && (
                              <p className="text-[10px] text-gray-400 mt-4 border-t border-gray-100 pt-2 italic truncate">
                                <strong>Delivery to:</strong> {order.shippingAddress}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* ── TAB: ADDRESS DETAILS ── */}
                {activeTab === 'address' && (
                  <div>
                    <h2 className="font-display font-black text-xl text-gray-800 mb-6 flex items-center gap-2">
                      <FiMapPin className="text-primary-600" /> Default Shipping Address
                    </h2>

                    <form onSubmit={handleProfileUpdate} className="space-y-4 max-w-xl">
                      <div>
                        <label className="block text-xs font-semibold text-gray-500 mb-1">Shipping / Delivery Address</label>
                        <textarea
                          rows={4}
                          value={address}
                          onChange={e => setAddress(e.target.value)}
                          className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm font-medium focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 resize-none"
                          placeholder="Type your complete shipping address here (e.g. flat number, street name, pincode, state)"
                          required
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={saving}
                        className="btn-primary py-2.5 px-6 font-bold shadow-md rounded-xl text-sm transition disabled:opacity-60"
                      >
                        {saving ? 'Saving Address...' : 'Update Shipping Address'}
                      </button>
                    </form>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </main>

        </div>
      </div>
    </div>
  );
}
