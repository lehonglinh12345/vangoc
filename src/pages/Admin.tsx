import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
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
  Bot,
  Sparkles,
  Fingerprint,
  X,
  ShieldAlert,
  ShieldCheck,
  Layers,
  List,
  Compass,
  MousePointerClick,
  ArrowUpDown,
  Link2,
  UserCheck,
  Laptop,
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
  formatDurationVi,
  getPageLabel,
  isVisitOnlineNow,
  enrichVisitsWithIdentityLinks,
  groupVisitsByVisitor,
  isOwnerDeviceEnabled,
  setOwnerDeviceEnabled,
  FIRESTORE_RULES_SNIPPET,
} from '../services/visitorTracker';
import { getSourceChannelLabel } from '../services/visitorDetection';
import {
  VisitLog,
  GroupedVisitorSummary,
  RegisteredUserSummary,
  ContactInquiryRecord,
  CollectionSyncState,
} from '../types';
import ConfirmModal from '../components/ConfirmModal';

type AdminTab = 'visits' | 'users' | 'contacts';
type VisitViewMode = 'people' | 'logs';
type VisitFilter =
  | 'human'
  | 'online'
  | 'today'
  | 'logged_in'
  | 'new'
  | 'returning'
  | 'bot'
  | 'admin'
  | 'all';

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

