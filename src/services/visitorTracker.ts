import {
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp,
  getDocs,
  getDocsFromServer,
  writeBatch,
  QueryDocumentSnapshot,
  DocumentData,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  User,
  VisitLog,
  RegisteredUserSummary,
  ContactInquiryRecord,
  CollectionSyncState,
} from '../types';

const VISITOR_ID_KEY = '3covangoc_visitor_id';
const LOCAL_VISITS_KEY = '3covangoc_visit_logs';
const MAX_LOCAL_VISITS = 200;
const DEDUPE_WINDOW_MS = 8_000;

// In-memory dedupe tracker (prevents double logging from React StrictMode)
const recentPathLogs = new Map<string, number>();

export interface NetworkInfo {
  ip: string;
  isp: string;
  country: string;
  estimatedLocation: string;
}

// Cached per-tab network info promise (never blocks initial write)
let cachedNetPromise: Promise<NetworkInfo | null> | null = null;

function getOrCreateVisitorId(): string {
  try {
    let existing = localStorage.getItem(VISITOR_ID_KEY);
    if (!existing) {
      existing =
        'v_' +
        Date.now().toString(36) +
        '_' +
        Math.random().toString(36).slice(2, 8);
      localStorage.setItem(VISITOR_ID_KEY, existing);
    }
    return existing;
  } catch {
    return 'v_' + Math.random().toString(36).slice(2, 10);
  }
}

function parseUserAgent(ua: string): {
  device: 'Mobile' | 'Tablet' | 'Desktop';
  browser: string;
  os: string;
} {
  const lower = ua.toLowerCase();
  const isTouchMac =
    typeof navigator !== 'undefined' &&
    /macintosh/i.test(ua) &&
    (navigator.maxTouchPoints || 0) > 1;

  let device: 'Mobile' | 'Tablet' | 'Desktop' = 'Desktop';
  if (
    isTouchMac ||
    /ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)
  ) {
    device = 'Tablet';
  } else if (
    /mobi|iphone|ipod|android.*mobile|windows phone|blackberry|zalo|fbav|fban|tiktok/i.test(
      ua
    )
  ) {
    device = 'Mobile';
  }

  let browser = 'Trình duyệt khác';
  if (lower.includes('zalo')) {
    browser = 'Zalo App';
  } else if (lower.includes('messengerforios') || lower.includes('orca-android')) {
    browser = 'Messenger App';
  } else if (lower.includes('fban') || lower.includes('fbav')) {
    browser = 'Facebook App';
  } else if (lower.includes('musical_ly') || lower.includes('tiktok')) {
    browser = 'TikTok App';
  } else if (lower.includes('coccoc') || lower.includes('coc_coc_browser')) {
    browser = 'Cốc Cốc';
  } else if (lower.includes('edg/') || lower.includes('edga/') || lower.includes('edgios/')) {
    browser = 'Edge';
  } else if (lower.includes('opr/') || lower.includes('opera') || lower.includes('opt/')) {
    browser = 'Opera';
  } else if (lower.includes('crios/')) {
    browser = 'Chrome (iOS)';
  } else if (lower.includes('fxios/')) {
    browser = 'Firefox (iOS)';
  } else if (lower.includes('samsungbrowser/')) {
    browser = 'Samsung Browser';
  } else if (lower.includes('chrome/')) {
    browser = 'Chrome';
  } else if (lower.includes('safari/')) {
    browser = 'Safari';
  } else if (lower.includes('firefox/')) {
    browser = 'Firefox';
  }

  let os = 'Không rõ';
  if (isTouchMac) {
    os = 'iPadOS';
  } else if (/iphone|ipad|ipod/i.test(ua)) {
    const match = ua.match(/OS (\d+[_.]\d+)/i);
    os = match ? `iOS ${match[1].replace('_', '.')}` : 'iOS';
  } else if (/android/i.test(ua)) {
    const match = ua.match(/Android (\d+(?:\.\d+)?)/i);
    os = match ? `Android ${match[1]}` : 'Android';
  } else if (/windows nt 10/i.test(ua)) {
    os = 'Windows 10/11';
  } else if (/windows/i.test(ua)) {
    os = 'Windows';
  } else if (/mac os x/i.test(ua)) {
    os = 'macOS';
  } else if (/linux/i.test(ua)) {
    os = 'Linux';
  }

  return { device, browser, os };
}

