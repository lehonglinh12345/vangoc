import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  User,
  VisitLog,
  RegisteredUserSummary,
  ContactInquiryRecord,
} from '../types';

const VISITOR_ID_KEY = '3covangoc_visitor_id';
const LOCAL_VISITS_KEY = '3covangoc_visit_logs';
const MAX_LOCAL_VISITS = 300;
const DEDUPE_WINDOW_MS = 10_000;

// In-memory dedupe tracker (prevents double logging from React StrictMode)
const recentPathLogs = new Map<string, number>();

// Cached geo/IP lookup per page session so we don't spam external API
let cachedGeoPromise: Promise<{ ip: string; location: string }> | null = null;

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

  let device: 'Mobile' | 'Tablet' | 'Desktop' = 'Desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    device = 'Tablet';
  } else if (/mobi|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(ua)) {
    device = 'Mobile';
  }

  let browser = 'Trình duyệt khác';
  if (lower.includes('coccoc') || lower.includes('coc_coc_browser')) {
    browser = 'Cốc Cốc';
  } else if (lower.includes('edg/')) {
    browser = 'Edge';
  } else if (lower.includes('opr/') || lower.includes('opera')) {
    browser = 'Opera';
  } else if (lower.includes('chrome/') && !lower.includes('edg/')) {
    browser = 'Chrome';
  } else if (lower.includes('safari/') && !lower.includes('chrome/')) {
    browser = 'Safari';
  } else if (lower.includes('firefox/')) {
    browser = 'Firefox';
  } else if (lower.includes('zalo')) {
    browser = 'Zalo In-App';
  } else if (lower.includes('fban') || lower.includes('fbav')) {
    browser = 'Facebook In-App';
  }

  let os = 'Không rõ';
  if (lower.includes('windows nt 10') || lower.includes('windows nt 11')) {
    os = 'Windows';
  } else if (lower.includes('windows')) {
    os = 'Windows';
  } else if (lower.includes('android')) {
    os = 'Android';
  } else if (lower.includes('iphone') || lower.includes('ipad') || lower.includes('ipod')) {
    os = 'iOS';
  } else if (lower.includes('mac os x') || lower.includes('macintosh')) {
    os = 'macOS';
  } else if (lower.includes('linux')) {
    os = 'Linux';
  }

  return { device, browser, os };
}

function getPageLabel(path: string): string {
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

async function fetchVisitorGeo(): Promise<{ ip: string; location: string }> {
  if (!cachedGeoPromise) {
    cachedGeoPromise = (async () => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3000);
        const res = await fetch('https://ipwho.is/', { signal: controller.signal });
        clearTimeout(timeout);
        if (!res.ok) return { ip: '', location: '' };
        const data = await res.json();
        if (data && data.success !== false) {
          const parts = [data.city, data.country].filter(Boolean);
          return {
            ip: typeof data.ip === 'string' ? data.ip : '',
            location: parts.join(', '),
          };
        }
      } catch {
        // Adblock / offline / CORS — ignore silently
      }
      return { ip: '', location: '' };
    })();
  }
  return cachedGeoPromise;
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
    // Storage quota exceeded or unavailable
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

/**
 * Record a website visit into Firestore (with localStorage mirror/fallback).
 */
export async function recordWebsiteVisit(path: string, user: User | null) {
  if (!path || path.startsWith('/admin')) return;

  const isAdminSession = user?.role === 'admin';
  const sessionId = getOrCreateVisitorId();
  const dedupeKey = `${sessionId}:${path}:${user?.id || 'guest'}`;
  const now = Date.now();
  const lastLogged = recentPathLogs.get(dedupeKey);
  if (lastLogged && now - lastLogged < DEDUPE_WINDOW_MS) {
    return;
  }
  recentPathLogs.set(dedupeKey, now);

  // Skip recording the studio admin account's own browsing noise unless desired?
  // Actually logging it labeled clearly helps admin test immediately!
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const { device, browser, os } = parseUserAgent(ua);
  const screenSize =
    typeof window !== 'undefined'
      ? `${window.screen.width}x${window.screen.height}`
      : '';
  const language =
    typeof navigator !== 'undefined' ? navigator.language || 'vi' : 'vi';

  const geo = await fetchVisitorGeo();
  const visitId = `visit_${now}_${Math.random().toString(36).slice(2, 6)}`;

  const record: VisitLog = {
    id: visitId,
    sessionId,
    userId: user?.id || '',
    userName: user
      ? isAdminSession
        ? `${user.name}`
        : user.name
      : 'Khách vãng lai',
    userEmail: user?.email || '',
    userAvatar: user?.avatar || '',
    isLoggedIn: Boolean(user),
    path,
    pageTitle: getPageLabel(path),
    referrer: getReferrerLabel(),
    device,
    browser,
    os,
    screen: screenSize,
    language,
    ip: geo.ip,
    location: geo.location,
    userAgent: ua.slice(0, 220),
    timestamp: now,
    source: 'local',
  };

  // Always mirror locally for instant visibility & offline fallback
  saveLocalVisit(record);

  try {
    const docRef = doc(db, 'visits', visitId);
    await setDoc(docRef, {
      id: visitId,
      sessionId: record.sessionId,
      userId: record.userId || '',
      userName: record.userName,
      userEmail: record.userEmail || '',
      userAvatar: record.userAvatar || '',
      isLoggedIn: record.isLoggedIn,
      path: record.path,
      pageTitle: record.pageTitle || '',
      referrer: record.referrer,
      device: record.device,
      browser: record.browser,
      os: record.os,
      screen: record.screen,
      language: record.language,
      ip: record.ip || '',
      location: record.location || '',
      userAgent: record.userAgent || '',
      timestamp: record.timestamp,
      createdAt: serverTimestamp(),
    });
  } catch (err: any) {
    console.warn('Không thể ghi lượt truy cập lên Firestore (đã lưu cục bộ):', err?.message || err);
  }
}