function getConfidenceBadge(score?: number, trafficType?: string) {
  if (trafficType === 'admin') {
    return {
      label: 'Admin',
      className: 'bg-red-500/15 border-red-400/35 text-red-300',
    };
  }
  if (trafficType === 'bot') {
    return {
      label: 'Bot / Preview',
      className: 'bg-purple-500/15 border-purple-400/35 text-purple-300',
    };
  }
  if (trafficType === 'suspected_bot') {
    return {
      label: `Nghi bot (${score ?? 0}%)`,
      className: 'bg-amber-500/15 border-amber-400/35 text-amber-300',
    };
  }
  const s = typeof score === 'number' ? score : 55;
  if (s >= 80) {
    return {
      label: `${s}% người thật`,
      className: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300',
    };
  }
  if (s >= 60) {
    return {
      label: `${s}% tin cậy`,
      className: 'bg-sky-500/15 border-sky-400/30 text-sky-300',
    };
  }
  return {
    label: `${s}% sơ bộ`,
    className: 'bg-white/10 border-white/15 text-neutral-300',
  };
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

  // Owner device flag
  const [ownerMarked, setOwnerMarked] = useState<boolean>(() =>
    isOwnerDeviceEnabled()
  );

  // Login form state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>('visits');
  const [viewMode, setViewMode] = useState<VisitViewMode>('people');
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
  const [visitFilter, setVisitFilter] = useState<VisitFilter>('human');

  // Detail modal state
  const [selectedVisit, setSelectedVisit] = useState<VisitLog | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<GroupedVisitorSummary | null>(null);

  // Confirm modals
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(Date.now());

  // Periodically refresh online presence & relative timestamps
  useEffect(() => {
    if (!authenticated) return;
    const timer = setInterval(() => setNowTick(Date.now()), 10_000);
    return () => clearInterval(timer);
  }, [authenticated]);

  // Escape key closes detail modal
  useEffect(() => {
    if (!selectedVisit && !selectedGroup) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedVisit(null);
        setSelectedGroup(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedVisit, selectedGroup]);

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

  // Toggle owner device marker
  const handleToggleOwnerDevice = () => {
    const next = !ownerMarked;
    setOwnerDeviceEnabled(next);
    setOwnerMarked(next);
    setRefreshFeedback({
      type: 'success',
      text: next
        ? 'Đã đánh dấu trình duyệt này là máy Admin — các lượt vào tiếp theo từ máy này sẽ được tách khỏi số liệu khách thật.'
        : 'Đã bỏ đánh dấu máy Admin — các lượt vào tiếp theo từ máy này sẽ được ghi nhận như khách để bạn kiểm tra.',
    });
  };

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

  // Enrich visits with honest cross-visit same-device member hints
  const enrichedVisits = useMemo(
    () => enrichVisitsWithIdentityLinks(visits),
    [visits]
  );

  // Smart grouped visitor summaries
  const groupedVisitors = useMemo(
    () => groupVisitsByVisitor(enrichedVisits, nowTick),
    [enrichedVisits, nowTick]
  );

  // Accurate human-first stats & insights
  const stats = useMemo(() => {
    const isAdminOrOwner = (v: VisitLog) =>
      Boolean(v.isAdmin || v.isOwnerDevice || v.trafficType === 'admin');
    const isBot = (v: VisitLog) =>
      v.trafficType === 'bot' || v.trafficType === 'suspected_bot';

    const humanVisits = enrichedVisits.filter((v) => !isAdminOrOwner(v) && !isBot(v));
    const botVisits = enrichedVisits.filter((v) => !isAdminOrOwner(v) && isBot(v));
    const adminVisits = enrichedVisits.filter((v) => isAdminOrOwner(v));
    const localOnlyCount = enrichedVisits.filter((v) => v.source !== 'firestore').length;

    const humanGroups = groupedVisitors.filter((g) => g.trafficType === 'human');
    const onlineGroups = humanGroups.filter((g) => g.isOnlineNow);
    const returningGroups = humanGroups.filter((g) => g.isReturning);
    const newGroups = humanGroups.filter((g) => !g.isReturning);

    const distinctDevices = new Set(humanVisits.map((v) => v.sessionId)).size;
    const distinctSessions = new Set(
      humanVisits.map((v) => v.visitSessionId || v.sessionId)
    ).size;

    const todayHumanViews = humanVisits.filter((v) => isToday(v.timestamp)).length;
    const engagedTimes = humanVisits
      .map((v) => v.activeSeconds || 0)
      .filter((s) => s > 0);
    const avgActiveSeconds =
      engagedTimes.length > 0
        ? Math.round(
            engagedTimes.reduce((a, b) => a + b, 0) / engagedTimes.length
          )
        : 0;

    // Top sources (by unique session entry source)
    const sourceSessionSeen = new Set<string>();
    const sourceCounts = new Map<string, number>();
    for (const v of humanVisits) {
      const sid = v.visitSessionId || v.sessionId;
      if (sourceSessionSeen.has(sid)) continue;
      sourceSessionSeen.add(sid);
      const src = v.sessionSource || v.referrer || 'Trực tiếp';
      sourceCounts.set(src, (sourceCounts.get(src) || 0) + 1);
    }
    const topSources = Array.from(sourceCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    // Device split across human groups
    const devCounts = { Mobile: 0, Desktop: 0, Tablet: 0 };
    for (const g of humanGroups) {
      devCounts[g.device] = (devCounts[g.device] || 0) + 1;
    }

    const vpnCount = humanGroups.filter((g) => Boolean(g.networkHint)).length;

    return {
      onlineNow: onlineGroups.length,
      uniquePeople: humanGroups.length,
      distinctDevices,
      distinctSessions,
      humanPageViews: humanVisits.length,
      todayHumanViews,
      returningPeople: returningGroups.length,
      newPeople: newGroups.length,
      returningPct:
        humanGroups.length > 0
          ? Math.round((returningGroups.length / humanGroups.length) * 100)
          : 0,
      botVisitsCount: botVisits.length,
      adminVisitsCount: adminVisits.length,
      localOnlyCount,
      serverVisitsCount: enrichedVisits.filter((v) => v.source === 'firestore').length,
      avgActiveSeconds,
      topSources,
      devCounts,
      vpnCount,
    };
  }, [enrichedVisits, groupedVisitors]);

  // Filter individual logs
  const filteredVisits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedVisits.filter((v) => {
      const isAdminRow = Boolean(
        v.isAdmin || v.isOwnerDevice || v.trafficType === 'admin'
      );
      const isBotRow =
        v.trafficType === 'bot' || v.trafficType === 'suspected_bot';

      if (visitFilter === 'human' && (isAdminRow || isBotRow)) return false;
      if (visitFilter === 'online' && (!isVisitOnlineNow(v, nowTick) || isBotRow)) return false;
      if (visitFilter === 'today' && (!isToday(v.timestamp) || isAdminRow || isBotRow)) return false;
      if (visitFilter === 'logged_in' && (!v.isLoggedIn || isAdminRow)) return false;
      if (visitFilter === 'new' && (v.isReturning || isAdminRow || isBotRow)) return false;
      if (visitFilter === 'returning' && (!v.isReturning || isAdminRow || isBotRow)) return false;
      if (visitFilter === 'bot' && !isBotRow) return false;
      if (visitFilter === 'admin' && !isAdminRow) return false;

      if (!q) return true;
      const haystack = [
        v.userName,
        v.userEmail,
        v.linkedAccountHint?.userName,
        v.path,
        v.pageTitle,
        v.device,
        v.deviceModel,
        v.browser,
        v.os,
        v.ip,
        v.isp,
        v.rawIsp,
        v.country,
        v.location,
        v.networkHint,
        v.referrer,
        v.sessionSource,
        v.utmSource,
        v.utmCampaign,
        v.clickIdType,
        v.botName,
        v.sessionId,
        v.fingerprintHash,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [enrichedVisits, searchQuery, visitFilter, nowTick]);

  // Filter grouped visitors
  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groupedVisitors.filter((g) => {
      const isAdminGroup = g.trafficType === 'admin';
      const isBotGroup =
        g.trafficType === 'bot' || g.trafficType === 'suspected_bot';

      if (visitFilter === 'human' && (isAdminGroup || isBotGroup)) return false;
      if (visitFilter === 'online' && (!g.isOnlineNow || isBotGroup)) return false;
      if (visitFilter === 'today' && (!isToday(g.lastSeenAt) || isAdminGroup || isBotGroup)) return false;
      if (visitFilter === 'logged_in' && (!g.isLoggedIn && !g.linkedFromSameDevice)) return false;
      if (visitFilter === 'new' && (g.isReturning || isAdminGroup || isBotGroup)) return false;
      if (visitFilter === 'returning' && (!g.isReturning || isAdminGroup || isBotGroup)) return false;
      if (visitFilter === 'bot' && !isBotGroup) return false;
      if (visitFilter === 'admin' && !isAdminGroup) return false;

      if (!q) return true;
      const haystack = [
        g.displayName,
        g.userEmail,
        g.deviceSummary,
        g.deviceModel,
        g.os,
        g.browser,
        g.ip,
        g.isp,
        g.location,
        g.networkHint,
        g.entrySource,
        g.botName,
        g.lastPageTitle,
        ...g.pagesVisited,
        ...g.visitorIds,
        ...g.fingerprintHashes,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [groupedVisitors, searchQuery, visitFilter]);

  // Filtered registered users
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
      'Phân loại',
      'Tin cậy người thật (%)',
      'Tên Bot (nếu có)',
      'Đang online',
      'Người truy cập',
      'Liên kết cùng thiết bị',
      'Email',
      'Loại người dùng',
      'Khách quay lại',
      'Lần truy cập #',
      'Trang xem',
      'Số trang trong phiên',
      'Nguồn gốc phiên',
      'Kênh truy cập',
      'Referrer trực tiếp',
      'UTM Source',
      'UTM Medium',
      'UTM Campaign',
      'Click ID',
      'Thời gian đọc thực tế (giây)',
      'Tổng thời gian (giây)',
      'Cuộn tối đa (%)',
      'Có tương tác',
      'Thiết bị',
      'Model thiết bị',
      'Trình duyệt',
      'In-App Browser',
      'Hệ điều hành',
      'Nguồn nhận diện',
      'Màn hình',
      'Múi giờ',
      'Loại mạng',
      'IP mạng',
      'Phiên bản IP',
      'Nhà mạng (ISP)',
      'ASN',
      'Ước lượng theo IP',
      'Cảnh báo mạng/VPN',
      'Mã thiết bị',
      'Mã phiên',
      'Dấu vân tay mềm',
    ];
    const escape = (val: string | number | boolean | undefined) =>
      `"${String(val ?? '').replace(/"/g, '""')}"`;

    const rows = filteredVisits.map((v) =>
      [
        formatFullDateTimeVi(v.timestamp),
        v.source === 'firestore' ? 'Firestore Server' : 'Chỉ máy này (chưa sync)',
        v.trafficType || 'human',
        v.humanConfidence ?? '',
        v.botName || '',
        isVisitOnlineNow(v, nowTick) ? 'Online' : v.presenceState || '',
        v.userName,
        v.linkedAccountHint
          ? `${v.linkedAccountHint.userName} (${v.linkedAccountHint.matchType})`
          : '',
        v.userEmail,
        v.isOwnerDevice
          ? 'Máy Admin'
          : v.isAdmin
          ? 'Admin'
          : v.isLoggedIn
          ? 'Thành viên'
          : 'Khách vãng lai',
        v.isReturning ? 'Quay lại' : 'Mới',
        v.visitNumber || 1,
        v.pageTitle || v.path,
        v.sessionPageCount || 1,
        v.sessionSource || v.referrer,
        getSourceChannelLabel(v.sourceChannel),
        v.referrer,
        v.utmSource || '',
        v.utmMedium || '',
        v.utmCampaign || '',
        v.clickIdType || '',
        v.activeSeconds ?? '',
        v.durationSeconds ?? '',
        v.maxScrollDepth ?? '',
        v.hasInteracted ? 'Có' : 'Chưa',
        v.device,
        v.deviceModel || '',
        v.browser,
        v.isInAppBrowser ? v.inAppName || 'Có' : 'Không',
        v.os,
        v.uaSource || '',
        v.screen,
        v.timezone || '',
        v.connectionType || '',
        v.ip || '',
        v.ipVersion || '',
        v.isp || '',
        v.asn || '',
        v.location || '',
        v.networkHint || '',
        v.sessionId,
        v.visitSessionId || '',
        v.fingerprintHash || '',
      ]
        .map(escape)
        .join(',')
    );

    const csv = '\uFEFF' + [headers.map(escape).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `3covangoc-khach-truy-cap-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const renderDeviceIcon = (device: string) => {
    if (device === 'Mobile') return <Smartphone size={14} className="text-studio-gold shrink-0" />;
    if (device === 'Tablet') return <Tablet size={14} className="text-amber-300 shrink-0" />;
    return <Monitor size={14} className="text-sky-400 shrink-0" />;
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
              Hệ thống nhận diện thông minh người truy cập &amp; tài khoản đăng nhập trên Firestore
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

  const totalDevices =
    stats.devCounts.Mobile + stats.devCounts.Desktop + stats.devCounts.Tablet;
  const pct = (n: number) =>
    totalDevices > 0 ? Math.round((n / totalDevices) * 100) : 0;

  // --- AUTHENTICATED DASHBOARD ---
  return (
    <div className="min-h-screen pt-6 pb-24 px-4 sm:px-6 lg:px-10 relative z-10">
      <div className="max-w-7xl mx-auto">
        {/* Top Bar */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-5 mb-6">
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
                    Visits: Live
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
                    Users: {registeredUsers.length}
                  </>
                ) : (
                  <>
                    <CloudOff size={11} />
                    Users: {usersStatus.errorCode || 'Lỗi'}
                  </>
                )}
              </span>

              {stats.onlineNow > 0 && (
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] px-2.5 py-0.5 rounded-full border bg-emerald-500/15 border-emerald-400/40 text-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  {stats.onlineNow} đang online
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black uppercase tracking-tight text-white flex items-center gap-3">
              <Sparkles className="text-studio-gold shrink-0" size={26} />
              <span>Nhận diện &amp; Quản trị khách</span>
            </h1>
            <p className="text-xs sm:text-sm text-neutral-400 mt-1">
              Nhận diện Client Hints, lọc bot/preview link, theo dõi online &amp; hành vi đọc thật từ Cloud Firestore.
              {visitsStatus.lastSyncedAt ? (
                <span className="ml-2 text-neutral-500">
                  Đồng bộ lúc {formatTimeOnlyVi(visitsStatus.lastSyncedAt)}
                </span>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleOwnerDevice}
              className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                ownerMarked
                  ? 'bg-amber-500/15 border-amber-400/40 text-amber-200 hover:bg-amber-500/25'
                  : 'bg-white/5 border-white/15 text-neutral-300 hover:bg-white/10 hover:text-white'
              }`}
              title="Đánh dấu trình duyệt này là của Admin để tách lượt tự xem khỏi thống kê khách thật"
            >
              <Laptop size={13} />
              {ownerMarked ? 'Đang ẩn máy Admin' : 'Đánh dấu máy này là Admin'}
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
              {isRefreshing ? 'Đang tải...' : 'Làm mới'}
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

        {/* Feedback Banner */}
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

        {/* Firestore Permission Diagnostic Card */}
        {hasPermissionIssue && (
          <div className="mb-6 p-4 sm:p-5 rounded-2xl bg-red-950/60 border border-red-500/40 text-red-100">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-wider text-red-300 flex items-center gap-2">
                  <AlertCircle size={16} />
                  Chưa cập nhật Firestore Rules cho bảng <code>visits</code>
                </p>
                <p className="text-xs text-red-100/85 leading-relaxed max-w-3xl">
                  Firebase đang chặn quyền đọc/ghi collection <code>/visits</code> (<code>permission-denied</code>),
                  nên dữ liệu hiện chỉ lưu tạm trên chính máy đó chứ chưa đồng bộ qua máy chủ.
                  Trong khi đó bảng <code>/users</code> vẫn ghi nhận tài khoản đăng nhập bình thường.
                </p>
                <p className="text-[11px] text-amber-200/90">
                  Mở <strong>Firebase Console → Firestore Database → Rules</strong>, dán nội dung rules và bấm <strong>Publish</strong>.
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

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mb-5">
          <div className="studio-card rounded-2xl p-4 relative overflow-hidden">
            <div className="flex items-center justify-between text-neutral-400 mb-2.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em]">
                Đang online
              </span>
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  stats.onlineNow > 0
                    ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)] animate-pulse'
                    : 'bg-neutral-600'
                }`}
              />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-emerald-300 tabular-nums">
              {stats.onlineNow}
            </p>
            <p className="text-[11px] text-neutral-500 mt-1">
              Hoạt động &lt; 95 giây
            </p>
          </div>

          <div className="studio-card rounded-2xl p-4">
            <div className="flex items-center justify-between text-neutral-400 mb-2.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em]">
                Người thật
              </span>
              <Users size={15} className="text-sky-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {stats.uniquePeople.toLocaleString('vi-VN')}
            </p>
            <p className="text-[11px] text-neutral-500 mt-1">
              {stats.distinctDevices} thiết bị · {stats.distinctSessions} phiên
            </p>
          </div>

          <div className="studio-card rounded-2xl p-4">
            <div className="flex items-center justify-between text-neutral-400 mb-2.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em]">
                Lượt xem trang
              </span>
              <Activity size={15} className="text-studio-gold" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-white tabular-nums">
              {stats.humanPageViews.toLocaleString('vi-VN')}
            </p>
            <p className="text-[11px] text-neutral-500 mt-1">
              Hôm nay: {stats.todayHumanViews}
              {stats.localOnlyCount > 0 ? ` · ${stats.localOnlyCount} chưa sync` : ''}
            </p>
          </div>

          <div className="studio-card rounded-2xl p-4">
            <div className="flex items-center justify-between text-neutral-400 mb-2.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em]">
                Thời gian TB
              </span>
              <Clock size={15} className="text-amber-300" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-studio-gold tabular-nums">
              {formatDurationVi(stats.avgActiveSeconds)}
            </p>
            <p className="text-[11px] text-neutral-500 mt-1">
              {stats.returningPeople} khách quay lại ({stats.returningPct}%)
            </p>
          </div>

          <div className="studio-card rounded-2xl p-4 col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between text-neutral-400 mb-2.5">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em]">
                Đã lọc Bot/Admin
              </span>
              <Bot size={15} className="text-purple-400" />
            </div>
            <p className="text-2xl sm:text-3xl font-black text-purple-300 tabular-nums">
              {stats.botVisitsCount}
            </p>
            <p className="text-[11px] text-neutral-500 mt-1">
              Bot/Preview · {stats.adminVisitsCount} lượt Admin
            </p>
          </div>
        </div>

        {/* Compact Insights Strip */}
        {stats.uniquePeople > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 mb-6">
            <div className="studio-card rounded-2xl p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400 mb-2.5 flex items-center gap-1.5">
                <Compass size={13} className="text-studio-gold" />
                Nguồn truy cập hàng đầu
              </p>
              <div className="space-y-1.5 text-xs">
                {stats.topSources.map(([name, count]) => (
                  <div key={name} className="flex items-center justify-between gap-2">
                    <span className="text-neutral-200 truncate">{name}</span>
                    <span className="font-bold text-studio-gold tabular-nums shrink-0">
                      {count} phiên
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="studio-card rounded-2xl p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400 mb-2.5 flex items-center gap-1.5">
                <Smartphone size={13} className="text-sky-400" />
                Phân bố thiết bị (người thật)
              </p>
              <div className="flex h-2.5 rounded-full overflow-hidden bg-white/10 mb-2.5">
                <div
                  className="bg-studio-gold transition-all"
                  style={{ width: `${pct(stats.devCounts.Mobile)}%` }}
                />
                <div
                  className="bg-sky-400 transition-all"
                  style={{ width: `${pct(stats.devCounts.Desktop)}%` }}
                />
                <div
                  className="bg-amber-300 transition-all"
                  style={{ width: `${pct(stats.devCounts.Tablet)}%` }}
                />
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-neutral-300">
                <span>Mobile: <strong>{stats.devCounts.Mobile}</strong> ({pct(stats.devCounts.Mobile)}%)</span>
                <span>Desktop: <strong>{stats.devCounts.Desktop}</strong> ({pct(stats.devCounts.Desktop)}%)</span>
                {stats.devCounts.Tablet > 0 && (
                  <span>Tablet: <strong>{stats.devCounts.Tablet}</strong></span>
                )}
              </div>
            </div>

            <div className="studio-card rounded-2xl p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400 mb-2.5 flex items-center gap-1.5">
                <UserCheck size={13} className="text-emerald-400" />
                Khách mới &amp; Quay lại
              </p>
              <div className="flex h-2.5 rounded-full overflow-hidden bg-white/10 mb-2.5">
                <div
                  className="bg-emerald-400 transition-all"
                  style={{ width: `${stats.returningPct}%` }}
                />
                <div
                  className="bg-white/25 transition-all"
                  style={{ width: `${100 - stats.returningPct}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-300">
                <span>Mới: <strong>{stats.newPeople}</strong></span>
                <span>Quay lại: <strong>{stats.returningPeople}</strong></span>
                {stats.vpnCount > 0 && (
                  <span className="text-amber-300">VPN/Lệch TZ: {stats.vpnCount}</span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4 mb-5">
          <div className="flex flex-wrap items-center gap-2">
            {[
              {
                id: 'visits' as AdminTab,
                label: `Khách truy cập (${stats.humanPageViews})`,
                icon: Activity,
              },
              {
                id: 'users' as AdminTab,
                label: `Tài khoản (${registeredUsers.length})`,
                icon: Users,
              },
              {
                id: 'contacts' as AdminTab,
                label: `Liên hệ (${contacts.length})`,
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

          {activeTab === 'visits' && (
            <div className="inline-flex items-center p-1 rounded-xl bg-black/40 border border-white/10">
              <button
                type="button"
                onClick={() => setViewMode('people')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'people'
                    ? 'bg-studio-gold text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <Layers size={13} />
                Theo người / thiết bị
              </button>
              <button
                type="button"
                onClick={() => setViewMode('logs')}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  viewMode === 'logs'
                    ? 'bg-studio-gold text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                <List size={13} />
                Từng lượt xem
              </button>
            </div>
          )}
        </div>

        {/* Shared Search & Filter Row */}
        {(activeTab === 'visits' || activeTab === 'users') && (
          <div className="space-y-3 mb-4">
            <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
              <div className="relative flex-1 max-w-lg">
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
                      ? 'Tìm tên, email, model máy, IP, nhà mạng, nguồn (Zalo/FB/UTM), bot...'
                      : 'Tìm theo tên, email, thiết bị đăng nhập...'
                  }
                  className="w-full bg-[#14110f] border border-white/15 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-studio-gold transition-colors"
                />
              </div>

              {activeTab === 'visits' && visits.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowClearConfirm(true)}
                  className="self-start md:self-auto px-3 py-2 rounded-xl text-[11px] font-semibold bg-red-950/50 hover:bg-studio-red border border-red-500/30 text-red-300 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 size={12} />
                  Xóa toàn bộ log
                </button>
              )}
            </div>

            {activeTab === 'visits' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'human', label: `Người thật (${stats.humanPageViews})` },
                    { id: 'online', label: `Đang online (${stats.onlineNow})` },
                    { id: 'today', label: `Hôm nay (${stats.todayHumanViews})` },
                    { id: 'logged_in', label: 'Thành viên / Đã nhận diện' },
                    { id: 'new', label: 'Khách mới' },
                    { id: 'returning', label: 'Khách quay lại' },
                    { id: 'bot', label: `Bot / Preview (${stats.botVisitsCount})` },
                    { id: 'admin', label: `Máy Admin (${stats.adminVisitsCount})` },
                    { id: 'all', label: `Tất cả (${enrichedVisits.length})` },
                  ] as { id: VisitFilter; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setVisitFilter(f.id)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                      visitFilter === f.id
                        ? f.id === 'bot'
                          ? 'bg-purple-500/20 border-purple-400/50 text-purple-200'
                          : f.id === 'online'
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                          : 'bg-studio-gold/15 border-studio-gold text-studio-gold'
                        : 'bg-white/5 border-white/10 text-neutral-400 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 1: VISITOR LOGS */}
        {activeTab === 'visits' && (
          <div className="space-y-3">
            <p className="text-[11px] text-neutral-500 flex items-center gap-1.5">
              <Info size={13} className="shrink-0 text-neutral-400" />
              <span>
                Bấm vào bất kỳ dòng nào để xem chi tiết điểm tin cậy người thật, hành trình trang, thiết bị (Client Hints) và phân tích mạng/IP. Vị trí theo IP chỉ mang tính ước lượng cấp nhà mạng.
              </span>
            </p>

            {/* VIEW MODE A: GROUPED BY PERSON / DEVICE */}
            {viewMode === 'people' ? (
              filteredGroups.length === 0 ? (
                <div className="studio-card rounded-2xl p-12 text-center">
                  <Users size={32} className="text-neutral-600 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-white mb-1">
                    Chưa có khách truy cập khớp bộ lọc
                  </p>
                  <p className="text-xs text-neutral-400">
                    Thử chuyển bộ lọc sang <strong>Tất cả</strong> hoặc bấm <strong>Làm mới</strong>.
                  </p>
                </div>
              ) : (
                <div className="studio-card rounded-2xl overflow-hidden">
                  {/* Desktop Table */}
                  <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400 bg-black/25">
                          <th className="py-3.5 px-4">Người / Thiết bị</th>
                          <th className="py-3.5 px-4">Hành vi &amp; Độ tin cậy</th>
                          <th className="py-3.5 px-4">Thiết bị / Hệ điều hành</th>
                          <th className="py-3.5 px-4">Nguồn gốc &amp; IP</th>
                          <th className="py-3.5 px-4">Hoạt động cuối</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-xs">
                        {filteredGroups.map((g) => {
                          const conf = getConfidenceBadge(
                            g.avgHumanConfidence,
                            g.trafficType
                          );
                          return (
                            <tr
                              key={g.key}
                              onClick={() => setSelectedGroup(g)}
                              className="hover:bg-white/[0.04] transition-colors cursor-pointer"
                            >
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-3">
                                  <div className="relative w-10 h-10 rounded-full overflow-hidden border border-white/15 bg-neutral-900 shrink-0 flex items-center justify-center">
                                    {g.userAvatar ? (
                                      <img
                                        src={g.userAvatar}
                                        alt={g.displayName}
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                          e.currentTarget.style.display = 'none';
                                        }}
                                      />
                                    ) : g.trafficType === 'bot' ? (
                                      <Bot size={16} className="text-purple-300" />
                                    ) : (
                                      <UserIcon size={16} className="text-neutral-400" />
                                    )}
                                    {g.isOnlineNow && (
                                      <span
                                        className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#14110f]"
                                        title="Đang online"
                                      />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-bold text-white truncate max-w-[175px]">
                                        {g.trafficType === 'bot' && g.botName
                                          ? g.botName
                                          : g.displayName}
                                      </span>
                                      {g.isOwnerDevice ? (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold uppercase">
                                          Máy Admin
                                        </span>
                                      ) : g.isAdmin ? (
                                        <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 text-[9px] font-bold uppercase">
                                          Admin
                                        </span>
                                      ) : g.isLoggedIn ? (
                                        <span className="px-1.5 py-0.5 rounded bg-studio-gold/15 text-studio-gold text-[9px] font-bold uppercase">
                                          Thành viên
                                        </span>
                                      ) : g.linkedFromSameDevice ? (
                                        <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 text-[9px] font-semibold inline-flex items-center gap-0.5">
                                          <Link2 size={9} />
                                          Cùng thiết bị
                                        </span>
                                      ) : null}
                                      {g.isReturning && g.trafficType === 'human' && (
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[9px] font-semibold">
                                          Quay lại #{g.visitNumber}
                                        </span>
                                      )}
                                      {!g.isReturning && g.trafficType === 'human' && (
                                        <span className="px-1.5 py-0.5 rounded bg-white/10 text-neutral-300 text-[9px]">
                                          Mới
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-neutral-500 truncate max-w-[230px] mt-0.5">
                                      {g.userEmail || `Mã: ${g.visitorIds[0].slice(0, 12)}`}
                                      {g.devicesUsedCount > 1 && (
                                        <span className="ml-1.5 text-sky-300">
                                          · {g.devicesUsedCount} thiết bị
                                        </span>
                                      )}
                                      {g.possibleDuplicateDeviceCount > 0 && (
                                        <span
                                          className="ml-1.5 text-amber-300/90 inline-flex items-center gap-0.5"
                                          title="Có mã trình duyệt khác có cùng đặc điểm phần cứng/dấu vân tay"
                                        >
                                          · <Fingerprint size={10} /> +{g.possibleDuplicateDeviceCount} mã trùng
                                        </span>
                                      )}
                                    </p>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-1.5 flex-wrap mb-1">
                                  <span
                                    className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${conf.className}`}
                                  >
                                    {conf.label}
                                  </span>
                                  {g.hasInteracted && (
                                    <span
                                      className="inline-flex items-center gap-0.5 text-[10px] text-emerald-300"
                                      title="Có tương tác thật (click/chạm/cuộn)"
                                    >
                                      <MousePointerClick size={11} />
                                      Tương tác
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-neutral-400">
                                  {g.totalSessions} phiên · {g.totalPageViews} trang ·{' '}
                                  <span className="text-neutral-200 font-medium">
                                    {formatDurationVi(g.totalActiveSeconds)}
                                  </span>
                                  {g.maxScrollDepth > 0 && (
                                    <span className="text-neutral-500">
                                      {' '}· Cuộn {g.maxScrollDepth}%
                                    </span>
                                  )}
                                </p>
                              </td>

                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-1.5 text-white font-medium">
                                  {renderDeviceIcon(g.device)}
                                  <span className="truncate max-w-[180px]">
                                    {g.deviceModel || g.device}
                                  </span>
                                  <span className="text-neutral-500">• {g.os}</span>
                                </div>
                                <p className="text-[11px] text-neutral-500 mt-0.5 truncate max-w-[230px]">
                                  {g.browser}
                                  {g.isInAppBrowser && (
                                    <span className="ml-1.5 text-amber-300/90">
                                      (trong app)
                                    </span>
                                  )}
                                  {g.screen ? ` · ${g.screen}` : ''}
                                </p>
                              </td>

                              <td className="py-3.5 px-4">
                                <p className="text-neutral-200 font-medium flex items-center gap-1">
                                  <Globe size={11} className="text-studio-gold shrink-0" />
                                  <span className="truncate max-w-[160px]">{g.entrySource}</span>
                                </p>
                                <p className="text-[11px] text-neutral-500 font-mono mt-0.5 truncate max-w-[190px]">
                                  {g.ip ? `${g.ip}${g.isp ? ` · ${g.isp}` : ''}` : g.isp || 'Không rõ IP'}
                                </p>
                                {g.networkHint && (
                                  <p className="text-[10px] text-amber-300/90 flex items-center gap-1 mt-0.5">
                                    <ShieldAlert size={10} />
                                    {g.networkHint}
                                  </p>
                                )}
                              </td>

                              <td className="py-3.5 px-4 whitespace-nowrap">
                                {g.isOnlineNow ? (
                                  <p className="font-bold text-emerald-300 flex items-center gap-1.5">
                                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                                    Đang online
                                  </p>
                                ) : (
                                  <p className="font-semibold text-studio-gold">
                                    {formatRelativeTimeVi(g.lastSeenAt)}
                                  </p>
                                )}
                                <p className="text-[11px] text-neutral-400 truncate max-w-[160px] mt-0.5">
                                  {g.lastPageTitle}
                                </p>
                                <p className="text-[10px] text-neutral-500">
                                  {formatTimeOnlyVi(g.lastSeenAt)}
                                </p>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile / Tablet Card List */}
                  <div className="lg:hidden divide-y divide-white/10">
                    {filteredGroups.map((g) => {
                      const conf = getConfidenceBadge(g.avgHumanConfidence, g.trafficType);
                      return (
                        <button
                          key={g.key}
                          type="button"
                          onClick={() => setSelectedGroup(g)}
                          className="w-full text-left p-4 space-y-2.5 text-xs hover:bg-white/[0.03] transition-colors cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="relative w-9 h-9 rounded-full overflow-hidden border border-white/15 bg-neutral-900 shrink-0 flex items-center justify-center">
                                {g.userAvatar ? (
                                  <img
                                    src={g.userAvatar}
                                    alt={g.displayName}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <UserIcon size={14} className="text-neutral-400" />
                                )}
                                {g.isOnlineNow && (
                                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-black" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-white truncate">
                                  {g.trafficType === 'bot' && g.botName ? g.botName : g.displayName}
                                </p>
                                <p className="text-[11px] text-studio-gold">
                                  {g.isOnlineNow ? '🟢 Đang online' : formatRelativeTimeVi(g.lastSeenAt)}
                                  {g.isReturning && g.trafficType === 'human' ? ` · Quay lại #${g.visitNumber}` : ''}
                                </p>
                              </div>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full border text-[9px] font-bold shrink-0 ${conf.className}`}>
                              {conf.label}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-[11px] bg-black/25 rounded-xl p-2.5 text-neutral-400">
                            <div>
                              <span className="text-neutral-500 block">Thiết bị</span>
                              <span className="text-white font-medium truncate block">
                                {g.deviceModel || g.device} · {g.os}
                              </span>
                            </div>
                            <div>
                              <span className="text-neutral-500 block">Nguồn gốc</span>
                              <span className="text-white font-medium truncate block">{g.entrySource}</span>
                            </div>
                            <div>
                              <span className="text-neutral-500 block">Hành vi</span>
                              <span className="text-neutral-200">
                                {g.totalPageViews} trang · {formatDurationVi(g.totalActiveSeconds)}
                              </span>
                            </div>
                            <div>
                              <span className="text-neutral-500 block">IP / Nhà mạng</span>
                              <span className="text-neutral-200 font-mono truncate block">
                                {g.isp || g.ip || 'Không rõ'}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )
            ) : filteredVisits.length === 0 ? (
              <div className="studio-card rounded-2xl p-12 text-center">
                <Activity size={32} className="text-neutral-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-white mb-1">
                  Chưa có lượt truy cập phù hợp
                </p>
                <p className="text-xs text-neutral-400">
                  Mở website bằng điện thoại hoặc máy tính rồi bấm <strong>Làm mới</strong>.
                </p>
              </div>
            ) : (
              /* VIEW MODE B: DETAILED INDIVIDUAL PAGEVIEW LOGS */
              <div className="studio-card rounded-2xl overflow-hidden">
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400 bg-black/25">
                        <th className="py-3.5 px-4">Người truy cập</th>
                        <th className="py-3.5 px-4">Trang &amp; Nguồn</th>
                        <th className="py-3.5 px-4">Thiết bị / Browser</th>
                        <th className="py-3.5 px-4">Tin cậy &amp; Tương tác</th>
                        <th className="py-3.5 px-4">IP / Nhà mạng</th>
                        <th className="py-3.5 px-4">Thời gian</th>
                        <th className="py-3.5 px-4 text-right">Xóa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-xs">
                      {filteredVisits.map((v) => {
                        const online = isVisitOnlineNow(v, nowTick);
                        const conf = getConfidenceBadge(v.humanConfidence, v.trafficType);
                        return (
                          <tr
                            key={v.id}
                            onClick={() => setSelectedVisit(v)}
                            className="hover:bg-white/[0.04] transition-colors cursor-pointer"
                          >
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2.5">
                                <div className="relative w-8 h-8 rounded-full overflow-hidden border border-white/15 bg-neutral-900 shrink-0 flex items-center justify-center">
                                  {v.userAvatar ? (
                                    <img
                                      src={v.userAvatar}
                                      alt={v.userName}
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                      }}
                                    />
                                  ) : v.trafficType === 'bot' ? (
                                    <Bot size={14} className="text-purple-300" />
                                  ) : (
                                    <UserIcon size={14} className="text-neutral-500" />
                                  )}
                                  {online && (
                                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-black" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1 flex-wrap">
                                    <span className="font-bold text-white truncate max-w-[140px]">
                                      {v.trafficType === 'bot' && v.botName ? v.botName : v.userName}
                                    </span>
                                    {v.isOwnerDevice && (
                                      <span className="px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-bold">
                                        Admin
                                      </span>
                                    )}
                                    {v.source !== 'firestore' && (
                                      <span className="px-1 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-300 text-[9px]">
                                        Local
                                      </span>
                                    )}
                                  </div>
                                  {v.linkedAccountHint && !v.isLoggedIn && (
                                    <p className="text-[10px] text-sky-300 truncate max-w-[170px]">
                                      Có thể là: {v.linkedAccountHint.userName}
                                    </p>
                                  )}
                                  <p className="text-[10px] text-neutral-500 truncate max-w-[170px]">
                                    {v.userEmail || `Mã: ${v.sessionId.slice(0, 10)}`}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-white truncate max-w-[170px]">
                                {v.pageTitle || v.path}
                              </p>
                              <p className="text-[11px] text-neutral-400 flex items-center gap-1 mt-0.5 truncate max-w-[170px]">
                                <Globe size={10} className="shrink-0" />
                                {v.sessionSource || v.referrer || 'Trực tiếp'}
                              </p>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-1.5 text-white font-medium">
                                {renderDeviceIcon(v.device)}
                                <span className="truncate max-w-[140px]">
                                  {v.deviceModel || v.device}
                                </span>
                                <span className="text-neutral-500">· {v.os}</span>
                              </div>
                              <p className="text-[11px] text-neutral-500 mt-0.5">
                                {v.browser}
                                {v.uaSource === 'client-hints' && (
                                  <span className="ml-1 text-emerald-400/80" title="Đã xác thực qua User-Agent Client Hints">
                                    ✓CH
                                  </span>
                                )}
                              </p>
                            </td>

                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${conf.className}`}
                              >
                                {conf.label}
                              </span>
                              <p className="text-[10px] text-neutral-400 mt-1">
                                {formatDurationVi(v.activeSeconds || v.durationSeconds)}
                                {typeof v.maxScrollDepth === 'number' && v.maxScrollDepth > 0
                                  ? ` · Cuộn ${v.maxScrollDepth}%`
                                  : ''}
                              </p>
                            </td>

                            <td className="py-3.5 px-4">
                              {v.ip || v.isp || v.location ? (
                                <div className="space-y-0.5">
                                  <p className="font-mono text-[11px] text-neutral-200 flex items-center gap-1">
                                    <Wifi size={10} className="text-neutral-500 shrink-0" />
                                    {v.ip || 'Chưa rõ'}
                                  </p>
                                  <p className="text-[10px] text-neutral-400 truncate max-w-[160px]">
                                    {v.isp || v.location}
                                  </p>
                                  {v.networkHint && (
                                    <p className="text-[10px] text-amber-300 truncate max-w-[160px]">
                                      ⚠ {v.networkHint}
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <span className="text-neutral-600 text-[11px]">Không rõ</span>
                              )}
                            </td>

                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <p className={`font-semibold ${online ? 'text-emerald-300' : 'text-studio-gold'}`}>
                                {online ? 'Đang online' : formatRelativeTimeVi(v.timestamp)}
                              </p>
                              <p className="text-[10px] text-neutral-500 mt-0.5">
                                {formatFullDateTimeVi(v.timestamp)}
                              </p>
                            </td>

                            <td
                              className="py-3.5 px-4 text-right"
                              onClick={(e) => e.stopPropagation()}
                            >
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

                {/* Mobile card list */}
                <div className="md:hidden divide-y divide-white/10">
                  {filteredVisits.map((v) => {
                    const online = isVisitOnlineNow(v, nowTick);
                    const conf = getConfidenceBadge(v.humanConfidence, v.trafficType);
                    return (
                      <div
                        key={v.id}
                        onClick={() => setSelectedVisit(v)}
                        className="p-4 space-y-2.5 text-xs cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="font-bold text-white truncate">
                                {v.trafficType === 'bot' && v.botName ? v.botName : v.userName}
                              </p>
                              <span className={`px-1.5 py-0.5 rounded-full border text-[9px] font-bold ${conf.className}`}>
                                {conf.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-studio-gold mt-0.5">
                              {online ? '🟢 Đang online' : formatRelativeTimeVi(v.timestamp)} ·{' '}
                              <span className="text-neutral-500">{v.pageTitle || v.path}</span>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTargetId(v.id);
                            }}
                            className="p-1.5 text-neutral-500 hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] text-neutral-400 bg-black/25 rounded-xl p-2.5">
                          <div>
                            <span className="text-neutral-500 block">Thiết bị</span>
                            <span className="text-white font-medium">{v.deviceModel || v.device} · {v.os}</span>
                          </div>
                          <div>
                            <span className="text-neutral-500 block">Nguồn</span>
                            <span className="text-white font-medium">{v.sessionSource || v.referrer}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: REGISTERED USERS */}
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
                  <div key={u.id} className="studio-card rounded-2xl p-4 space-y-3">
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
                          <p className="text-[10px] text-neutral-500 truncate">@{u.username}</p>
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
                            {[u.lastDevice, u.lastOs, u.lastBrowser].filter(Boolean).join(' · ')}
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

      {/* VISITOR / VISIT DETAIL MODAL */}
      <AnimatePresence>
        {(selectedVisit || selectedGroup) && (
          <VisitorDetailModal
            visit={selectedVisit || selectedGroup!.latestVisit}
            group={selectedGroup}
            nowTick={nowTick}
            onClose={() => {
              setSelectedVisit(null);
              setSelectedGroup(null);
            }}
            onSelectVisit={(v) => {
              setSelectedGroup(null);
              setSelectedVisit(v);
            }}
          />
        )}
      </AnimatePresence>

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

function DetailRow({ label, value, mono = false }: { label: string; value?: string | number | null; mono?: boolean }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 border-b border-white/5 last:border-0">
      <span className="text-neutral-500 shrink-0">{label}</span>
      <span className={`text-right text-neutral-100 break-all ${mono ? 'font-mono text-[11px]' : ''}`}>
        {value}
      </span>
    </div>
  );
}

function VisitorDetailModal({
  visit,
  group,
  nowTick,
  onClose,
  onSelectVisit,
}: {
  visit: VisitLog;
  group: GroupedVisitorSummary | null;
  nowTick: number;
  onClose: () => void;
  onSelectVisit: (v: VisitLog) => void;
}) {
  const online = group ? group.isOnlineNow : isVisitOnlineNow(visit, nowTick);
  const confScore = group ? group.avgHumanConfidence : visit.humanConfidence ?? 55;
  const trafficType = group ? group.trafficType : visit.trafficType || 'human';
  const conf = getConfidenceBadge(confScore, trafficType);
  const trail =
    visit.sessionPathTrail && visit.sessionPathTrail.length > 0
      ? visit.sessionPathTrail
      : [visit.path];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.2 }}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto studio-card rounded-3xl p-5 sm:p-7 relative border border-white/15 bg-[#13100e]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-12 h-12 rounded-2xl overflow-hidden border border-white/15 bg-neutral-900 shrink-0 flex items-center justify-center">
              {(group?.userAvatar || visit.userAvatar) ? (
                <img
                  src={group?.userAvatar || visit.userAvatar}
                  alt={group?.displayName || visit.userName}
                  className="w-full h-full object-cover"
                />
              ) : trafficType === 'bot' ? (
                <Bot size={22} className="text-purple-300" />
              ) : (
                <UserIcon size={20} className="text-neutral-300" />
              )}
              {online && (
                <span className="absolute bottom-0.5 right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2 border-[#13100e]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-black text-white truncate">
                  {trafficType === 'bot' && visit.botName
                    ? visit.botName
                    : group?.displayName || visit.userName}
                </h2>
                <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${conf.className}`}>
                  {conf.label}
                </span>
              </div>
              <p className="text-xs text-neutral-400 mt-0.5">
                {online ? '🟢 Đang hoạt động ngay lúc này' : formatFullDateTimeVi(group?.lastSeenAt || visit.timestamp)}
                {group ? ` · ${group.totalSessions} phiên · ${group.totalPageViews} lượt xem` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-neutral-300 cursor-pointer shrink-0"
            aria-label="Đóng"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-5 pt-5 text-xs">
          {/* Human Confidence Analysis */}
          <section className="rounded-2xl bg-black/35 border border-white/10 p-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-300 flex items-center gap-1.5">
                {trafficType === 'human' ? (
                  <ShieldCheck size={14} className="text-emerald-400" />
                ) : (
                  <ShieldAlert size={14} className="text-amber-300" />
                )}
                Phân tích độ tin cậy người thật
              </h3>
              <span className="font-black text-sm text-white tabular-nums">{confScore}/100</span>
            </div>
            <div className="h-2 rounded-full bg-white/10 overflow-hidden mb-3">
              <div
                className={`h-full transition-all ${
                  trafficType === 'bot'
                    ? 'bg-purple-400'
                    : confScore >= 75
                    ? 'bg-emerald-400'
                    : confScore >= 50
                    ? 'bg-sky-400'
                    : 'bg-amber-400'
                }`}
                style={{ width: `${Math.max(4, Math.min(100, confScore))}%` }}
              />
            </div>
            <ul className="space-y-1 text-[11px] text-neutral-300">
              {(visit.confidenceReasons && visit.confidenceReasons.length > 0
                ? visit.confidenceReasons
                : ['Bản ghi cũ trước khi nâng cấp phân tích']
              ).map((r, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-studio-gold mt-0.5">•</span>
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Identity Hint */}
          {visit.linkedAccountHint && !visit.isLoggedIn && (
            <div className="rounded-2xl bg-sky-950/50 border border-sky-400/30 p-3.5 text-[11px] text-sky-200 flex items-start gap-2">
              <Link2 size={15} className="shrink-0 text-sky-400 mt-0.5" />
              <div>
                <p className="font-bold">Nhận diện liên kết cùng thiết bị</p>
                <p className="text-sky-100/80 mt-0.5">
                  Lượt khách vãng lai này{' '}
                  {visit.linkedAccountHint.matchType === 'visitor_id'
                    ? 'trùng chính xác mã trình duyệt (visitorId)'
                    : 'có cùng đặc điểm thiết bị (dấu vân tay mềm)'}{' '}
                  với tài khoản <strong>{visit.linkedAccountHint.userName}</strong>
                  {visit.linkedAccountHint.userEmail ? ` (${visit.linkedAccountHint.userEmail})` : ''}.
                </p>
              </div>
            </div>
          )}

          {/* Session Journey */}
          <section className="rounded-2xl bg-black/25 border border-white/10 p-4 space-y-2.5">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-300 flex items-center gap-1.5">
              <ArrowUpDown size={13} className="text-studio-gold" />
              Hành trình &amp; Mức độ xem trang
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              {trail.map((p, idx) => (
                <React.Fragment key={`${p}-${idx}`}>
                  <span className="px-2.5 py-1 rounded-lg bg-white/10 text-white text-[11px] font-medium">
                    {getPageLabel(p)}
                  </span>
                  {idx < trail.length - 1 && <span className="text-neutral-600">→</span>}
                </React.Fragment>
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-[11px]">
              <div className="rounded-xl bg-white/5 p-2.5">
                <span className="text-neutral-500 block">Thời gian xem thật</span>
                <span className="text-white font-bold">
                  {formatDurationVi(group ? group.totalActiveSeconds : visit.activeSeconds)}
                </span>
              </div>
              <div className="rounded-xl bg-white/5 p-2.5">
                <span className="text-neutral-500 block">Cuộn tối đa</span>
                <span className="text-white font-bold">
                  {group ? group.maxScrollDepth : visit.maxScrollDepth || 0}%
                </span>
              </div>
              <div className="rounded-xl bg-white/5 p-2.5">
                <span className="text-neutral-500 block">Tương tác</span>
                <span className="text-white font-bold">
                  {visit.hasInteracted
                    ? `${visit.interactionCount || 1} thao tác`
                    : 'Chưa có'}
                </span>
              </div>
              <div className="rounded-xl bg-white/5 p-2.5">
                <span className="text-neutral-500 block">Lần ghé thăm</span>
                <span className="text-white font-bold">
                  #{group ? group.visitNumber : visit.visitNumber || 1}
                </span>
              </div>
            </div>
          </section>

          {/* Device & Browser Details */}
          <section className="rounded-2xl bg-black/25 border border-white/10 p-4">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-300 mb-2 flex items-center gap-1.5">
              <Smartphone size={13} className="text-sky-400" />
              Thiết bị &amp; Trình duyệt
            </h3>
            <DetailRow label="Loại thiết bị" value={visit.device} />
            <DetailRow label="Model máy (nếu có)" value={visit.deviceModel} />
            <DetailRow label="Hệ điều hành" value={visit.os} />
            <DetailRow label="Trình duyệt" value={visit.browser} />
            <DetailRow
              label="Mở trong ứng dụng"
              value={visit.isInAppBrowser ? `Có (${visit.inAppName})` : 'Không'}
            />
            <DetailRow
              label="Nguồn nhận diện OS/Browser"
              value={
                visit.uaSource === 'client-hints'
                  ? 'Client Hints (độ chính xác cao)'
                  : 'User-Agent truyền thống'
              }
            />
            <DetailRow label="Kiến trúc CPU" value={visit.architecture} mono />
            <DetailRow
              label="Màn hình / Viewport"
              value={[
                visit.screen,
                visit.viewport ? `VP ${visit.viewport}` : '',
                visit.pixelRatio ? `@${visit.pixelRatio}x` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
              mono
            />
            <DetailRow
              label="Phần cứng"
              value={[
                visit.cpuCores ? `${visit.cpuCores} nhân CPU` : '',
                visit.deviceMemory ? `${visit.deviceMemory} GB RAM` : '',
                visit.maxTouchPoints ? `${visit.maxTouchPoints} điểm chạm` : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            />
            <DetailRow label="GPU" value={visit.gpuRenderer} mono />
            <DetailRow
              label="Ngôn ngữ / Múi giờ"
              value={[visit.language, visit.timezone].filter(Boolean).join(' · ')}
            />
            <DetailRow label="Loại kết nối" value={visit.connectionType?.toUpperCase()} />
          </section>

          {/* Attribution & Source */}
          <section className="rounded-2xl bg-black/25 border border-white/10 p-4">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-300 mb-2 flex items-center gap-1.5">
              <Compass size={13} className="text-studio-gold" />
              Nguồn truy cập &amp; Chiến dịch
            </h3>
            <DetailRow label="Kênh" value={getSourceChannelLabel(visit.sourceChannel)} />
            <DetailRow label="Nguồn gốc phiên" value={visit.sessionSource || visit.referrer} />
            <DetailRow label="Referrer trang này" value={visit.referrer} />
            <DetailRow label="UTM Source" value={visit.utmSource} />
            <DetailRow label="UTM Medium" value={visit.utmMedium} />
            <DetailRow label="UTM Campaign" value={visit.utmCampaign} />
            <DetailRow label="Click ID" value={visit.clickIdType} mono />
          </section>

          {/* Network & Geo */}
          <section className="rounded-2xl bg-black/25 border border-white/10 p-4">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-300 mb-2 flex items-center gap-1.5">
              <Wifi size={13} className="text-emerald-400" />
              Mạng &amp; Ước lượng vị trí theo IP
            </h3>
            <DetailRow
              label="Địa chỉ IP"
              value={[visit.ip, visit.ipVersion].filter(Boolean).join(' · ')}
              mono
            />
            <DetailRow label="Nhà mạng (chuẩn hóa)" value={visit.isp} />
            <DetailRow label="ISP gốc" value={visit.rawIsp && visit.rawIsp !== visit.isp ? visit.rawIsp : ''} />
            <DetailRow label="ASN" value={visit.asn} mono />
            <DetailRow label="Vùng IP (ước lượng)" value={visit.location} />
            <DetailRow label="Múi giờ theo IP" value={visit.ipTimezone} mono />
            <DetailRow label="Cảnh báo mạng/VPN" value={visit.networkHint} />
            <DetailRow label="Nhà cung cấp tra cứu" value={visit.networkLookupSource} mono />
          </section>

          {/* Identity Keys */}
          <section className="rounded-2xl bg-black/25 border border-white/10 p-4">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-300 mb-2 flex items-center gap-1.5">
              <Fingerprint size={13} className="text-amber-300" />
              Mã định danh kỹ thuật
            </h3>
            <DetailRow label="Visitor ID" value={visit.sessionId} mono />
            <DetailRow label="Visit Session ID" value={visit.visitSessionId} mono />
            <DetailRow label="Dấu vân tay mềm" value={visit.fingerprintHash} mono />
            <DetailRow
              label="Lần đầu thấy"
              value={visit.firstSeenAt ? formatFullDateTimeVi(visit.firstSeenAt) : ''}
            />
            <DetailRow
              label="User-Agent gốc"
              value={visit.userAgent}
              mono
            />
          </section>

          {/* Recent history inside group */}
          {group && group.visits.length > 1 && (
            <section className="rounded-2xl bg-black/25 border border-white/10 p-4">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-300 mb-2">
                Lịch sử các trang của người này ({group.visits.length})
              </h3>
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {group.visits.slice(0, 20).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectVisit(item)}
                    className="w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <span className="text-white font-medium truncate">
                      {item.pageTitle || item.path}
                    </span>
                    <span className="text-[10px] text-neutral-400 whitespace-nowrap shrink-0">
                      {formatFullDateTimeVi(item.timestamp)}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </motion.div>
    </div>
  );
}