export function getPageLabel(path: string): string {
  if (path === '/' || path === '') return 'Trang chủ';
  if (path === '/profile') return 'Hồ sơ cá nhân';
  if (path === '/admin') return 'Trang quản trị';
  if (path.startsWith('/project/project-1')) return 'Phim: Nhà Có Giỗ';
  if (path.startsWith('/project/project-2')) return 'Phim: Rực Sáng Đêm Thu';
  if (path.startsWith('/project/')) return `Dự án (${path.replace('/project/', '')})`;
  return path;
}

function getReferrerLabel(): string {
  try {
    const ref = document.referrer;
    if (!ref) return 'Trực tiếp';
    const refUrl = new URL(ref);
    if (refUrl.hostname === window.location.hostname) return 'Nội bộ';
    return refUrl.hostname.replace(/^www\./, '');
  } catch {
    return 'Trực tiếp';
  }
}

/**
 * Fetch real public IP & ISP info (best-effort, non-blocking).
 * Note: IP geolocation is ISP-level estimation only, NOT exact GPS location.
 */
async function fetchNetworkInfo(): Promise<NetworkInfo | null> {
  if (!cachedNetPromise) {
    cachedNetPromise = (async () => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3500);
        const res = await fetch('https://ipwho.is/', { signal: controller.signal });
        clearTimeout(timeout);
        if (!res.ok) return null;
        const data = await res.json();
        if (!data || data.success === false || typeof data.ip !== 'string') {
          return null;
        }
        const isp =
          (data.connection && (data.connection.isp || data.connection.org)) || '';
        const country = typeof data.country === 'string' ? data.country : '';
        const regionParts = [data.city, data.country].filter(
          (x): x is string => typeof x === 'string' && x.trim().length > 0
        );
        return {
          ip: data.ip,
          isp: typeof isp === 'string' ? isp : '',
          country,
          estimatedLocation: regionParts.join(', '),
        };
      } catch {
        return null;
      }
    })();
  }
  return cachedNetPromise;
}

