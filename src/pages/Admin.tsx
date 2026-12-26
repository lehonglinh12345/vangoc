import React, { useEffect, useMemo, useState } from 'react';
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
  MapPin,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  CloudOff,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  subscribeToVisits,
  subscribeToRegisteredUsers,
  subscribeToContactInquiries,
  deleteVisitLog,
  clearAllVisitLogs,
  formatRelativeTimeVi,
  formatFullDateTimeVi,
} from '../services/visitorTracker';
import {
  VisitLog,
  RegisteredUserSummary,
  ContactInquiryRecord,
} from '../types';
import ConfirmModal from '../components/ConfirmModal';

type AdminTab = 'visits' | 'users' | 'contacts';
type VisitFilter = 'all' | 'logged_in' | 'guest' | 'today';

const ADMIN_SESSION_KEY = '3covangoc_admin_auth';

function isToday(timestamp: number): boolean {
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
  const [firestoreConnected, setFirestoreConnected] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshSeed, setRefreshSeed] = useState(0);

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [visitFilter, setVisitFilter] = useState<VisitFilter>('all');

  // Modals
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());

  // Periodically refresh relative timestamps ("2 phút trước")
  useEffect(() => {
    if (!authenticated) return;
    const timer = setInterval(() => setNowTick(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [authenticated]);

  // Subscribe to real-time data once authenticated
  useEffect(() => {
    if (!authenticated) return;

    const unsubVisits = subscribeToVisits((list, connected) => {
      setVisits(list);
      setFirestoreConnected(connected);
      setIsRefreshing(false);
    });

    const unsubUsers = subscribeToRegisteredUsers((list) => {
      setRegisteredUsers(list);
    });

    const unsubContacts = subscribeToContactInquiries((list) => {
      setContacts(list);
    });

    return () => {
      unsubVisits();
      unsubUsers();
      unsubContacts();
    };
  }, [authenticated, refreshSeed]);

  // Count visits per sessionId so we can mark returning visitors
  const visitCountBySession = useMemo(() => {
    const map = new Map<string, number>();
    visits.forEach((v) => {
      map.set(v.sessionId, (map.get(v.sessionId) || 0) + 1);
    });
    return map;
  }, [visits]);

  // Computed stats
  const stats = useMemo(() => {
    const totalVisits = visits.length;
    const uniqueVisitors = new Set(visits.map((v) => v.sessionId)).size;
    const todayVisits = visits.filter((v) => isToday(v.timestamp)).length;
    const loggedInVisits = visits.filter((v) => v.isLoggedIn).length;
    return { totalVisits, uniqueVisitors, todayVisits, loggedInVisits };
  }, [visits]);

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

  const handleRefresh = () => {
    setIsRefreshing(true);
    setRefreshSeed((s) => s + 1);
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const handleExportCsv = () => {
    if (filteredVisits.length === 0) return;
    const headers = [
      'Thời gian',
      'Người truy cập',
      'Email',
      'Loại',
      'Trang',
      'Nguồn',
      'Thiết bị',
      'Trình duyệt',
      'Hệ điều hành',
      'Độ phân giải',
      'IP',
      'Vị trí',
      'Mã khách',
    ];
    const escape = (val: string | undefined) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = filteredVisits.map((v) =>
      [
        formatFullDateTimeVi(v.timestamp),
        v.userName,
        v.userEmail,
        v.isLoggedIn ? 'Thành viên' : 'Khách vãng lai',
        v.pageTitle || v.path,
        v.referrer,
        v.device,
        v.browser,
        v.os,
        v.screen,
        v.ip,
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

  const renderDeviceIcon = (device: VisitLog['device']) => {
    if (device === 'Mobile') return <Smartphone size={14} className="text-studio-gold" />;
    if (device === 'Tablet') return <Tablet size={14} className="text-amber-300" />;
    return <Monitor size={14} className="text-sky-400" />;
  };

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
              Khu vực quản trị & xem thống kê người truy cập website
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
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 mb-8">
          <div>
            <div className="flex flex-wrap items-center gap-3 mb-2">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-neutral-400 hover:text-studio-gold transition-colors"
              >
                <ArrowLeft size={13} />
                Trang chủ
              </Link>
              <span className="text-white/20">•</span>
              <span
                className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] px-2.5 py-0.5 rounded-full border ${
                  firestoreConnected
                    ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300'
                    : 'bg-amber-500/10 border-amber-400/30 text-amber-300'
                }`}
              >
                {firestoreConnected ? (
                  <>
                    <CheckCircle2 size={11} />
                    Đồng bộ Firestore Live
                  </>
                ) : (
                  <>
                    <CloudOff size={11} />
                    Dữ liệu cục bộ
                  </>
                )}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black uppercase tracking-tight text-white flex items-center gap-3">
              <Shield className="text-studio-gold shrink-0" size={28} />
              <span>Quản trị &amp; Khách truy cập</span>
            </h1>
            <p className="text-xs sm:text-sm text-neutral-400 mt-1">
              Theo dõi theo thời gian thực ai đã vào website, thiết bị, trang xem và tài khoản thành viên.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRefresh}
              className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-neutral-200 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
              Làm mới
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
              Đăng xuất Admin
            </button>
          </div>
        </div>

        {/* Summary Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5 mb-8">
          <div className="studio-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between text-neutral-400 mb-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em]">
                Tổng lượt vào
              </span>
              <Activity size={16} className="text-studio-gold" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {stats.totalVisits.toLocaleString('vi-VN')}
            </p>
            <p className="text-[11px] text-neutral-500 mt-1">Tất cả lượt ghi nhận</p>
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
            <p className="text-[11px] text-neutral-500 mt-1">Theo thiết bị / trình duyệt</p>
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
            <p className="text-[11px] text-neutral-500 mt-1">Lượt truy cập trong ngày</p>
          </div>

          <div className="studio-card rounded-2xl p-4 sm:p-5">
            <div className="flex items-center justify-between text-neutral-400 mb-3">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em]">
                Thành viên
              </span>
              <UserIcon size={16} className="text-studio-red" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-studio-gold tabular-nums">
              {stats.loggedInVisits.toLocaleString('vi-VN')}
            </p>
            <p className="text-[11px] text-neutral-500 mt-1">
              {registeredUsers.length} tài khoản đã đăng ký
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
              label: `Tài khoản (${registeredUsers.length})`,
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

        {/* TAB 1: VISITOR LOGS */}
        {activeTab === 'visits' && (
          <div className="space-y-4">
            {/* Search & Filters */}
            <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm theo tên, email, IP, vị trí, thiết bị, trang..."
                  className="w-full bg-[#14110f] border border-white/15 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-studio-gold transition-colors"
                />
              </div>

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
            </div>

            {/* Table / Empty state */}
            {filteredVisits.length === 0 ? (
              <div className="studio-card rounded-2xl p-12 text-center">
                <Activity size={32} className="text-neutral-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-white mb-1">
                  Chưa có lượt truy cập phù hợp
                </p>
                <p className="text-xs text-neutral-400">
                  Mỗi khi ai đó mở website hoặc chuyển trang, thông tin sẽ tự động hiện tại đây.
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
                        <th className="py-3.5 px-4">IP / Vị trí</th>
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
                                    {v.isLoggedIn ? (
                                      <span className="px-1.5 py-0.5 rounded bg-studio-gold/15 text-studio-gold text-[9px] font-bold uppercase">
                                        Thành viên
                                      </span>
                                    ) : (
                                      <span className="px-1.5 py-0.5 rounded bg-white/10 text-neutral-400 text-[9px] font-semibold uppercase">
                                        Khách
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-neutral-500 truncate max-w-[190px]">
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
                              {v.ip || v.location ? (
                                <div>
                                  <p className="font-mono text-[11px] text-neutral-200">
                                    {v.ip || 'Ẩn IP'}
                                  </p>
                                  {v.location && (
                                    <p className="text-[11px] text-neutral-500 flex items-center gap-1 mt-0.5">
                                      <MapPin size={10} />
                                      {v.location}
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <span className="text-neutral-600 text-[11px]">
                                  Không rõ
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
                            <p className="font-bold text-white truncate">{v.userName}</p>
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
                            {v.device} · {v.browser}
                          </span>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">Nguồn</span>
                          <span className="text-neutral-200">{v.referrer || 'Trực tiếp'}</span>
                        </div>
                        <div>
                          <span className="text-neutral-500 block">Vị trí / IP</span>
                          <span className="text-neutral-200">
                            {v.location || v.ip || 'Không rõ'}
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

        {/* TAB 2: REGISTERED USERS */}
        {activeTab === 'users' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {registeredUsers.length === 0 ? (
              <div className="col-span-full studio-card rounded-2xl p-12 text-center">
                <Users size={30} className="text-neutral-600 mx-auto mb-3" />
                <p className="text-sm text-neutral-400">
                  Chưa có tài khoản thành viên nào được lưu trên Firestore.
                </p>
              </div>
            ) : (
              registeredUsers.map((u) => (
                <div
                  key={u.id}
                  className="studio-card rounded-2xl p-4 flex items-center gap-3.5"
                >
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
                    {u.updatedAt ? (
                      <p className="text-[10px] text-neutral-500 mt-1">
                        Hoạt động: {formatRelativeTimeVi(u.updatedAt)}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))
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
                  Chưa có tin nhắn liên hệ nào được gửi.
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
