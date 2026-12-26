import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Shield,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  Users,
  Activity,
  Clock,
  Monitor,
  Smartphone,
  Tablet,
  Globe,
  Trash2,
  Search,
  Download,
  LogOut,
  ArrowLeft,
  Mail,
  MessageSquare,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  CloudOff,
  Copy,
  Check,
  Wifi,
  Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  subscribeToVisits,
  subscribeToRegisteredUsers,
  subscribeToContactInquiries,
  fetchAdminDataFromServer,
  deleteVisitLog,
  clearAllVisitLogs,
  formatRelativeTimeVi,
  formatFullDateTimeVi,
  formatTimeOnlyVi,
  FIRESTORE_RULES_SNIPPET,
} from '../services/visitorTracker';
import {
  VisitLog,
  RegisteredUserSummary,
  ContactInquiryRecord,
  CollectionSyncState,
} from '../types';
import ConfirmModal from '../components/ConfirmModal';

type AdminTab = 'visits' | 'users' | 'contacts';
type VisitFilter = 'all' | 'logged_in' | 'guest' | 'today';

const ADMIN_SESSION_KEY = '3covangoc_admin_auth';

function isToday(timestamp: number): boolean {
  if (!timestamp) return false;
  const now = new Date();
  const d = new Date(timestamp);
  return (
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear()
  );
}

