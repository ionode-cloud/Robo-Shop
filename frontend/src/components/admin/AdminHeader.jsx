import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiBell, FiExternalLink, FiLogOut, FiAlertTriangle, FiAlertCircle, FiCheck } from 'react-icons/fi';
import api, { waitForAdminSessionReady } from '../../lib/api';
import { getSocket } from '../../lib/socket';

const NOTIF_CACHE_TTL_MS = 30000;
let notificationsCache = { data: null, fetchedAt: 0, promise: null };

export default function AdminHeader({ title, user: userProp, onLogout }) {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [openNotifs, setOpenNotifs] = useState(false);
  const notifRef = useRef(null);

  // Retrieve stored admin profile if userProp is not supplied directly
  const user = userProp || (() => {
    try {
      const u = localStorage.getItem('admin_user');
      return u ? JSON.parse(u) : null;
    } catch {
      return null;
    }
  })();

  const fetchNotifications = async (force = false) => {
    try {
      const sessionOk = await waitForAdminSessionReady();
      if (!sessionOk || !localStorage.getItem('admin_user')) return;
      const now = Date.now();
      if (!force && notificationsCache.data && now - notificationsCache.fetchedAt < NOTIF_CACHE_TTL_MS) {
        setNotifications(notificationsCache.data.notifications || []);
        setUnreadCount(notificationsCache.data.unreadCount || 0);
        return;
      }

      if (!notificationsCache.promise || force) {
        notificationsCache.promise = api
          .get('/admin/notifications')
          .then(({ data }) => {
            notificationsCache.data = data;
            notificationsCache.fetchedAt = Date.now();
            return data;
          })
          .finally(() => {
            notificationsCache.promise = null;
          });
      }

      const data = await notificationsCache.promise;
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      console.error('Failed to fetch admin notifications:', err);
    }
  };

  useEffect(() => {
    fetchNotifications();

    const socket = getSocket();
    const handleUpdate = () => {
      notificationsCache.fetchedAt = 0;
      fetchNotifications(true);
    };
    socket.on('notifications_update', handleUpdate);
    socket.on('products_update', handleUpdate);
    socket.on('orders_update', handleUpdate);
    return () => {
      socket.off('notifications_update', handleUpdate);
      socket.off('products_update', handleUpdate);
      socket.off('orders_update', handleUpdate);
    };
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await api.put('/admin/notifications/read', {});
      setUnreadCount(0);
      setNotifications(prev => {
        const next = prev.map(n => ({ ...n, isRead: true }));
        if (notificationsCache.data) {
          notificationsCache.data = { ...notificationsCache.data, unreadCount: 0, notifications: next };
        }
        return next;
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogout = () => {
    api.post('/auth/logout', { scope: 'admin' }).catch(() => {});
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    navigate('/', { replace: true });
    setTimeout(() => {
      window.dispatchEvent(new Event('adminLogin'));
      if (onLogout) onLogout();
    }, 0);
  };

  const initial = user?.fullName?.[0]?.toUpperCase() || 'C';
  const displayName = user?.fullName || 'ComponentsDukan';
  const displayEmail = user?.email || 'ionodecloud@gmail.com';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-200/80 pl-16 pr-4 sm:px-6 lg:px-6 py-3 sm:py-3.5 flex items-center justify-between shadow-sm transition-all">
      {/* Title */}
      <h1 className="font-display font-bold text-base sm:text-lg text-gray-900 truncate">
        {title}
      </h1>

      {/* Right Navbar Tools */}
      <div className="flex items-center gap-3">
        {/* 1. Launch Live Store button */}
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 border border-gray-200/60 text-xs font-bold text-gray-700 transition-all hover:scale-105"
        >
          <FiExternalLink className="text-sm text-primary-600" />
          <span>Launch Live Store</span>
        </a>

        {/* Notification Bell */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setOpenNotifs(v => !v)}
            className="relative w-9 h-9 rounded-xl bg-gray-50 border border-gray-200/60 flex items-center justify-center text-gray-500 hover:bg-gray-100 transition-colors"
            aria-label="Notifications"
          >
            <FiBell className="text-sm" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center animate-pulse">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown Popover */}
          {openNotifs && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-gray-200/80 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm text-gray-900">Notifications</h3>
                  {unreadCount > 0 && (
                    <span className="bg-red-100 text-red-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                      {unreadCount} New
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="text-[11px] font-bold text-primary-600 hover:underline flex items-center gap-1"
                  >
                    <FiCheck /> Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-gray-100">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-gray-400 text-xs font-medium">
                    No new alerts or notifications.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n._id}
                      className={`p-3.5 flex items-start gap-3 transition-colors ${
                        !n.isRead ? 'bg-amber-50/40' : 'hover:bg-gray-50'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        n.type === 'out_of_stock'
                          ? 'bg-rose-100 text-rose-600'
                          : n.type === 'low_stock'
                          ? 'bg-amber-100 text-amber-600'
                          : 'bg-blue-100 text-blue-600'
                      }`}>
                        {n.type === 'out_of_stock' ? (
                          <FiAlertCircle className="text-base" />
                        ) : (
                          <FiAlertTriangle className="text-base" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-gray-900 leading-tight mb-0.5">
                          {n.title}
                        </p>
                        <p className="text-xs text-gray-600 leading-relaxed">
                          {n.message}
                        </p>
                        <span className="text-[10px] text-gray-400 font-medium block mt-1">
                          {new Date(n.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="h-6 w-px bg-gray-200 hidden sm:block" />

        {/* 2. User Info Block (Avatar + Name + Email) */}
        <div className="flex items-center gap-2.5 px-2.5 py-1 rounded-xl bg-gray-50 border border-gray-100">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-sm"
            style={{ background: 'linear-gradient(135deg, #2563EB, #06B6D4)' }}
          >
            {initial}
          </div>
          <div className="hidden sm:flex flex-col min-w-0 max-w-[150px]">
            <p className="text-xs font-bold text-gray-800 truncate leading-tight">
              {displayName}
            </p>
            <p className="text-[10px] text-gray-500 font-medium truncate">
              {displayEmail}
            </p>
          </div>
        </div>

        {/* 3. Sign Out Button */}
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-100 text-xs font-bold text-rose-600 transition-all hover:scale-105"
          title="Sign Out"
        >
          <FiLogOut className="text-sm" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
}