function readLocalVisits(): VisitLog[] {
  try {
    const raw = localStorage.getItem(LOCAL_VISITS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalVisit(visit: VisitLog) {
  try {
    const current = readLocalVisits().filter((v) => v.id !== visit.id);
    current.unshift(visit);
    localStorage.setItem(
      LOCAL_VISITS_KEY,
      JSON.stringify(current.slice(0, MAX_LOCAL_VISITS))
    );
  } catch {
    // ignore storage errors
  }
}

function patchLocalVisit(id: string, patch: Partial<VisitLog>) {
  try {
    const current = readLocalVisits().map((v) =>
      v.id === id ? { ...v, ...patch } : v
    );
    localStorage.setItem(LOCAL_VISITS_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
}

function removeLocalVisit(id: string) {
  try {
    const current = readLocalVisits().filter((v) => v.id !== id);
    localStorage.setItem(LOCAL_VISITS_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
}

function clearLocalVisits() {
  try {
    localStorage.removeItem(LOCAL_VISITS_KEY);
  } catch {
    // ignore
  }
}

function mapFirestoreVisitDoc(d: QueryDocumentSnapshot<DocumentData>): VisitLog {
  const data = d.data({ serverTimestamps: 'estimate' });
  let ts = typeof data.timestamp === 'number' ? data.timestamp : 0;
  if (!ts && data.createdAt && typeof data.createdAt.toDate === 'function') {
    ts = data.createdAt.toDate().getTime();
  }
  return {
    id: d.id,
    sessionId: data.sessionId || d.id,
    userId: data.userId || '',
    userName: data.userName || 'Khách vãng lai',
    userEmail: data.userEmail || '',
    userAvatar: data.userAvatar || '',
    isLoggedIn: Boolean(data.isLoggedIn),
    isAdmin: Boolean(data.isAdmin),
    path: data.path || '/',
    pageTitle: data.pageTitle || getPageLabel(data.path || '/'),
    referrer: data.referrer || 'Trực tiếp',
    device: data.device || 'Desktop',
    browser: data.browser || 'Trình duyệt khác',
    os: data.os || 'Không rõ',
    screen: data.screen || '',
    language: data.language || 'vi',
    ip: data.ip || '',
    isp: data.isp || '',
    country: data.country || '',
    location: data.location || '',
    userAgent: data.userAgent || '',
    timestamp: ts,
    source: 'firestore',
  };
}

function mapFirestoreUserDoc(
  d: QueryDocumentSnapshot<DocumentData>
): RegisteredUserSummary {
  const data = d.data({ serverTimestamps: 'estimate' });
  const toMs = (val: any): number => {
    if (typeof val === 'number') return val;
    if (val && typeof val.toDate === 'function') return val.toDate().getTime();
    return 0;
  };
  return {
    id: d.id,
    name: data.name || 'Thành viên',
    email: data.email || '',
    username: data.username || '',
    avatar: data.avatar || '/images/logo.png',
    role: data.role || 'user',
    updatedAt: toMs(data.updatedAt),
    lastSeenAt: toMs(data.lastSeenAt) || toMs(data.updatedAt),
    lastPath: data.lastPath || '',
    lastPageTitle: data.lastPath ? getPageLabel(data.lastPath) : '',
    lastDevice: data.lastDevice || '',
    lastBrowser: data.lastBrowser || '',
    lastOs: data.lastOs || '',
    lastIp: data.lastIp || '',
    lastIsp: data.lastIsp || '',
    lastLocation: data.lastLocation || '',
  };
}

function mapFirestoreContactDoc(
  d: QueryDocumentSnapshot<DocumentData>
): ContactInquiryRecord {
  const data = d.data({ serverTimestamps: 'estimate' });
  let timestamp = 0;
  if (data.createdAt && typeof data.createdAt.toDate === 'function') {
    timestamp = data.createdAt.toDate().getTime();
  }
  return {
    id: d.id,
    name: data.name || 'Không rõ',
    email: data.email || '',
    service: data.service || 'Khác',
    message: data.message || '',
    timestamp,
  };
}

function extractErrorInfo(err: any): { code: string; message: string } {
  const code = typeof err?.code === 'string' ? err.code : 'unknown';
  if (code === 'permission-denied') {
    return {
      code,
      message:
        'Firestore chưa cấp quyền đọc/ghi cho collection này (permission-denied). Hãy cập nhật firestore.rules trên Firebase Console.',
    };
  }
  if (code === 'unavailable') {
    return {
      code,
      message:
        'Không kết nối được tới máy chủ Firestore (mạng yếu hoặc ngoại tuyến).',
    };
  }
  return {
    code,
    message: err?.message || 'Lỗi không xác định khi kết nối Firestore.',
  };
}

/**
 * Record a REAL website visit immediately (never blocks on geo/IP lookup).
 * Also updates real activity on `/users/{userId}` when logged in so Admin sees real logins
 * even if `/visits` rules haven't been published yet.
 */
export async function recordWebsiteVisit(path: string, user: User | null) {
  if (!path || path.startsWith('/admin')) return;

  const isAdminSession = user?.role === 'admin' || user?.username === 'admin';
  const sessionId = getOrCreateVisitorId();
  const dedupeKey = `${sessionId}:${path}:${user?.id || 'guest'}:${user?.name || ''}`;
  const now = Date.now();
  const lastLogged = recentPathLogs.get(dedupeKey);
  if (lastLogged && now - lastLogged < DEDUPE_WINDOW_MS) {
    return;
  }
  recentPathLogs.set(dedupeKey, now);

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const { device, browser, os } = parseUserAgent(ua);
  const screenSize =
    typeof window !== 'undefined'
      ? `${window.screen.width}x${window.screen.height}`
      : '';
  const language =
    typeof navigator !== 'undefined' ? navigator.language || 'vi' : 'vi';

  const visitId = `visit_${now}_${Math.random().toString(36).slice(2, 6)}`;
  const pageTitle = getPageLabel(path);
  const referrer = getReferrerLabel();

  const record: VisitLog = {
    id: visitId,
    sessionId,
    userId: user?.id || '',
    userName: user ? user.name : 'Khách vãng lai',
    userEmail: user?.email || '',
    userAvatar: user?.avatar || '',
    isLoggedIn: Boolean(user),
    isAdmin: isAdminSession,
    path,
    pageTitle,
    referrer,
    device,
    browser,
    os,
    screen: screenSize,
    language,
    ip: '',
    isp: '',
    country: '',
    location: '',
    userAgent: ua.slice(0, 220),
    timestamp: now,
    source: 'local',
  };

  // Mirror locally only as pending fallback
  saveLocalVisit(record);

  // 1. Write immediately to Firestore /visits (don't wait for slow mobile IP lookup)
  let visitWriteSucceeded = false;
  try {
    await setDoc(doc(db, 'visits', visitId), {
      id: visitId,
      sessionId: record.sessionId,
      userId: record.userId || '',
      userName: record.userName,
      userEmail: record.userEmail || '',
      userAvatar: record.userAvatar || '',
      isLoggedIn: record.isLoggedIn,
      isAdmin: isAdminSession,
      path: record.path,
      pageTitle: record.pageTitle,
      referrer: record.referrer,
      device: record.device,
      browser: record.browser,
      os: record.os,
      screen: record.screen,
      language: record.language,
      ip: '',
      isp: '',
      country: '',
      location: '',
      userAgent: record.userAgent || '',
      timestamp: record.timestamp,
      createdAt: serverTimestamp(),
    });
    visitWriteSucceeded = true;
    // Remove from local pending cache once server confirmed? Keep small copy marked firestore
    patchLocalVisit(visitId, { source: 'firestore' });
  } catch (err: any) {
    console.warn('Firestore /visits write error:', err?.code || err?.message || err);
  }

  // 2. If logged in as a real member (not built-in admin), also update /users/{userId}
  //    so Admin ALWAYS sees real logged-in accounts with device + time on server!
  const shouldSyncUserDoc = Boolean(user && !isAdminSession && user.id);
  if (shouldSyncUserDoc && user) {
    try {
      await setDoc(
        doc(db, 'users', user.id),
        {
          id: user.id,
          name: user.name,
          email: user.email,
          username: user.username || '',
          avatar: user.avatar || '/images/logo.png',
          role: user.role || 'user',
          lastSeenAt: serverTimestamp(),
          lastPath: path,
          lastDevice: device,
          lastBrowser: browser,
          lastOs: os,
        },
        { merge: true }
      );
    } catch (err: any) {
      console.warn('Firestore /users activity update error:', err?.code || err?.message || err);
    }
  }

  // 3. Non-blocking IP/ISP enrichment in background (never fakes missing info)
  fetchNetworkInfo().then(async (net) => {
    if (!net) return;
    patchLocalVisit(visitId, {
      ip: net.ip,
      isp: net.isp,
      country: net.country,
      location: net.estimatedLocation,
    });

    if (visitWriteSucceeded) {
      try {
        await updateDoc(doc(db, 'visits', visitId), {
          ip: net.ip,
          isp: net.isp,
          country: net.country,
          location: net.estimatedLocation,
        });
      } catch {
        // ignore enrichment update failure
      }
    }

    if (shouldSyncUserDoc && user) {
      try {
        await updateDoc(doc(db, 'users', user.id), {
          lastIp: net.ip,
          lastIsp: net.isp,
          lastLocation: net.estimatedLocation,
        });
      } catch {
        // ignore enrichment update failure
      }
    }
  });
}

/**
 * Subscribe to real-time website visit logs from Firestore.
 * Does NOT fabricate or silently disguise localStorage rows as server data.
 */
export function subscribeToVisits(
  onUpdate: (visits: VisitLog[], status: CollectionSyncState) => void
) {
  try {
    const colRef = collection(db, 'visits');
    const q = query(colRef, orderBy('timestamp', 'desc'), limit(250));

    return onSnapshot(
      q,
      (snapshot) => {
        const remoteVisits = snapshot.docs.map(mapFirestoreVisitDoc);
        // Only show unsynced local records separately flagged as 'local'
        const remoteIds = new Set(remoteVisits.map((v) => v.id));
        const pendingLocal = readLocalVisits().filter(
          (v) => v.source === 'local' && !remoteIds.has(v.id)
        );
        const merged = [...remoteVisits, ...pendingLocal].sort(
          (a, b) => b.timestamp - a.timestamp
        );
        onUpdate(merged, {
          connected: true,
          lastSyncedAt: Date.now(),
        });
      },
      (err) => {
        const info = extractErrorInfo(err);
        console.warn('Firestore /visits subscribe error:', info.code, info.message);
        // Show honest error state alongside any local-only logs on THIS device
        onUpdate(readLocalVisits(), {
          connected: false,
          errorCode: info.code,
          errorMessage: info.message,
          lastSyncedAt: Date.now(),
        });
      }
    );
  } catch (err: any) {
    const info = extractErrorInfo(err);
    onUpdate(readLocalVisits(), {
      connected: false,
      errorCode: info.code,
      errorMessage: info.message,
    });
    return () => {};
  }
}

export function subscribeToRegisteredUsers(
  onUpdate: (users: RegisteredUserSummary[], status: CollectionSyncState) => void
) {
  try {
    const colRef = collection(db, 'users');
    return onSnapshot(
      colRef,
      (snapshot) => {
        const users = snapshot.docs
          .map(mapFirestoreUserDoc)
          .sort((a, b) => (b.lastSeenAt || b.updatedAt || 0) - (a.lastSeenAt || a.updatedAt || 0));
        onUpdate(users, { connected: true, lastSyncedAt: Date.now() });
      },
      (err) => {
        const info = extractErrorInfo(err);
        onUpdate([], {
          connected: false,
          errorCode: info.code,
          errorMessage: info.message,
        });
      }
    );
  } catch (err: any) {
    const info = extractErrorInfo(err);
    onUpdate([], {
      connected: false,
      errorCode: info.code,
      errorMessage: info.message,
    });
    return () => {};
  }
}

export function subscribeToContactInquiries(
  onUpdate: (inquiries: ContactInquiryRecord[], status: CollectionSyncState) => void
) {
  try {
    const colRef = collection(db, 'contacts');
    const q = query(colRef, orderBy('createdAt', 'desc'), limit(100));
    return onSnapshot(
      q,
      (snapshot) => {
        const list = snapshot.docs.map(mapFirestoreContactDoc);
        onUpdate(list, { connected: true, lastSyncedAt: Date.now() });
      },
      (err) => {
        const info = extractErrorInfo(err);
        onUpdate([], {
          connected: false,
          errorCode: info.code,
          errorMessage: info.message,
        });
      }
    );
  } catch (err: any) {
    const info = extractErrorInfo(err);
    onUpdate([], {
      connected: false,
      errorCode: info.code,
      errorMessage: info.message,
    });
    return () => {};
  }
}

/**
 * Force a REAL server network fetch (bypassing Firestore local cache) for Admin Refresh button.
 */
export async function fetchAdminDataFromServer(): Promise<{
  visits: VisitLog[];
  visitsStatus: CollectionSyncState;
  users: RegisteredUserSummary[];
  usersStatus: CollectionSyncState;
  contacts: ContactInquiryRecord[];
  contactsStatus: CollectionSyncState;
}> {
  const now = Date.now();

  const [visitsRes, usersRes, contactsRes] = await Promise.allSettled([
    getDocsFromServer(
      query(collection(db, 'visits'), orderBy('timestamp', 'desc'), limit(250))
    ),
    getDocsFromServer(collection(db, 'users')),
    getDocsFromServer(
      query(collection(db, 'contacts'), orderBy('createdAt', 'desc'), limit(100))
    ),
  ]);

  let visits: VisitLog[] = [];
  let visitsStatus: CollectionSyncState;
  if (visitsRes.status === 'fulfilled') {
    const remoteVisits = visitsRes.value.docs.map(mapFirestoreVisitDoc);
    const remoteIds = new Set(remoteVisits.map((v) => v.id));
    const pendingLocal = readLocalVisits().filter(
      (v) => v.source === 'local' && !remoteIds.has(v.id)
    );
    visits = [...remoteVisits, ...pendingLocal].sort(
      (a, b) => b.timestamp - a.timestamp
    );
    visitsStatus = { connected: true, lastSyncedAt: now };
  } else {
    // Fallback try unordered query in case timestamp field is missing on older docs
    const err = visitsRes.reason;
    const info = extractErrorInfo(err);
    if (info.code === 'permission-denied') {
      visits = readLocalVisits();
      visitsStatus = {
        connected: false,
        errorCode: info.code,
        errorMessage: info.message,
        lastSyncedAt: now,
      };
    } else {
      try {
        const plainSnap = await getDocsFromServer(collection(db, 'visits'));
        visits = plainSnap.docs
          .map(mapFirestoreVisitDoc)
          .sort((a, b) => b.timestamp - a.timestamp);
        visitsStatus = { connected: true, lastSyncedAt: now };
      } catch (err2: any) {
        const info2 = extractErrorInfo(err2);
        visits = readLocalVisits();
        visitsStatus = {
          connected: false,
          errorCode: info2.code,
          errorMessage: info2.message,
          lastSyncedAt: now,
        };
      }
    }
  }

  let users: RegisteredUserSummary[] = [];
  let usersStatus: CollectionSyncState;
  if (usersRes.status === 'fulfilled') {
    users = usersRes.value.docs
      .map(mapFirestoreUserDoc)
      .sort(
        (a, b) =>
          (b.lastSeenAt || b.updatedAt || 0) - (a.lastSeenAt || a.updatedAt || 0)
      );
    usersStatus = { connected: true, lastSyncedAt: now };
  } else {
    const info = extractErrorInfo(usersRes.reason);
    usersStatus = {
      connected: false,
      errorCode: info.code,
      errorMessage: info.message,
      lastSyncedAt: now,
    };
  }

  let contacts: ContactInquiryRecord[] = [];
  let contactsStatus: CollectionSyncState;
  if (contactsRes.status === 'fulfilled') {
    contacts = contactsRes.value.docs.map(mapFirestoreContactDoc);
    contactsStatus = { connected: true, lastSyncedAt: now };
  } else {
    const info = extractErrorInfo(contactsRes.reason);
    contactsStatus = {
      connected: false,
      errorCode: info.code,
      errorMessage: info.message,
      lastSyncedAt: now,
    };
  }

  return {
    visits,
    visitsStatus,
    users,
    usersStatus,
    contacts,
    contactsStatus,
  };
}

export async function deleteVisitLog(visitId: string) {
  removeLocalVisit(visitId);
  try {
    await deleteDoc(doc(db, 'visits', visitId));
  } catch (err: any) {
    console.warn('Không thể xóa visit trên Firestore:', err?.code || err?.message || err);
  }
}

export async function clearAllVisitLogs() {
  clearLocalVisits();
  try {
    const snap = await getDocs(collection(db, 'visits'));
    if (snap.empty) return;
    const chunks: typeof snap.docs[] = [];
    for (let i = 0; i < snap.docs.length; i += 400) {
      chunks.push(snap.docs.slice(i, i + 400));
    }
    for (const chunk of chunks) {
      const batch = writeBatch(db);
      chunk.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (err: any) {
    console.warn('Không thể xóa toàn bộ visits trên Firestore:', err?.code || err?.message || err);
  }
}

export function formatRelativeTimeVi(timestamp: number): string {
  if (!timestamp) return 'Chưa có dữ liệu';
  const diffMs = Date.now() - timestamp;
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} ngày trước`;
  return new Date(timestamp).toLocaleDateString('vi-VN');
}

export function formatFullDateTimeVi(timestamp: number): string {
  if (!timestamp) return '—';
  return new Date(timestamp).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function formatTimeOnlyVi(timestamp: number): string {
  if (!timestamp) return '—';
  return new Date(timestamp).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const FIRESTORE_RULES_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /test/connection {
      allow read, write: if true;
    }
    match /users/{userId} {
      allow read, write: if true;
    }
    match /projects/{projectId} {
      allow read, write: if true;
      match /comments/{commentId} {
        allow read, write: if true;
      }
      match /likes/{likeId} {
        allow read, write: if true;
      }
    }
    match /contacts/{contactId} {
      allow read, write: if true;
    }
    match /visits/{visitId} {
      allow read, write: if true;
    }
  }
}`;