export default function Admin() {
  const { isAdmin, loginAdmin, logout } = useAuth();

  const [sessionUnlocked, setSessionUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const authenticated = isAdmin || sessionUnlocked;

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('visits');
  const [visits, setVisits] = useState<VisitLog[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<RegisteredUserSummary[]>([]);
  const [contacts, setContacts] = useState<ContactInquiryRecord[]>([]);

  const [visitsStatus, setVisitsStatus] = useState<CollectionSyncState>({ connected: false });
  const [usersStatus, setUsersStatus] = useState<CollectionSyncState>({ connected: false });
  const [contactsStatus, setContactsStatus] = useState<CollectionSyncState>({ connected: false });

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshFeedback, setRefreshFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedRules, setCopiedRules] = useState(false);
  const [showRulesBox, setShowRulesBox] = useState(false);

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [visitFilter, setVisitFilter] = useState<VisitFilter>('all');

  // Modals
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());

  // Periodically refresh relative timestamps
  useEffect(() => {
    if (!authenticated) return;
    const timer = setInterval(() => setNowTick(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [authenticated]);

  // Real-time Firestore subscriptions
  useEffect(() => {
    if (!authenticated) return;

    const unsubVisits = subscribeToVisits((list, status) => {
      setVisits(list);
      setVisitsStatus(status);
    });

    const unsubUsers = subscribeToRegisteredUsers((list, status) => {
      setRegisteredUsers(list);
      setUsersStatus(status);
    });

    const unsubContacts = subscribeToContactInquiries((list, status) => {
      setContacts(list);
      setContactsStatus(status);
    });

    return () => {
      unsubVisits();
      unsubUsers();
      unsubContacts();
    };
  }, [authenticated]);

  // REAL server refresh using getDocsFromServer (bypasses local cache)
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    setRefreshFeedback(null);
    try {
      const result = await fetchAdminDataFromServer();
      setVisits(result.visits);
      setVisitsStatus(result.visitsStatus);
      setRegisteredUsers(result.users);
      setUsersStatus(result.usersStatus);
      setContacts(result.contacts);
      setContactsStatus(result.contactsStatus);
      setNowTick(Date.now());

      if (result.visitsStatus.connected) {
        const serverCount = result.visits.filter((v) => v.source === 'firestore').length;
        setRefreshFeedback({
          type: 'success',
          text: `Đã đồng bộ trực tiếp từ Firestore lúc ${formatTimeOnlyVi(Date.now())} (${serverCount} lượt truy cập server, ${result.users.length} tài khoản).`,
        });
      } else {
        setRefreshFeedback({
          type: 'error',
          text:
            result.visitsStatus.errorMessage ||
            'Không thể tải trực tiếp bảng visits từ Firestore.',
        });
      }
    } catch (err: any) {
      setRefreshFeedback({
        type: 'error',
        text: err?.message || 'Lỗi khi làm mới dữ liệu từ máy chủ.',
      });
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(FIRESTORE_RULES_SNIPPET);
      setCopiedRules(true);
      setTimeout(() => setCopiedRules(false), 2500);
    } catch {
      setShowRulesBox(true);
    }
  };

  // Count visits per sessionId so we can show returning visits
  const visitCountBySession = useMemo(() => {
    const map = new Map<string, number>();
    visits.forEach((v) => {
      map.set(v.sessionId, (map.get(v.sessionId) || 0) + 1);
    });
    return map;
  }, [visits]);

  // Computed stats (strictly from real records)
  const stats = useMemo(() => {
    const serverVisits = visits.filter((v) => v.source === 'firestore');
    const sourceList = visitsStatus.connected ? serverVisits : visits;
    const totalVisits = visits.length;
    const uniqueVisitors = new Set(sourceList.map((v) => v.sessionId)).size;
    const todayVisits = visits.filter((v) => isToday(v.timestamp)).length;
    const loggedInVisits = visits.filter((v) => v.isLoggedIn && !v.isAdmin).length;
    const localOnlyCount = visits.filter((v) => v.source !== 'firestore').length;
    return {
      totalVisits,
      uniqueVisitors,
      todayVisits,
      loggedInVisits,
      localOnlyCount,
      serverVisitsCount: serverVisits.length,
    };
  }, [visits, visitsStatus.connected]);

  // Filtered visits
  const filteredVisits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visits.filter((v) => {
      if (visitFilter === 'logged_in' && !v.isLoggedIn) return false;
      if (visitFilter === 'guest' && v.isLoggedIn) return false;
      if (visitFilter === 'today' && !isToday(v.timestamp)) return false;

      if (!q) return true;
      const haystack = [
        v.userName,
        v.userEmail,
        v.path,
        v.pageTitle,
        v.device,
        v.browser,
        v.os,
        v.ip,
        v.isp,
        v.country,
        v.location,
        v.referrer,
        v.sessionId,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [visits, searchQuery, visitFilter, nowTick]);

  // Filtered users (search works on users tab too)
  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return registeredUsers;
    return registeredUsers.filter((u) =>
      [u.name, u.email, u.username, u.lastDevice, u.lastBrowser, u.lastOs, u.lastIp, u.lastIsp]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [registeredUsers, searchQuery, nowTick]);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const ok = loginAdmin(username, password);
    if (ok) {
      setSessionUnlocked(true);
      try {
        sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
      } catch {
        // ignore
      }
      setUsername('');
      setPassword('');
    } else {
      setLoginError('Sai tên đăng nhập hoặc mật khẩu. Vui lòng thử lại.');
    }
  };

  const handleAdminLogout = async () => {
    setSessionUnlocked(false);
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // ignore
    }
    if (isAdmin) {
      await logout();
    }
  };

  const handleExportCsv = () => {
    if (filteredVisits.length === 0) return;
    const headers = [
      'Thời gian',
      'Nguồn dữ liệu',
      'Người truy cập',
      'Email',
      'Loại',
      'Trang',
      'Nguồn truy cập',
      'Thiết bị',
      'Trình duyệt',
      'Hệ điều hành',
      'Độ phân giải',
      'IP mạng',
      'Nhà mạng (ISP)',
      'Ước lượng theo IP',
      'Mã thiết bị',
    ];
    const escape = (val: string | undefined) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = filteredVisits.map((v) =>
      [
        formatFullDateTimeVi(v.timestamp),
        v.source === 'firestore' ? 'Firestore Server' : 'Chỉ máy này (chưa đồng bộ)',
        v.userName,
        v.userEmail,
        v.isAdmin ? 'Admin' : v.isLoggedIn ? 'Thành viên' : 'Khách vãng lai',
        v.pageTitle || v.path,
        v.referrer,
        v.device,
        v.browser,
        v.os,
        v.screen,
        v.ip,
        v.isp,
        v.location,
        v.sessionId,
      ]
        .map(escape)
        .join(',')
    );

    const csv = '\uFEFF' + [headers.map(escape).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `3covangoc-luot-truy-cap-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const renderDeviceIcon = (device: string) => {
    if (device === 'Mobile') return <Smartphone size={14} className="text-studio-gold" />;
    if (device === 'Tablet') return <Tablet size={14} className="text-amber-300" />;
    return <Monitor size={14} className="text-sky-400" />;
  };

  const hasPermissionIssue =
    visitsStatus.errorCode === 'permission-denied' ||
    usersStatus.errorCode === 'permission-denied' ||
    contactsStatus.errorCode === 'permission-denied';

  // --- LOGIN GATE ---
  if (!authenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-24 relative">
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-md studio-card rounded-3xl p-7 sm:p-9 relative overflow-hidden"
        >
          <div className="absolute -top-20 -right-20 w-52 h-52 bg-studio-red/15 rounded-full blur-3xl pointer-events-none" />

          <div className="text-center mb-7 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-studio-gold/15 border border-studio-gold/35 flex items-center justify-center mx-auto mb-4 text-studio-gold shadow-lg">
              <Shield size={26} />
            </div>
            <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-studio-gold mb-1.5">
              3COVANGOC Studio
            </p>
            <h1 className="text-2xl font-black uppercase tracking-tight text-white">
              Đăng nhập Admin
            </h1>
            <p className="text-xs text-neutral-400 mt-2">
              Xem dữ liệu thật người truy cập &amp; tài khoản đăng nhập trên Firestore
            </p>
          </div>

          {loginError && (
            <div className="mb-4 p-3 rounded-xl bg-red-950/80 border border-red-500/40 text-red-300 text-xs flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0 text-red-400" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4 relative z-10">
            <div>
              <label className="block text-[11px] uppercase font-bold tracking-wider text-neutral-300 mb-1.5">
                Tên đăng nhập
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500">
                  <UserIcon size={15} />
                </div>
                <input
                  type="text"
                  required
                  autoFocus
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Nhập tên đăng nhập admin..."
                  className="w-full bg-black/50 border border-white/15 rounded-xl pl-10 pr-4 py-3 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-studio-gold transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase font-bold tracking-wider text-neutral-300 mb-1.5">
                Mật khẩu
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500">
                  <Lock size={15} />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu..."
                  className="w-full bg-black/50 border border-white/15 rounded-xl pl-10 pr-10 py-3 text-sm text-white placeholder:text-neutral-600 focus:outline-none focus:border-studio-gold transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-500 hover:text-white cursor-pointer"
                  aria-label="Hiện hoặc ẩn mật khẩu"
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-studio-red hover:bg-studio-wine text-white text-xs font-bold uppercase tracking-[0.2em] rounded-xl transition-all shadow-lg shadow-studio-red/20 cursor-pointer flex items-center justify-center gap-2 mt-2"
            >
              <Shield size={15} />
              <span>Vào trang quản trị</span>
            </button>
          </form>

          <div className="mt-6 text-center relative z-10">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-studio-gold transition-colors"
            >
              <ArrowLeft size={13} />
              <span>Quay về trang chủ</span>
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  // --- AUTHENTICATED DASHBOARD ---
  return (
    <div className="min-h-screen pt-6 pb-24 px-4 sm:px-6 lg:px-10 relative z-10">
      <div className="max-w-7xl mx-auto">
        {/* Top Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 mb-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 mb-2">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-400 hover:text-studio-gold transition-colors"
              >
                <ArrowLeft size={13} />
                Trang chủ
              </Link>
              <span className="text-white/20">•</span>
              <span
                className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] px-2.5 py-0.5 rounded-full border ${
                  visitsStatus.connected
                    ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
                    : 'bg-red-500/10 border-red-400/35 text-red-300'
                }`}
              >
                {visitsStatus.connected ? (
                  <>
                    <CheckCircle2 size={11} />
                    Visits: Live Firestore
                  </>
                ) : (
                  <>
                    <CloudOff size={11} />
                    Visits: {visitsStatus.errorCode || 'Chưa kết nối'}
                  </>
                )}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] px-2.5 py-0.5 rounded-full border ${
                  usersStatus.connected
                    ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
                    : 'bg-red-500/10 border-red-400/35 text-red-300'
                }`}
              >
                {usersStatus.connected ? (
                  <>
                    <CheckCircle2 size={11} />
                    Users: Live ({registeredUsers.length})
                  </>
                ) : (
                  <>
                    <CloudOff size={11} />
                    Users: {usersStatus.errorCode || 'Lỗi'}
                  </>
                )}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black uppercase tracking-tight text-white flex items-center gap-3">
              <Shield className="text-studio-gold shrink-0" size={28} />
              <span>Quản trị &amp; Khách truy cập</span>
            </h1>
            <p className="text-xs sm:text-sm text-neutral-400 mt-1">
              Dữ liệu thật 100% từ Cloud Firestore — không tạo số liệu giả.
              {visitsStatus.lastSyncedAt ? (
                <span className="ml-2 text-neutral-500">
                  Đồng bộ lúc {formatTimeOnlyVi(visitsStatus.lastSyncedAt)}
                </span>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
              {isRefreshing ? 'Đang tải...' : 'Làm mới từ Server'}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredVisits.length === 0}
              className="px-3.5 py-2 rounded-xl bg-studio-gold/15 hover:bg-studio-gold/25 border border-studio-gold/40 text-xs font-semibold text-studio-gold flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-40"
            >
              <Download size={13} />
              Xuất CSV
            </button>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="px-3.5 py-2 rounded-xl bg-studio-red/15 hover:bg-studio-red border border-studio-red/40 text-xs font-semibold text-red-300 hover:text-white flex items-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut size={13} />
              Đăng xuất
            </button>
          </div>
        </div>

        {/* Refresh Feedback Banner */}
        {refreshFeedback && (
          <div
            className={`mb-5 p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              refreshFeedback.type === 'success'
                ? 'bg-emerald-950/70 border-emerald-500/35 text-emerald-200'
                : 'bg-red-950/70 border-red-500/35 text-red-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {refreshFeedback.type === 'success' ? (
                <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
              ) : (
                <AlertCircle size={15} className="shrink-0 text-red-400" />
              )}
              <span>{refreshFeedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setRefreshFeedback(null)}
              className="text-[11px] opacity-70 hover:opacity-100 cursor-pointer shrink-0"
            >
              Đóng
            </button>
          </div>
        )}

        {/* Firestore Permission Diagnostic Card (only shown when server actually denies access) */}
        {hasPermissionIssue && (
          <div className="mb-6 p-4 sm:p-5 rounded-2xl bg-red-950/60 border border-red-500/40 text-red-100">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-red-300 flex items-center gap-2">
                  <AlertCircle size={16} />
                  Chưa cập nhật Firestore Rules cho bảng <code>visits</code>
                </p>
                <p className="text-xs text-red-100/85 leading-relaxed max-w-3xl">
                  Đây là lý do <strong>điện thoại vào web nhưng máy tính không thấy</strong>:
                  Firebase đang chặn quyền đọc/ghi collection <code>/visits</code> (<code>permission-denied</code>),
                  nên dữ liệu hiện chỉ lưu tạm trên chính máy đó chứ chưa đồng bộ qua máy chủ.
                  Trong khi đó bảng <code>/users</code> vẫn ghi nhận tài khoản đăng nhập bình thường.
                </p>
                <p className="text-[11px] text-amber-200/90">
                  Cách sửa (15 giây): Mở <strong>Firebase Console → Project covangoc-f3167 → Firestore Database → Rules</strong>,
                  dán nội dung rules bên dưới và bấm <strong>Publish</strong>.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyRules}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedRules ? <Check size={14} /> : <Copy size={14} />}
                  {copiedRules ? 'Đã copy Rules!' : 'Copy Rules'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowRulesBox((v) => !v)}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
                >
                  {showRulesBox ? 'Ẩn Rules' : 'Xem Rules'}
                </button>
              </div>
            </div>

            {showRulesBox && (
              <pre className="mt-4 p-3.5 rounded-xl bg-black/70 border border-white/10 text-[11px] text-emerald-300 overflow-x-auto leading-relaxed">
                {FIRESTORE_RULES_SNIPPET}
              </pre>
            )}
          </div>
        )}

        {/* Summary Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 mb-6">
          <div className="studio-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between text-neutral-400 mb-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em]">
                Lượt truy cập
              </span>
              <Activity size={16} className="text-studio-gold" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {stats.totalVisits.toLocaleString('vi-VN')}
            </p>
            <p className="text-[11px] text-neutral-500 mt-1">
              {visitsStatus.connected
                ? `${stats.serverVisitsCount} từ server${stats.localOnlyCount ? ` · ${stats.localOnlyCount} chưa sync` : ''}`
                : 'Chỉ tạm trên máy này'}
            </p>
          </div>

          <div className="studio-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between text-neutral-400 mb-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em]">
                Khách duy nhất
              </span>
              <Users size={16} className="text-sky-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {stats.uniqueVisitors.toLocaleString('vi-VN')}
            </p>
            <p className="text-[11px] text-neutral-500 mt-1">Theo mã trình duyệt/thiết bị</p>
          </div>

          <div className="studio-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between text-neutral-400 mb-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em]">
                Hôm nay
              </span>
              <Clock size={16} className="text-emerald-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-emerald-300 tabular-nums">
              {stats.todayVisits.toLocaleString('vi-VN')}
            </p>
            <p className="text-[11px] text-neutral-500 mt-1">Lượt ghi nhận trong ngày</p>
          </div>

          <div className="studio-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between text-neutral-400 mb-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em]">
                Tài khoản thật
              </span>
              <UserIcon size={16} className="text-studio-red" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-studio-gold tabular-nums">
              {registeredUsers.length.toLocaleString('vi-VN')}
            </p>
            <p className="text-[11px] text-neutral-500 mt-1">
              {stats.loggedInVisits} lượt từ thành viên
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-4 mb-6">
          {[
            {
              id: 'visits' as AdminTab,
              label: `Lượt truy cập (${visits.length})`,
              icon: Activity,
            },
            {
              id: 'users' as AdminTab,
              label: `Tài khoản đăng nhập (${registeredUsers.length})`,
              icon: Users,
            },
            {
              id: 'contacts' as AdminTab,
              label: `Tin nhắn liên hệ (${contacts.length})`,
              icon: MessageSquare,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer border ${
                  active
                    ? 'bg-studio-red border-studio-red text-white shadow-lg shadow-studio-red/20'
                    : 'bg-white/5 border-white/10 text-neutral-400 hover:text-white hover:border-white/25'
                }`}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Shared Search & Filter Row */}
        {(activeTab === 'visits' || activeTab === 'users') && (
          <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between mb-4">
            <div className="relative flex-1 max-w-md">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  activeTab === 'visits'
                    ? 'Tìm theo tên, email, thiết bị, IP, nhà mạng...'
                    : 'Tìm theo tên, email, thiết bị đăng nhập...'
                }
                className="w-full bg-[#14110f] border border-white/15 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-studio-gold transition-colors"
              />
            </div>

            {activeTab === 'visits' && (
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: 'Tất cả' },
                    { id: 'today', label: 'Hôm nay' },
                    { id: 'logged_in', label: 'Đã đăng nhập' },
                    { id: 'guest', label: 'Khách vãng lai' },
                  ] as { id: VisitFilter; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setVisitFilter(f.id)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                      visitFilter === f.id
                        ? 'bg-studio-gold/15 border-studio-gold text-studio-gold'
                        : 'bg-white/5 border-white/10 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}

                {visits.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(true)}
                    className="ml-1 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-red-950/50 hover:bg-studio-red border border-red-500/30 text-red-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 size={12} />
                    Xóa tất cả
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 1: VISITOR LOGS */}
        {activeTab === 'visits' && (
          <div className="space-y-3">
            {/* Honest note about IP geolocation */}
            <p className="text-[11px] text-neutral-500 flex items-center gap-1.5">
              <Info size={13} className="shrink-0 text-neutral-400" />
              <span>
                Vị trí hiển thị bên dưới là ước lượng theo IP/nhà mạng (4G/Wi-Fi có thể hiện tỉnh/TP đặt trạm chủ ISP, không phải GPS chính xác).
              </span>
            </p>

            {filteredVisits.length === 0 ? (
              <div className="studio-card rounded-2xl p-12 text-center">
                <Activity size={32} className="text-neutral-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-white mb-1">
                  Chưa có lượt truy cập phù hợp
                </p>
                <p className="text-xs text-neutral-400">
                  Mở website bằng điện thoại hoặc máy tính rồi bấm{' '}
                  <strong>Làm mới từ Server</strong> để kiểm tra.
                </p>
              </div>
            ) : (
              <div className="studio-card rounded-2xl overflow-hidden">
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-400 bg-black/25">
                        <th className="py-3.5 px-4">Người truy cập</th>
                        <th className="py-3.5 px-4">Trang xem &amp; Nguồn</th>
                        <th className="py-3.5 px-4">Thiết bị / Trình duyệt</th>
                        <th className="py-3.5 px-4">IP / Nhà mạng</th>
                        <th className="py-3.5 px-4">Thời gian</th>
                        <th className="py-3.5 px-4 text-right">Xóa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-xs">
                      {filteredVisits.map((v) => {
                        const visitsCount = visitCountBySession.get(v.sessionId) || 1;
                        return (
                          <tr
                            key={v.id}
                            className="hover:bg-white/[0.03] transition-colors"
                          >
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <div className="w-9 h-9 rounded-full overflow-hidden border border-white/15 bg-neutral-900 shrink-0 flex items-center justify-center text-xs font-bold text-neutral-300">
                                  {v.userAvatar ? (
                                    <img
                                      src={v.userAvatar}
                                      alt={v.userName}
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                      }}
                                    />
                                  ) : (
                                    <UserIcon size={15} className="text-neutral-500" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-bold text-white truncate max-w-[160px]">
                                      {v.userName}
                                    </span>
                                    {v.isAdmin ? (
                                      <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 text-[9px] font-bold uppercase">
                                        Admin
                                      </span>
                                    ) : v.isLoggedIn ? (
                                      <span className="px-1.5 py-0.5 rounded bg-studio-gold/15 text-studio-gold text-[9px] font-bold uppercase">
                                        Thành viên
                                      </span>
                                    ) : (
                                      <span className="px-1.5 py-0.5 rounded bg-white/10 text-neutral-400 text-[9px] font-semibold uppercase">
                                        Khách
                                      </span>
                                    )}
                                    {v.source !== 'firestore' && (
                                      <span
                                        className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-300 text-[9px] font-semibold"
                                        title="Bản ghi này chưa đồng bộ lên Firestore"
                                      >
                                        Chỉ máy này
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-neutral-500 truncate max-w-[200px]">
                                    {v.userEmail || `Mã: ${v.sessionId.slice(0, 12)}`}
                                    {visitsCount > 1 && (
                                      <span className="ml-1.5 text-emerald-400/90">
                                        • {visitsCount} lần
                                      </span>
                                    )}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-white">
                                {v.pageTitle || v.path}
                              </p>
                              <p className="text-[11px] text-neutral-500 flex items-center gap-1 mt-0.5">
                                <Globe size={11} />
                                {v.referrer || 'Trực tiếp'}
                              </p>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-1.5 text-white font-medium">
                                {renderDeviceIcon(v.device)}
                                <span>{v.device}</span>
                                <span className="text-neutral-500">• {v.os}</span>
                              </div>
                              <p className="text-[11px] text-neutral-500 mt-0.5">
                                {v.browser}
                                {v.screen ? ` · ${v.screen}` : ''}
                              </p>
                            </td>

                            <td className="py-3.5 px-4">
                              {v.ip || v.isp || v.location ? (
                                <div className="space-y-0.5">
                                  <p className="font-mono text-[11px] text-neutral-200 flex items-center gap-1">
                                    <Wifi size={11} className="text-neutral-500 shrink-0" />
                                    {v.ip || 'Chưa rõ IP'}
                                  </p>
                                  {v.isp && (
                                    <p className="text-[11px] text-neutral-400 truncate max-w-[190px]">
                                      {v.isp}
                                    </p>
                                  )}
                                  {v.location && (
                                    <p
                                      className="text-[10px] text-neutral-500 truncate max-w-[190px]"
                                      title="Ước lượng theo địa chỉ IP của nhà mạng, không phải vị trí GPS chính xác"
                                    >
                                      Vùng IP: {v.location}
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <span className="text-neutral-600 text-[11px]">
                                  Không thu thập được
                                </span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className="font-semibold text-studio-gold">
                                {formatRelativeTimeVi(v.timestamp)}
                              </p>
                              <p className="text-[11px] text-neutral-500 mt-0.5">
                                {formatFullDateTimeVi(v.timestamp)}
                              </p>
                            </td>

                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => setDeleteTargetId(v.id)}
                                className="p-2 rounded-lg text-neutral-500 hover:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                                title="Xóa dòng này"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Card List */}
                <div className="md:hidden divide-y divide-white/10">
                  {filteredVisits.map((v) => (
                    <div key={v.id} className="p-4 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-full overflow-hidden border border-white/15 bg-neutral-900 shrink-0 flex items-center justify-center">
                            {v.userAvatar ? (
                              <img
                                src={v.userAvatar}
                                alt={v.userName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <UserIcon size={14} className="text-neutral-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-bold text-white truncate">{v.userName}</p>
                              {v.source !== 'firestore' && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[9px]">
                                  Chỉ máy này
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-studio-gold">
                              {formatRelativeTimeVi(v.timestamp)} ·{' '}
                              <span className="text-neutral-500">
                                {formatFullDateTimeVi(v.timestamp)}
                              </span>
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetId(v.id)}
                          className="p-1.5 text-neutral-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[11px] text-neutral-400 bg-black/25 rounded-xl p-2.5">
                        <div>
                          <span className="text-neutral-500 block">Trang</span>
                          <span className="text-white font-medium">{v.pageTitle || v.path}</span>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">Thiết bị</span>
                          <span className="text-white font-medium">
                            {v.device} · {v.os} · {v.browser}
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">IP mạng</span>
                          <span className="text-neutral-200 font-mono">
                            {v.ip || 'Không rõ'}
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">Nhà mạng / Vùng IP</span>
                          <span className="text-neutral-200 truncate block">
                            {v.isp || v.location || 'Không rõ'}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: REGISTERED & LOGGED-IN USERS (REAL FIRESTORE DATA) */}
        {activeTab === 'users' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredUsers.length === 0 ? (
              <div className="col-span-full studio-card rounded-2xl p-12 text-center">
                <Users size={30} className="text-neutral-600 mx-auto mb-3" />
                <p className="text-sm text-neutral-400">
                  {usersStatus.connected
                    ? 'Chưa có tài khoản thành viên nào trên Firestore.'
                    : usersStatus.errorMessage || 'Không tải được danh sách tài khoản.'}
                </p>
              </div>
            ) : (
              filteredUsers.map((u) => {
                const lastActive = u.lastSeenAt || u.updatedAt || 0;
                return (
                  <div
                    key={u.id}
                    className="studio-card rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-center gap-3.5">
                      <img
                        src={u.avatar || '/images/logo.png'}
                        alt={u.name}
                        className="w-12 h-12 rounded-xl object-cover border border-white/15 bg-neutral-900 shrink-0"
                        onError={(e) => {
                          e.currentTarget.src = '/images/logo.png';
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-white truncate">{u.name}</h3>
                          {u.role === 'admin' && (
                            <span className="px-1.5 py-0.5 rounded bg-studio-gold/20 text-studio-gold text-[9px] font-bold uppercase">
                              Admin
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-neutral-400 truncate flex items-center gap-1 mt-0.5">
                          <Mail size={10} />
                          {u.email}
                        </p>
                        {u.username ? (
                          <p className="text-[10px] text-neutral-500 truncate">
                            @{u.username}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-white/10 text-[11px] space-y-1 text-neutral-400">
                      <p className="flex items-center justify-between gap-2">
                        <span className="text-neutral-500">Hoạt động gần nhất</span>
                        <span className="text-studio-gold font-semibold text-right">
                          {lastActive ? formatRelativeTimeVi(lastActive) : 'Chưa ghi nhận'}
                        </span>
                      </p>
                      {lastActive ? (
                        <p className="text-[10px] text-neutral-500 text-right">
                          {formatFullDateTimeVi(lastActive)}
                        </p>
                      ) : null}
                      {u.lastDevice || u.lastBrowser || u.lastOs ? (
                        <p className="flex items-center gap-1.5 text-neutral-300 pt-1">
                          {renderDeviceIcon(u.lastDevice || 'Desktop')}
                          <span className="truncate">
                            {[u.lastDevice, u.lastOs, u.lastBrowser]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </p>
                      ) : null}
                      {u.lastPageTitle ? (
                        <p className="text-[10px] text-neutral-400 truncate">
                          Trang: <span className="text-white">{u.lastPageTitle}</span>
                        </p>
                      ) : null}
                      {u.lastIp || u.lastIsp ? (
                        <p className="text-[10px] text-neutral-500 font-mono truncate">
                          {[u.lastIp, u.lastIsp].filter(Boolean).join(' · ')}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: CONTACT MESSAGES */}
        {activeTab === 'contacts' && (
          <div className="space-y-4">
            {contacts.length === 0 ? (
              <div className="studio-card rounded-2xl p-12 text-center">
                <MessageSquare size={30} className="text-neutral-600 mx-auto mb-3" />
                <p className="text-sm text-neutral-400">
                  {contactsStatus.connected
                    ? 'Chưa có tin nhắn liên hệ nào được gửi.'
                    : contactsStatus.errorMessage || 'Không tải được tin nhắn liên hệ.'}
                </p>
              </div>
            ) : (
              contacts.map((msg) => (
                <div key={msg.id} className="studio-card rounded-2xl p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <div>
                      <h3 className="text-sm font-bold text-white">{msg.name}</h3>
                      <p className="text-xs text-studio-gold">{msg.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold uppercase tracking-wider text-neutral-300">
                        {msg.service}
                      </span>
                      <span className="text-[11px] text-neutral-500">
                        {formatFullDateTimeVi(msg.timestamp)}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed whitespace-pre-wrap border-l-2 border-studio-gold/40 pl-3">
                    {msg.message}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Confirm delete single entry */}
      <ConfirmModal
        isOpen={Boolean(deleteTargetId)}
        title="Xóa lượt truy cập này?"
        message="Bạn có chắc chắn muốn xóa bản ghi lượt truy cập này khỏi danh sách?"
        confirmText="Xóa"
        cancelText="Hủy"
        onConfirm={async () => {
          if (deleteTargetId) {
            await deleteVisitLog(deleteTargetId);
            setVisits((prev) => prev.filter((item) => item.id !== deleteTargetId));
          }
          setDeleteTargetId(null);
        }}
        onCancel={() => setDeleteTargetId(null)}
      />

      {/* Confirm clear all logs */}
      <ConfirmModal
        isOpen={showClearConfirm}
        title="Xóa toàn bộ lịch sử truy cập?"
        message="Tất cả các dòng nhật ký truy cập trên hệ thống sẽ bị xóa và không thể khôi phục."
        confirmText="Xóa tất cả"
        cancelText="Hủy"
        onConfirm={async () => {
          await clearAllVisitLogs();
          setVisits([]);
          setShowClearConfirm(false);
        }}
        onCancel={() => setShowClearConfirm(false)}
      />
    </div>
  );
}
