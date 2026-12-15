import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FiX, FiMail, FiLock, FiEye, FiEyeOff, FiArrowRight,
  FiUser, FiPhone, FiCheck, FiAlertCircle,
} from 'react-icons/fi';
import { MdElectricBolt } from 'react-icons/md';
import api, { setCsrfToken } from '../../lib/api';
import { handleUserLoginSession } from '../../lib/authSession';
import { closeDrawer } from '../../store/cartSlice';

/* ── Google SVG Icon ── */
const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
  </svg>
);

/* ── Reusable Input ── */
function InputField({ id, label, icon: Icon, type = 'text', placeholder, value, onChange, required, minLength, rightElement, prefix }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-gray-600 mb-1">
        {label}
      </label>
      <div className="relative group">
        <Icon className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-[#2563eb] transition-colors text-sm z-10" />
        {prefix && (
          <span className="absolute left-9 top-1/2 -translate-y-1/2 text-gray-400 text-xs border-r border-gray-200 pr-2 z-10">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
          className={`w-full ${prefix ? 'pl-20' : 'pl-9'} pr-9 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-800 placeholder-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] focus:bg-white transition-all duration-200`}
        />
        {rightElement && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">{rightElement}</div>
        )}
      </div>
    </div>
  );
}

let gsiInitializedClientId = null;
let latestGsiCredentialHandler = null;
let gsiScriptPromise = null;

const ensureGoogleGsiScript = () => {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.google?.accounts?.id) return Promise.resolve(true);
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.google?.accounts?.id)), { once: true });
      existing.addEventListener('error', () => {
        gsiScriptPromise = null;
        resolve(false);
      }, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(window.google?.accounts?.id));
    script.onerror = () => {
      script.remove();
      gsiScriptPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
};

