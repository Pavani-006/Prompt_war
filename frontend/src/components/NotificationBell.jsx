import { useEffect, useState, useRef, useCallback } from 'react';
import { Bell, Check, CheckCheck, Sparkles, ShieldAlert, PackageCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api, getStoredToken } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function NotificationBell() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const panelRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    if (authLoading || !user || !getStoredToken()) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await api.listNotifications();
      setNotifications(res.notifications || []);
      setUnreadCount(res.unread_count || 0);
    } catch {
      // 401 automatically clears stale session via api.js
    }
  }, [user, authLoading]);

  useEffect(() => {
    loadNotifications();
    if (authLoading || !user || !getStoredToken()) return;
    const timer = setInterval(loadNotifications, 15000);
    return () => clearInterval(timer);
  }, [user, authLoading, loadNotifications]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleMarkRead = async (notif) => {
    try {
      if (!notif.is_read) {
        await api.markNotificationRead(notif.id);
      }
      await loadNotifications();
    } catch {
      // ignore
    }
    setOpen(false);
    if (notif.link) {
      navigate(notif.link);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      await loadNotifications();
    } catch {
      // ignore
    }
  };

  const iconForType = (type) => {
    switch (type) {
      case 'potential_match':
        return <Sparkles className="w-4 h-4 text-violet-400 shrink-0" />;
      case 'verification_request':
      case 'verification_result':
        return <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />;
      case 'recovery_request':
      case 'recovery_confirmed':
        return <PackageCheck className="w-4 h-4 text-emerald-400 shrink-0" />;
      default:
        return <Bell className="w-4 h-4 text-sky-400 shrink-0" />;
    }
  };

  if (!user) return null;

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) loadNotifications();
        }}
        className="relative p-2 rounded-xl border border-slate-700/60 bg-slate-900/70 hover:border-violet-500/50 text-slate-200 transition-colors cursor-pointer"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-violet-600 text-white text-[11px] font-bold flex items-center justify-center shadow-lg shadow-violet-600/40">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 glass-card rounded-2xl overflow-hidden z-50 border border-violet-500/30 shadow-2xl">
          <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">Notifications</h3>
              <p className="text-xs text-slate-400">{unreadCount} unread</p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-xs text-violet-300 hover:text-violet-200 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-800/60">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-400">
                No notifications yet. Match alerts and verification updates will appear here.
              </div>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleMarkRead(n)}
                  className={`w-full text-left px-4 py-3 hover:bg-violet-500/10 transition-colors flex items-start gap-3 cursor-pointer ${
                    !n.is_read ? 'bg-violet-500/5' : ''
                  }`}
                >
                  <div className="mt-0.5">{iconForType(n.type)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100 truncate">{n.title}</span>
                      {!n.is_read ? (
                        <span className="w-2 h-2 rounded-full bg-violet-400 shrink-0" />
                      ) : (
                        <Check className="w-3 h-3 text-slate-500 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5 line-clamp-2">{n.message}</p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {new Date(n.created_at).toLocaleString()}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
