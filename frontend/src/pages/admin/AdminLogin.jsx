import { useState } from 'react';
import { motion } from 'framer-motion';
import { FiMail, FiLock, FiEye, FiEyeOff, FiArrowRight, FiAlertCircle } from 'react-icons/fi';
import api, { setCsrfToken } from '../../lib/api';

export default function AdminLogin({ onLogin }) {
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mfaChallenge, setMfaChallenge] = useState(null);
  const [mfaCode, setMfaCode] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      let resData;
      if (mfaChallenge) {
        const { data } = await api.post('/auth/mfa/verify-login', {
          mfaToken: mfaChallenge,
          code: mfaCode.trim(),
        });
        resData = data;
      } else {
        const { data } = await api.post('/auth/admin/login', form);
        if (data.mfaRequired && data.mfaToken) {
          setMfaChallenge(data.mfaToken);
          setMfaCode('');
          return;
        }
        resData = data;
      }

      if (resData.csrfToken) setCsrfToken(resData.csrfToken);
      localStorage.removeItem('admin_token');
      localStorage.setItem('admin_user', JSON.stringify(resData.user));
      onLogin(resData.user);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid admin credentials');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden"
      style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #0f172a 100%)' }}
    >
      {/* Blobs */}
      <div className="absolute top-0 left-0 w-96 h-96 rounded-full opacity-10 blur-3xl pointer-events-none"
        style={{ background: 'radial-gradient(circle, #2563eb, transparent)' }} />
      <div className="absolute bottom-0 right-0 w-96 h-96 rounded-full opacity-10 blur-3xl pointer-events-none"
        style={{ background: 'radial-gradient(circle, #06b6d4, transparent)' }} />

      {/* Grid pattern */}
      <div className="absolute inset-0 opacity-5 pointer-events-none"
        style={{
          backgroundImage: 'linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />

      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative w-full max-w-md"
      >
        <div className="rounded-3xl p-8 shadow-2xl"
          style={{ background: 'rgba(255,255,255,0.97)', backdropFilter: 'blur(20px)', border: '1px solid rgba(255,255,255,0.3)' }}>

          {/* Logo */}
          <div className="flex flex-col items-center mb-8">
            <div className="flex items-center justify-center gap-2.5 mb-2 select-none">
              <span className="w-11 h-11 rounded-full bg-white border border-gray-200/90 shadow-xs flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src="/images/componentsdukan-circle.png"
                  alt="ComponentsDukan"
                  className="w-full h-full object-contain p-0.5"
                />
              </span>
              <span className="font-sans font-black text-2xl tracking-tight leading-none">
                <span style={{ color: '#0E1A30' }}>Components</span>
                <span style={{ color: '#F86506' }}>Dukan</span>
              </span>
            </div>
            <p className="text-xs text-gray-400 font-bold tracking-widest uppercase">Admin Panel</p>
          </div>

          {/* Heading */}
          <div className="mb-6">
            <h2 className="font-display font-black text-xl text-gray-900 mb-0.5">Welcome back, Admin!</h2>
            <p className="text-gray-400 text-xs">Sign in to manage your ComponentsDukan store</p>
          </div>

          {/* Error */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 rounded-xl px-4 py-3 mb-4 text-sm"
            >
              <FiAlertCircle className="shrink-0" />
              {error}
            </motion.div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {mfaChallenge ? (
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5">Two-Factor Code</label>
                <div className="relative group">
                  <FiLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-600 transition-colors text-sm" />
                  <input
                    id="admin-mfa"
                    type="text"
                    value={mfaCode}
                    onChange={e => setMfaCode(e.target.value)}
                    placeholder="Enter 6-digit MFA code"
                    required
                    className="w-full pl-9 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-800 placeholder-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all duration-200"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => { setMfaChallenge(null); setMfaCode(''); setError(''); }}
                  className="mt-2 text-xs font-semibold text-blue-600 hover:underline"
                >
                  Back to password sign-in
                </button>
              </div>
            ) : (
              <>
                {/* Email */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Admin Email</label>
                  <div className="relative group">
                    <FiMail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-600 transition-colors text-sm" />
                    <input
                      id="admin-email"
                      type="email"
                      value={form.email}
                      onChange={e => setForm({ ...form, email: e.target.value })}
                      placeholder="admin@roboshop.in"
                      required
                      className="w-full pl-9 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-800 placeholder-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all duration-200"
                    />
                  </div>
                </div>

                {/* Password */}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Password</label>
                  <div className="relative group">
                    <FiLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-600 transition-colors text-sm" />
                    <input
                      id="admin-password"
                      type={showPass ? 'text' : 'password'}
                      value={form.password}
                      onChange={e => setForm({ ...form, password: e.target.value })}
                      placeholder="Enter admin password"
                      required
                      className="w-full pl-9 pr-10 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-800 placeholder-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all duration-200"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-blue-600 transition-colors"
                    >
                      {showPass ? <FiEyeOff className="text-sm" /> : <FiEye className="text-sm" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Forgot */}
            <div className="flex justify-end">
              <button type="button" className="text-xs text-blue-600 font-semibold hover:underline">
                Forgot Password?
              </button>
            </div>

            {/* Submit */}
            <motion.button
              type="submit"
              disabled={loading}
              whileHover={{ scale: 1.02, y: -1 }}
              whileTap={{ scale: 0.98 }}
              className="w-full flex items-center justify-center gap-2 text-white font-bold py-3 rounded-xl transition-all duration-200 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
              style={{
                background: 'linear-gradient(135deg, #2563EB 0%, #06B6D4 100%)',
                boxShadow: '0 4px 14px rgba(37,99,235,0.4)',
              }}
            >
              {loading
                ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                : <><span>Sign In to Admin</span><FiArrowRight className="text-sm" /></>
              }
            </motion.button>
          </form>

          {/* Footer */}
          <p className="text-center text-gray-300 text-xs mt-6 border-t border-gray-100 pt-4">
            🔒 Secure admin access only — <span className="text-gray-400">ComponentsDukan © 2024</span>
          </p>
        </div>
      </motion.div>
    </div>
  );
}