/* ── Google Button (supports GSI button + cross-browser OAuth2 popup fallback) ── */
function GoogleButton({ onCredential, onError, disabled }) {
  const containerRef = useRef(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const [gsiReady, setGsiReady] = useState(false);

  useEffect(() => {
    onCredentialRef.current = onCredential;
    onErrorRef.current = onError;
    latestGsiCredentialHandler = (response) => onCredentialRef.current?.(response);
  }, [onCredential, onError]);

  const startOAuth2PopupLogin = () => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId || clientId === 'YOUR_GOOGLE_CLIENT_ID') {
      onErrorRef.current?.('Google Client ID is not configured.');
      return;
    }

    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2 || typeof oauth2.initTokenClient !== 'function') {
      onErrorRef.current?.(
        'Google Sign-In could not load in this browser. Please allow accounts.google.com or sign in with email & password.'
      );
      return;
    }

    try {
      const tokenClient = oauth2.initTokenClient({
        client_id: clientId,
        scope: 'openid email profile',
        callback: (tokenResponse) => {
          if (tokenResponse?.error) {
            onErrorRef.current?.(tokenResponse.error_description || 'Google login was cancelled or blocked.');
            return;
          }
          if (tokenResponse?.access_token) {
            onCredentialRef.current?.({ accessToken: tokenResponse.access_token });
          } else {
            onErrorRef.current?.('Failed to retrieve Google access token.');
          }
        },
        error_callback: (err) => {
          const type = err?.type || '';
          if (type === 'popup_closed') return;
          onErrorRef.current?.(
            type === 'popup_failed_to_open'
              ? 'Popup was blocked by your browser. Please allow popups for this site and try again.'
              : 'Google Sign-In failed in this browser. Please try again or use email login.'
          );
        },
      });
      tokenClient.requestAccessToken({ prompt: 'select_account' });
    } catch {
      onErrorRef.current?.('Google popup login failed to start.');
    }
  };

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId || clientId === 'YOUR_GOOGLE_CLIENT_ID') return undefined;

    let cancelled = false;
    let attempts = 0;
    let intervalId = null;
    let rafId = null;
    let healthCheckId = null;

    const initGsiButton = () => {
      if (cancelled || !containerRef.current) return false;
      const googleId = window.google?.accounts?.id;
      if (!googleId) return false;

      try {
        latestGsiCredentialHandler = (response) => onCredentialRef.current?.(response);

        if (gsiInitializedClientId !== clientId) {
          googleId.initialize({
            client_id: clientId,
            callback: (response) => latestGsiCredentialHandler?.(response),
            ux_mode: 'popup',
            use_fedcm_for_prompt: true,
            use_fedcm_for_button: true,
          });
          gsiInitializedClientId = clientId;
        }

        const target = containerRef.current;
        target.innerHTML = '';
        const btnWidth = Math.min(400, Math.max(240, target.offsetWidth || 320));
        googleId.renderButton(target, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          logo_alignment: 'left',
          width: btnWidth,
        });

        // Verify the iframe actually rendered (privacy blockers / 403 origin collapse it)
        healthCheckId = setTimeout(() => {
          if (cancelled || !containerRef.current) return;
          const iframe = containerRef.current.querySelector('iframe');
          const renderedOk = Boolean(iframe && iframe.offsetHeight > 0);
          setGsiReady(renderedOk);
        }, 450);

        setGsiReady(true);
        return true;
      } catch (err) {
        console.error('Failed to render Google Sign-In button:', err);
        setGsiReady(false);
        return true;
      }
    };

    ensureGoogleGsiScript().then((loaded) => {
      if (cancelled || !loaded) return;
      rafId = window.requestAnimationFrame(() => {
        if (cancelled) return;
        if (!initGsiButton()) {
          intervalId = setInterval(() => {
            attempts += 1;
            if (initGsiButton() || attempts >= 40) {
              clearInterval(intervalId);
              intervalId = null;
            }
          }, 150);
        }
      });
    });

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (intervalId) clearInterval(intervalId);
      if (healthCheckId) clearTimeout(healthCheckId);
    };
  }, []);

  const handleFallbackClick = async () => {
    const loaded = await ensureGoogleGsiScript();
    if (!loaded) {
      onErrorRef.current?.(
        'Google Sign-In script was blocked by your browser. Please disable tracker blocking for accounts.google.com or sign in with email.'
      );
      return;
    }
    startOAuth2PopupLogin();
  };

  return (
    <div className="relative w-full space-y-1.5">
      <div
        ref={containerRef}
        className={`w-full flex justify-center ${gsiReady ? 'min-h-[42px]' : 'hidden'} ${disabled ? 'opacity-60 pointer-events-none' : ''}`}
      />
      {!gsiReady && (
        <button
          type="button"
          onClick={handleFallbackClick}
          disabled={disabled}
          className={`w-full flex items-center justify-center gap-3 py-2.5 border-2 border-gray-200 rounded-xl text-sm font-semibold text-gray-700 bg-white hover:border-[#4285F4]/40 hover:bg-blue-50/50 transition-all duration-200 ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
          style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}
        >
          <GoogleIcon />
          Continue with Google
        </button>
      )}
    </div>
  );
}


/* ══════════════════════════════════
   LOGIN FORM
   Base: authController.js login logic
══════════════════════════════════ */
function LoginForm({ onSwitch, onClose, onUserAuthenticated, onGoogleCredential, onGoogleError, googleLoading, googleError }) {
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mfaChallenge, setMfaChallenge] = useState(null);
  const [mfaCode, setMfaCode] = useState('');
  const navigate = useNavigate();

  const finalizeAuthSuccess = (data) => {
    if (data.csrfToken) setCsrfToken(data.csrfToken);
    localStorage.removeItem('admin_token');
    localStorage.removeItem('user_token');

    if (data.user?.role === 'admin') {
      localStorage.setItem('admin_user', JSON.stringify(data.user));
      window.dispatchEvent(new Event('adminLogin'));
      window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'success', message: 'Welcome back Admin! Logged in successfully.' } }));
      onClose();
      navigate('/admin/dashboard');
    } else {
      localStorage.setItem('user_profile', JSON.stringify(data.user));
      handleUserLoginSession(data.user);
      window.dispatchEvent(new Event('userLogin'));
      window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'success', message: 'Logged in successfully!' } }));
      onUserAuthenticated();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mfaChallenge) {
        const { data } = await api.post('/auth/mfa/verify-login', {
          mfaToken: mfaChallenge,
          code: mfaCode.trim(),
        });
        finalizeAuthSuccess(data);
        return;
      }

      const { data } = await api.post('/auth/login', {
        email: form.email,
        password: form.password,
      });

      if (data.mfaRequired && data.mfaToken) {
        setMfaChallenge(data.mfaToken);
        setMfaCode('');
        return;
      }

      finalizeAuthSuccess(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      key="login"
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -30 }}
      transition={{ duration: 0.25 }}
    >
      <div className="mb-5">
        <h2 className="font-display font-black text-2xl text-[#0F172A] mb-0.5">Welcome back!</h2>
        <p className="text-gray-400 text-xs">Sign in to your ComponentsDukan account</p>
      </div>

      {(error || googleError) && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 rounded-xl px-3 py-2.5 mb-3 text-xs"
        >
          <FiAlertCircle className="shrink-0" />
          {error || googleError}
        </motion.div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {mfaChallenge ? (
          <div className="space-y-3">
            <InputField
              id="modal-login-mfa"
              label="Two-Factor Verification Code"
              icon={FiLock}
              type="text"
              placeholder="Enter 6-digit code or backup code"
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => { setMfaChallenge(null); setMfaCode(''); setError(''); }}
              className="text-xs text-[#2563eb] font-semibold hover:underline"
            >
              Back to password login
            </button>
          </div>
        ) : (
          <>
            <InputField
              id="modal-login-email"
              label="Email Address"
              icon={FiMail}
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />

            <InputField
              id="modal-login-password"
              label="Password"
              icon={FiLock}
              type={showPass ? 'text' : 'password'}
              placeholder="Enter your password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
              rightElement={
                <button type="button" onClick={() => setShowPass(!showPass)}
                  className="text-gray-400 hover:text-[#2563eb] transition-colors" aria-label="Toggle password">
                  {showPass ? <FiEyeOff className="text-sm" /> : <FiEye className="text-sm" />}
                </button>
              }
            />

            {/* Remember & Forgot */}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <div
                  className="w-3.5 h-3.5 border-2 border-gray-200 rounded flex items-center justify-center cursor-pointer transition-all"
                  style={remember ? { background: '#2563eb', borderColor: '#2563eb' } : {}}
                  onClick={() => setRemember(!remember)}
                >
                  {remember && (
                    <svg className="w-2 h-2 text-white" fill="none" viewBox="0 0 10 10">
                      <path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
                <span className="text-xs text-gray-500 select-none">Remember Me</span>
              </label>
              <button type="button" className="text-xs text-[#2563eb] font-semibold hover:underline">
                Forgot Password?
              </button>
            </div>
          </>
        )}

        {/* Submit */}
        <motion.button
          type="submit"
          disabled={loading}
          whileHover={{ scale: 1.02, y: -1 }}
          whileTap={{ scale: 0.98 }}
          className="w-full flex items-center justify-center gap-2 text-white font-bold py-3 rounded-xl transition-all duration-200 text-sm disabled:opacity-60 disabled:cursor-not-allowed mt-1"
          style={{
            background: 'linear-gradient(135deg, #2563EB 0%, #06B6D4 100%)',
            boxShadow: '0 4px 14px rgba(37,99,235,0.35)',
          }}
        >
          {loading ? (
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <>{mfaChallenge ? 'Verify & Log In' : 'Log In'} <FiArrowRight className="text-sm" /></>
          )}
        </motion.button>
      </form>

      {/* Divider */}
      <div className="flex items-center gap-3 my-4">
        <div className="flex-1 h-px bg-gray-100" />
        <span className="text-gray-300 text-xs font-medium">or continue with</span>
        <div className="flex-1 h-px bg-gray-100" />
      </div>

      {/* Google Sign In */}
      <GoogleButton onCredential={onGoogleCredential} onError={onGoogleError} disabled={googleLoading} />
      {googleError && (
        <p className="text-red-500 text-xs font-semibold text-center mt-2 bg-red-50 py-1.5 px-3 rounded-lg border border-red-100">
          ⚠️ {googleError}
        </p>
      )}

      <p className="text-center text-gray-400 text-xs mt-4">
        Don't have an account?{' '}
        <button onClick={onSwitch} className="text-[#2563eb] font-bold hover:underline">
          Register Now
        </button>
      </p>
    </motion.div>
  );
}

/* ══════════════════════════════════
   REGISTER FORM
══════════════════════════════════ */
function RegisterForm({ onSwitch, onUserAuthenticated, redirectTo, onGoogleCredential, onGoogleError, googleLoading, googleError }) {
  const [form, setForm] = useState({ fullName: '', email: '', mobile: '', password: '', confirmPassword: '' });
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const update = (field, val) => setForm((prev) => ({ ...prev, [field]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match!');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register', {
        fullName: form.fullName,
        email: form.email,
        mobile: form.mobile,
        password: form.password,
      });
      if (data.success) {
        if (data.csrfToken) setCsrfToken(data.csrfToken);
        localStorage.removeItem('user_token');
        localStorage.setItem('user_profile', JSON.stringify(data.user));
        handleUserLoginSession(data.user);
        window.dispatchEvent(new Event('userLogin'));
        if (redirectTo) {
          window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'success', message: 'Account created! Redirecting to checkout...' } }));
          onUserAuthenticated();
        } else {
          setSuccess(true);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center justify-center py-8 text-center"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.1, type: 'spring', stiffness: 300 }}
          className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
          style={{
            background: 'linear-gradient(135deg, #2563EB 0%, #06B6D4 100%)',
            boxShadow: '0 8px 24px rgba(37,99,235,0.35)',
          }}
        >
          <FiCheck className="text-white text-2xl" strokeWidth={3} />
        </motion.div>
        <h2 className="font-display font-black text-2xl text-[#0F172A] mb-2">Account Created! 🎉</h2>
        <p className="text-gray-400 text-sm mb-6">
          Welcome, <span className="font-semibold text-[#0F172A]">{form.fullName}</span>!<br />
          Start exploring IoT components.
        </p>
        <button
          onClick={onUserAuthenticated}
          className="flex items-center gap-2 text-white font-bold px-6 py-2.5 rounded-xl text-sm"
          style={{ background: 'linear-gradient(135deg, #2563EB 0%, #06B6D4 100%)', boxShadow: '0 4px 14px rgba(37,99,235,0.3)' }}
        >
          {redirectTo === '/checkout' ? 'Proceed to Checkout' : 'Start Shopping'} <FiArrowRight />
        </button>
      </motion.div>
    );
  }

  return (
    <motion.div
      key="register"
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -30 }}
      transition={{ duration: 0.25 }}
    >
      <div className="mb-3">
        <h2 className="font-display font-black text-2xl text-[#0F172A] mb-0.5">Create Account</h2>
        <p className="text-gray-400 text-xs">Join the ComponentsDukan maker community</p>
      </div>

      {/* Error */}
      <AnimatePresence>
        {(error || googleError) && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="bg-red-50 border border-red-200 text-red-600 text-xs px-3 py-2 rounded-lg mb-3 flex items-center gap-2"
          >
            ⚠️ {error || googleError}
          </motion.div>
        )}
      </AnimatePresence>

      <form onSubmit={handleSubmit} className="space-y-3">
        <InputField
          id="modal-reg-name"
          label="Full Name"
          icon={FiUser}
          placeholder="Your Full Name"
          value={form.fullName}
          onChange={(e) => update('fullName', e.target.value)}
          required
        />
        <InputField
          id="modal-reg-email"
          label="Email Address"
          icon={FiMail}
          type="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={(e) => update('email', e.target.value)}
          required
        />
        <InputField
          id="modal-reg-mobile"
          label="Mobile Number"
          icon={FiPhone}
          type="tel"
          placeholder="98765 43210"
          value={form.mobile}
          onChange={(e) => update('mobile', e.target.value)}
          required
          prefix="+91"
        />

        <div className="grid grid-cols-2 gap-3">
          <InputField
            id="modal-reg-password"
            label="Password"
            icon={FiLock}
            type={showPass ? 'text' : 'password'}
            placeholder="Min 8 chars"
            value={form.password}
            onChange={(e) => update('password', e.target.value)}
            required
            minLength={8}
            rightElement={
              <button type="button" onClick={() => setShowPass(!showPass)}
                className="text-gray-400 hover:text-[#2563eb] transition-colors" aria-label="Toggle">
                {showPass ? <FiEyeOff className="text-xs" /> : <FiEye className="text-xs" />}
              </button>
            }
          />
          <InputField
            id="modal-reg-confirm"
            label="Confirm Password"
            icon={FiLock}
            type={showConfirm ? 'text' : 'password'}
            placeholder="Re-enter"
            value={form.confirmPassword}
            onChange={(e) => update('confirmPassword', e.target.value)}
            required
            rightElement={
              <button type="button" onClick={() => setShowConfirm(!showConfirm)}
                className="text-gray-400 hover:text-[#2563eb] transition-colors" aria-label="Toggle">
                {showConfirm ? <FiEyeOff className="text-xs" /> : <FiEye className="text-xs" />}
              </button>
            }
          />
        </div>

        {/* Terms */}
        <label className="flex items-start gap-2 cursor-pointer">
          <div
            className="w-3.5 h-3.5 border-2 border-gray-200 rounded flex items-center justify-center cursor-pointer transition-all mt-0.5 flex-shrink-0"
            style={agreed ? { background: '#2563eb', borderColor: '#2563eb' } : {}}
            onClick={() => setAgreed(!agreed)}
          >
            {agreed && (
              <svg className="w-2 h-2 text-white" fill="none" viewBox="0 0 10 10">
                <path d="M1.5 5L4 7.5L8.5 2.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </div>
          <input id="modal-reg-terms" type="checkbox" checked={agreed} onChange={() => {}} className="sr-only" required />
          <span className="text-gray-400 text-xs leading-relaxed">
            I agree to the{' '}
            <span className="text-[#2563eb] font-semibold hover:underline cursor-pointer">Terms & Conditions</span>
            {' '}and{' '}
            <span className="text-[#2563eb] font-semibold hover:underline cursor-pointer">Privacy Policy</span>
          </span>
        </label>

        {/* Submit */}
        <motion.button
          type="submit"
          disabled={loading}
          whileHover={{ scale: 1.02, y: -1 }}
          whileTap={{ scale: 0.98 }}
          className="w-full flex items-center justify-center gap-2 text-white font-bold py-3 rounded-xl transition-all duration-200 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
          style={{
            background: 'linear-gradient(135deg, #2563EB 0%, #06B6D4 100%)',
            boxShadow: '0 4px 14px rgba(37,99,235,0.35)',
          }}
        >
          {loading ? (
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <>Create Account <FiArrowRight className="text-sm" /></>
          )}
        </motion.button>
      </form>

      {/* Divider */}
      <div className="flex items-center gap-3 my-3">
        <div className="flex-1 h-px bg-gray-100" />
        <span className="text-gray-300 text-xs font-medium">or continue with</span>
        <div className="flex-1 h-px bg-gray-100" />
      </div>

      {/* Google Sign Up */}
      <GoogleButton onCredential={onGoogleCredential} onError={onGoogleError} disabled={googleLoading} />
      {googleError && (
        <p className="text-red-500 text-xs font-semibold text-center mt-2 bg-red-50 py-1.5 px-3 rounded-lg border border-red-100">
          ⚠️ {googleError}
        </p>
      )}

      <p className="text-center text-gray-400 text-xs mt-3">
        Already have an account?{' '}
        <button onClick={onSwitch} className="text-[#2563eb] font-bold hover:underline">
          Login Here
        </button>
      </p>
    </motion.div>
  );
}

/* ══════════════════════════════════
   MAIN AUTH MODAL
══════════════════════════════════ */
export default function AuthModal({ isOpen, onClose, defaultTab = 'login', redirectTo = null }) {
  const [tab, setTab] = useState(defaultTab);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState('');
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const completeUserAuth = () => {
    const target = redirectTo;
    dispatch(closeDrawer());
    onClose();
    if (target) {
      navigate(target);
    }
  };

  const handleGoogleCredential = async (credentialResponse) => {
    setGoogleError('');
    const credential = credentialResponse?.credential;
    const accessToken = credentialResponse?.accessToken;
    if (!credential && !accessToken) {
      setGoogleError('Failed to get Google credentials.');
      return;
    }

    setGoogleLoading(true);
    try {
      const { data } = await api.post('/auth/google-login', {
        ...(credential ? { credential } : {}),
        ...(accessToken ? { accessToken } : {}),
      });

      if (data.mfaRequired) {
        setGoogleError('This account has two-factor authentication enabled. Please sign in with email/password to enter your 2FA code.');
        return;
      }

      if (data.csrfToken) setCsrfToken(data.csrfToken);
      localStorage.removeItem('admin_token');
      localStorage.removeItem('user_token');

      if (data.user?.role === 'admin') {
        localStorage.setItem('admin_user', JSON.stringify(data.user));
        window.dispatchEvent(new Event('adminLogin'));
        window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'success', message: 'Welcome back Admin! Logged in successfully.' } }));
        onClose();
        navigate('/admin/dashboard');
      } else {
        localStorage.setItem('user_profile', JSON.stringify(data.user));
        handleUserLoginSession(data.user);
        window.dispatchEvent(new Event('userLogin'));
        window.dispatchEvent(new CustomEvent('showToast', { detail: { type: 'success', message: 'Logged in successfully!' } }));
        completeUserAuth();
      }
    } catch (err) {
      setGoogleError(err.response?.data?.message || 'Google authentication failed.');
    } finally {
      setGoogleLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) setTab(defaultTab);
  }, [isOpen, defaultTab]);

  useEffect(() => {
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[1050]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          {/* Modal wrapper — centres the card */}
          <div className="fixed inset-0 z-[1051] flex items-center justify-center p-4">
            <motion.div
              className="relative w-full bg-white rounded-2xl flex flex-col sm:flex-row"
              style={{
                maxWidth: 780,
                maxHeight: '95vh',
                boxShadow: '0 25px 80px rgba(0,0,0,0.25), 0 4px 20px rgba(37,99,235,0.12)',
                overflow: 'visible',   /* allow close btn to sit outside clipping */
              }}
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              transition={{ type: 'spring', damping: 26, stiffness: 280 }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* ✕ Close button — floats ABOVE the modal card */}
              <button
                onClick={onClose}
                aria-label="Close"
                className="absolute -top-3 -right-3 z-30 w-8 h-8 flex items-center justify-center rounded-full bg-white text-gray-500 hover:text-red-500 hover:bg-red-50 transition-colors shadow-lg border border-gray-100"
              >
                <FiX className="text-base" />
              </button>

              {/* ── LEFT PANEL ── */}
              <div
                className="hidden sm:flex flex-col sm:w-[42%] flex-shrink-0 p-7 relative overflow-hidden rounded-l-2xl"
                style={{ background: 'linear-gradient(135deg, #0F172A 0%, #1e3a8a 55%, #2563eb 100%)' }}
              >
                {/* Blobs */}
                <div className="absolute top-0 left-0 w-48 h-48 bg-[#06B6D4] rounded-full -translate-x-1/2 -translate-y-1/2 blur-3xl opacity-20 pointer-events-none" />
                <div className="absolute bottom-0 right-0 w-40 h-40 bg-blue-400 rounded-full translate-x-1/3 translate-y-1/3 blur-3xl opacity-20 pointer-events-none" />
                {/* Dot grid */}
                <div className="absolute inset-0 opacity-5 pointer-events-none"
                  style={{ backgroundImage: 'radial-gradient(circle, #ffffff 1px, transparent 1px)', backgroundSize: '24px 24px' }} />

                {/* Logo */}
                <div className="relative z-10 flex items-center gap-2 mb-8">
                  <div className="w-8 h-8 rounded-lg flex items-center justify-center shadow-lg"
                    style={{ background: 'linear-gradient(135deg, #2563EB 0%, #06B6D4 100%)' }}>
                    <MdElectricBolt className="text-white text-base" />
                  </div>
                  <span className="font-display font-black text-lg text-white">
                    Components<span className="text-[#06B6D4]">Dukan</span>
                  </span>
                </div>

                {/* Dynamic heading based on tab */}
                <div className="relative z-10 mb-6">
                  <AnimatePresence mode="wait">
                    {tab === 'login' ? (
                      <motion.div key="login-panel"
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <span className="inline-block text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full mb-3 border border-[#06B6D4]/50 text-[#06B6D4] bg-[#06B6D4]/10">
                          Welcome Back
                        </span>
                        <h2 className="font-display font-black text-2xl text-white leading-tight mb-2">
                          Sign In to Your<br />
                          <span className="text-[#06B6D4]">IoT Dashboard</span>
                        </h2>
                        <p className="text-white/50 text-xs leading-relaxed">
                          Manage your IoT projects and components from one smart place.
                        </p>
                      </motion.div>
                    ) : (
                      <motion.div key="register-panel"
                        initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.2 }}
                      >
                        <span className="inline-block text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full mb-3 border border-[#06B6D4]/50 text-[#06B6D4] bg-[#06B6D4]/10">
                          Join the Community
                        </span>
                        <h2 className="font-display font-black text-2xl text-white leading-tight mb-2">
                          Create Your<br />
                          <span className="text-[#06B6D4]">ComponentsDukan</span><br />
                          Account
                        </h2>
                        <p className="text-white/50 text-xs leading-relaxed">
                          Explore thousands of IoT components and maker kits.
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Feature bullets */}
                <ul className="relative z-10 space-y-2.5 mt-auto">
                  {[
                    { icon: '⚡', text: '500+ IoT Components' },
                    { icon: '🚀', text: 'Fast delivery across India' },
                    { icon: '🔒', text: 'Secure & encrypted checkout' },
                    { icon: '🤖', text: 'Robotics kits for all levels' },
                  ].map((item) => (
                    <li key={item.text} className="flex items-center gap-2 text-white/60 text-xs">
                      <span>{item.icon}</span>
                      {item.text}
                    </li>
                  ))}
                </ul>
              </div>

              {/* ── RIGHT PANEL ── */}
              <div className="flex-1 flex flex-col rounded-r-2xl rounded-l-2xl sm:rounded-l-none overflow-hidden">

                {/* Mobile logo */}
                <div className="sm:hidden flex items-center gap-2 px-5 pt-5">
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                    style={{ background: 'linear-gradient(135deg, #2563EB 0%, #06B6D4 100%)' }}>
                    <MdElectricBolt className="text-white text-xs" />
                  </div>
                  <span className="font-display font-black text-base text-[#0F172A]">
                    Components<span className="text-[#2563eb]">Dukan</span>
                  </span>
                </div>

                {/* Tab pills */}
                <div className="flex gap-1.5 p-5 pb-0">
                  {['login', 'register'].map((t) => (
                    <button
                      key={t}
                      onClick={() => setTab(t)}
                      className={`relative flex-1 py-2 text-xs font-bold rounded-lg transition-all duration-200 ${
                        tab === t ? 'text-white' : 'text-gray-400 hover:text-gray-600 bg-gray-50 hover:bg-gray-100'
                      }`}
                      style={tab === t ? {
                        background: 'linear-gradient(135deg, #2563EB 0%, #06B6D4 100%)',
                        boxShadow: '0 2px 8px rgba(37,99,235,0.3)',
                      } : {}}
                    >
                      {t === 'login' ? 'Log In' : 'Register'}
                    </button>
                  ))}
                </div>

                {/* Scrollable form area */}
                <div className="p-5 overflow-y-auto flex-1">
                  <AnimatePresence mode="wait">
                    {tab === 'login' ? (
                      <LoginForm 
                        key="login" 
                        onSwitch={() => setTab('register')} 
                        onClose={onClose}
                        onUserAuthenticated={completeUserAuth}
                        onGoogleCredential={handleGoogleCredential}
                        onGoogleError={setGoogleError}
                        googleLoading={googleLoading}
                        googleError={googleError}
                      />
                    ) : (
                      <RegisterForm 
                        key="register" 
                        onSwitch={() => setTab('login')} 
                        onUserAuthenticated={completeUserAuth}
                        redirectTo={redirectTo}
                        onGoogleCredential={handleGoogleCredential}
                        onGoogleError={setGoogleError}
                        googleLoading={googleLoading}
                        googleError={googleError}
                      />
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