/**
 * Subscribe to real-time website visit logs (merges Firestore + local fallback).
 */
export function subscribeToVisits(
  onUpdate: (visits: VisitLog[], firestoreConnected: boolean) => void
) {
  const localInitial = readLocalVisits();
  onUpdate(localInitial, false);

  try {
    const colRef = collection(db, 'visits');
    const q = query(colRef, orderBy('timestamp', 'desc'), limit(250));

    return onSnapshot(
      q,
      (snapshot) => {
        const remoteVisits: VisitLog[] = snapshot.docs.map((d) => {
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
            path: data.path || '/',
            pageTitle: data.pageTitle || getPageLabel(data.path || '/'),
            referrer: data.referrer || 'Trực tiếp',
            device: data.device || 'Desktop',
            browser: data.browser || 'Trình duyệt khác',
            os: data.os || 'Không rõ',
            screen: data.screen || '',
            language: data.language || 'vi',
            ip: data.ip || '',
            location: data.location || '',
            userAgent: data.userAgent || '',
            timestamp: ts || Date.now(),
            source: 'firestore',
          };
        });

        // Merge with any local visits not yet synced to Firestore
        const remoteIds = new Set(remoteVisits.map((v) => v.id));
        const unsyncedLocal = readLocalVisits().filter((v) => !remoteIds.has(v.id));
        const merged = [...remoteVisits, ...unsyncedLocal].sort(
          (a, b) => b.timestamp - a.timestamp
        );
        onUpdate(merged, true);
      },
      (err) => {
        console.warn('Firestore visits snapshot fallback to local:', err?.message || err);
        onUpdate(readLocalVisits(), false);
      }
    );
  } catch (err: any) {
    console.warn('Firestore visits subscribe error:', err?.message || err);
    return () => {};
  }
}

export async function deleteVisitLog(visitId: string) {
  removeLocalVisit(visitId);
  try {
    await deleteDoc(doc(db, 'visits', visitId));
  } catch (err: any) {
    console.warn('Không thể xóa visit trên Firestore:', err?.message || err);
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
    console.warn('Không thể xóa toàn bộ visits trên Firestore:', err?.message || err);
  }
}

export function subscribeToRegisteredUsers(
  onUpdate: (users: RegisteredUserSummary[]) => void
) {
  try {
    const colRef = collection(db, 'users');
    return onSnapshot(
      colRef,
      (snapshot) => {
        const users: RegisteredUserSummary[] = snapshot.docs.map((d) => {
          const data = d.data({ serverTimestamps: 'estimate' });
          let updatedAt = 0;
          if (data.updatedAt && typeof data.updatedAt.toDate === 'function') {
            updatedAt = data.updatedAt.toDate().getTime();
          }
          return {
            id: d.id,
            name: data.name || 'Thành viên',
            email: data.email || '',
            username: data.username || '',
            avatar: data.avatar || '/images/logo.png',
            role: data.role || 'user',
            updatedAt,
          };
        });
        users.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        onUpdate(users);
      },
      (err) => {
        console.warn('Firestore users snapshot error:', err?.message || err);
      }
    );
  } catch {
    return () => {};
  }
}

export function subscribeToContactInquiries(
  onUpdate: (inquiries: ContactInquiryRecord[]) => void
) {
  try {
    const colRef = collection(db, 'contacts');
    const q = query(colRef, orderBy('createdAt', 'desc'), limit(100));
    return onSnapshot(
      q,
      (snapshot) => {
        const list: ContactInquiryRecord[] = snapshot.docs.map((d) => {
          const data = d.data({ serverTimestamps: 'estimate' });
          let timestamp = Date.now();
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
        });
        onUpdate(list);
      },
      (err) => {
        console.warn('Firestore contacts snapshot error:', err?.message || err);
      }
    );
  } catch {
    return () => {};
  }
}

export function formatRelativeTimeVi(timestamp: number): string {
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
  return new Date(timestamp).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}
