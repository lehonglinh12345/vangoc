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
import { PROJECTS } from '../data/projects';
import {
  User,
  VisitLog,
  RegisteredUserSummary,
  ContactInquiryRecord,
  CollectionSyncState,
  GroupedVisitorSummary,
  PresenceState,
  SourceChannel,
} from '../types';
import {
  ClientHintsSnapshot,
  DeviceEnvironmentSignals,
  BotDetectionResult,
  parseDeviceAndBrowser,
  detectBot,
  attributeTrafficSource,
  classifyNetworkInfo,
  computeSoftFingerprintHash,
  computeHumanConfidence,
} from './visitorDetection';

const VISITOR_ID_KEY = '3covangoc_visitor_id';
const VISITOR_META_KEY = '3covangoc_visitor_meta';
const VISIT_SESSION_KEY = '3covangoc_visit_session';
const OWNER_DEVICE_KEY = '3covangoc_is_owner_device';
const LOCAL_VISITS_KEY = '3covangoc_visit_logs';
const NET_CACHE_KEY = '3covangoc_net_info_cache';

const MAX_LOCAL_VISITS = 200;
const DEDUPE_WINDOW_MS = 8_000;
const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes
const NET_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const NET_RETRY_COOLDOWN_MS = 20_000; // retry after 20s if failed
const HEARTBEAT_INTERVAL_MS = 45_000; // 45s active-only heartbeat
const IDLE_THRESHOLD_MS = 120_000; // 2 minutes without input = idle
export const ONLINE_WINDOW_MS = 95_000; // considered online if active within 95s

// In-memory dedupe tracker (prevents double logging from React StrictMode on same route)
let lastRouteKey = '';
let lastRouteLoggedAt = 0;
let pendingUpgradeUser: User | null = null;

export interface NetworkInfo {
  ip: string;
  rawIsp: string;
  asn: string;
  country: string;
  countryCode: string;
  region: string;
  city: string;
  estimatedLocation: string;
  ipTimezone: string;
  lookupSource: string;
  providerFlagProxy?: boolean;
  providerFlagHosting?: boolean;
}

interface VisitorMeta {
  firstSeenAt: number;
  visitCount: number;
  lastSessionId: string;
}

interface VisitSessionState {
  id: string;
  startedAt: number;
  lastActivityAt: number;
  entrySource: string;
  entryChannel: SourceChannel;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  clickIdType: string;
  pageCount: number;
  pathTrail: string[];
}

interface ActiveVisitContext {
  visitId: string;
  path: string;
  startedAt: number;
  lastActiveAt: number;
  lastTickAt: number;
  activeSeconds: number;
  maxScrollDepth: number;
  hasInteracted: boolean;
  interactionCount: number;
  isVisible: boolean;
  lastInputAt: number;
  presenceState: PresenceState;
  remoteConfirmed: boolean;
  botResult: BotDetectionResult;
  uaSource: 'client-hints' | 'user-agent';
  record: VisitLog;
  user: User | null;
  lastSentMilestone: number;
  lastFlushedSignature: string;
}

// Per-tab caches
let cachedHintsPromise: Promise<ClientHintsSnapshot | null> | null = null;
let cachedGpuRenderer: string | null = null;
let inflightNetPromise: Promise<NetworkInfo | null> | null = null;
let lastNetFailureAt = 0;

// Active visit state & listeners
let activeVisit: ActiveVisitContext | null = null;
let heartbeatTimer: number | null = null;
let engagementDebounceTimer: number | null = null;
let listenersAttached = false;
let isFlushingQueue = false;

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function isOwnerDeviceEnabled(): boolean {
  try {
    return localStorage.getItem(OWNER_DEVICE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setOwnerDeviceEnabled(enabled: boolean) {
  try {
    if (enabled) {
      localStorage.setItem(OWNER_DEVICE_KEY, 'true');
    } else {
      localStorage.removeItem(OWNER_DEVICE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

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

function readVisitorMeta(now: number): VisitorMeta {
  try {
    const raw = localStorage.getItem(VISITOR_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.firstSeenAt === 'number') {
        return {
          firstSeenAt: parsed.firstSeenAt,
          visitCount: Number(parsed.visitCount) || 0,
          lastSessionId: String(parsed.lastSessionId || ''),
        };
      }
    }
  } catch {
    // ignore
  }
  return { firstSeenAt: now, visitCount: 0, lastSessionId: '' };
}

function writeVisitorMeta(meta: VisitorMeta) {
  try {
    localStorage.setItem(VISITOR_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

function readVisitSession(): VisitSessionState | null {
  try {
    const raw = localStorage.getItem(VISIT_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.id === 'string' && typeof parsed.lastActivityAt === 'number') {
      return parsed as VisitSessionState;
    }
  } catch {
    // ignore
  }
  return null;
}

function writeVisitSession(session: VisitSessionState) {
  try {
    localStorage.setItem(VISIT_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

function getOrUpdateVisitSession(params: {
  now: number;
  path: string;
  attribution: {
    referrer: string;
    sourceChannel: SourceChannel;
    utmSource: string;
    utmMedium: string;
    utmCampaign: string;
    clickIdType: string;
  };
}): {
  session: VisitSessionState;
  isNewSession: boolean;
  isReturningVisitor: boolean;
  visitNumber: number;
  firstSeenAt: number;
  previousPath: string;
} {
  const existing = readVisitSession();
  const meta = readVisitorMeta(params.now);
  const hasExternalEntry =
    params.attribution.sourceChannel !== 'direct' &&
    params.attribution.sourceChannel !== 'internal';

  const expired = !existing || params.now - existing.lastActivityAt > SESSION_TIMEOUT_MS;
  // Treat a new external campaign click (utm or clickId) as starting a fresh attribution context
  const newCampaignArrival = Boolean(
    existing &&
      !expired &&
      (params.attribution.utmSource || params.attribution.clickIdType) &&
      existing.entrySource !== params.attribution.referrer
  );

  let session: VisitSessionState;
  let isNewSession = false;
  let previousPath = '';

  if (expired || newCampaignArrival) {
    isNewSession = true;
    const newId =
      's_' +
      params.now.toString(36) +
      '_' +
      Math.random().toString(36).slice(2, 7);
    const entrySource =
      params.attribution.sourceChannel === 'internal'
        ? 'Trực tiếp'
        : params.attribution.referrer;
    const entryChannel =
      params.attribution.sourceChannel === 'internal'
        ? 'direct'
        : params.attribution.sourceChannel;

    session = {
      id: newId,
      startedAt: params.now,
      lastActivityAt: params.now,
      entrySource,
      entryChannel,
      utmSource: params.attribution.utmSource,
      utmMedium: params.attribution.utmMedium,
      utmCampaign: params.attribution.utmCampaign,
      clickIdType: params.attribution.clickIdType,
      pageCount: 1,
      pathTrail: [params.path],
    };
  } else {
    const trail = Array.isArray(existing!.pathTrail) ? [...existing!.pathTrail] : [];
    const lastTrailPath = trail[trail.length - 1] || '';
    previousPath = lastTrailPath !== params.path ? lastTrailPath : '';
    const updatedTrail =
      lastTrailPath === params.path ? trail : [...trail, params.path].slice(-12);
    const nextPageCount =
      lastTrailPath === params.path ? existing!.pageCount || 1 : (existing!.pageCount || 1) + 1;

    session = {
      ...existing!,
      lastActivityAt: params.now,
      // Upgrade entry source only if previous was direct and now we have an external source
      entrySource:
        existing!.entryChannel === 'direct' && hasExternalEntry
          ? params.attribution.referrer
          : existing!.entrySource,
      entryChannel:
        existing!.entryChannel === 'direct' && hasExternalEntry
          ? params.attribution.sourceChannel
          : existing!.entryChannel,
      utmSource: existing!.utmSource || params.attribution.utmSource,
      utmMedium: existing!.utmMedium || params.attribution.utmMedium,
      utmCampaign: existing!.utmCampaign || params.attribution.utmCampaign,
      clickIdType: existing!.clickIdType || params.attribution.clickIdType,
      pageCount: nextPageCount,
      pathTrail: updatedTrail,
    };
  }

  let visitNumber = meta.visitCount || 0;
  if (isNewSession || visitNumber === 0) {
    visitNumber += 1;
    writeVisitorMeta({
      firstSeenAt: meta.firstSeenAt || params.now,
      visitCount: visitNumber,
      lastSessionId: session.id,
    });
  }
  writeVisitSession(session);

  return {
    session,
    isNewSession,
    isReturningVisitor: visitNumber > 1,
    visitNumber,
    firstSeenAt: meta.firstSeenAt || params.now,
    previousPath,
  };
}

export function getPageLabel(path: string): string {
  const cleanPath = (path || '/').split('?')[0].split('#')[0] || '/';
  if (cleanPath === '/' || cleanPath === '') return 'Trang chủ';
  if (cleanPath === '/profile') return 'Hồ sơ cá nhân';
  if (cleanPath === '/admin') return 'Trang quản trị';
  if (cleanPath === '/brand') return 'Thương hiệu';
  if (cleanPath.startsWith('/project/')) {
    const projectId = cleanPath.replace('/project/', '').split('/')[0];
    const matched = PROJECTS.find((p) => p.id === projectId);
    if (matched) return `Phim: ${matched.title}`;
    return `Dự án (${projectId})`;
  }
  return cleanPath;
}

function getGpuRendererOnce(): string {
  if (cachedGpuRenderer !== null) return cachedGpuRenderer;
  if (typeof document === 'undefined') return '';
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl') ||
        canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl) {
      cachedGpuRenderer = '';
      return '';
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    // Clean verbose ANGLE wrapper for concise display
    const cleaned = renderer
      .replace(/^ANGLE \((.*)\)$/i, '$1')
      .replace(/\s+Direct3D11.*$/i, '')
      .replace(/\s+vs_\d+_\d+.*$/i, '')
      .trim()
      .slice(0, 90);
    cachedGpuRenderer = cleaned;
    const lose = gl.getExtension('WEBGL_lose_context');
    lose?.loseContext();
  } catch {
    cachedGpuRenderer = '';
  }
  return cachedGpuRenderer;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), ms);
    promise
      .then((val) => {
        window.clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        window.clearTimeout(timer);
        resolve(null);
      });
  });
}

/**
 * Collects high-entropy User-Agent Client Hints & Brave signal (local & fast, defeats UA freeze).
 */
async function collectClientHints(): Promise<ClientHintsSnapshot | null> {
  if (typeof navigator === 'undefined') return null;
  if (!cachedHintsPromise) {
    cachedHintsPromise = (async () => {
      const nav = navigator as any;
      const result: ClientHintsSnapshot = {};
      let hasAny = false;

      if (nav.brave && typeof nav.brave.isBrave === 'function') {
        const isBrave = await withTimeout(Promise.resolve(nav.brave.isBrave()), 250);
        if (isBrave) {
          result.isBrave = true;
          hasAny = true;
        }
      }

      if (nav.userAgentData) {
        if (Array.isArray(nav.userAgentData.brands)) {
          result.brands = nav.userAgentData.brands;
          hasAny = true;
        }
        if (typeof nav.userAgentData.mobile === 'boolean') {
          result.mobile = nav.userAgentData.mobile;
          hasAny = true;
        }
        if (typeof nav.userAgentData.getHighEntropyValues === 'function') {
          const high = await withTimeout<any>(
            nav.userAgentData.getHighEntropyValues([
              'platform',
              'platformVersion',
              'model',
              'architecture',
              'bitness',
              'mobile',
              'fullVersionList',
            ]),
            350
          );
          if (high && typeof high === 'object') {
            result.platform = high.platform || result.platform;
            result.platformVersion = high.platformVersion || '';
            result.model = high.model || '';
            result.architecture = high.architecture || '';
            result.bitness = high.bitness || '';
            if (typeof high.mobile === 'boolean') result.mobile = high.mobile;
            if (Array.isArray(high.fullVersionList)) {
              result.fullVersionList = high.fullVersionList;
            }
            hasAny = true;
          }
        }
      }

      return hasAny ? result : null;
    })();
  }
  return cachedHintsPromise;
}

function collectEnvironmentSignals(): DeviceEnvironmentSignals {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      userAgent: '',
      platform: '',
      maxTouchPoints: 0,
      screenWidth: 0,
      screenHeight: 0,
      viewportWidth: 0,
      viewportHeight: 0,
      pixelRatio: 1,
      colorDepth: 0,
      language: 'vi',
      languages: ['vi'],
      timezone: '',
      connectionType: '',
      gpuRenderer: '',
      webdriver: false,
      hasAutomationGlobals: false,
    };
  }

  const nav = navigator as any;
  const win = window as any;
  let timezone = '';
  try {
    timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    timezone = '';
  }

  const conn = nav.connection || nav.mozConnection || nav.webkitConnection;
  const connectionType = conn
    ? String(conn.effectiveType || conn.type || '').trim()
    : '';

  const hasAutomationGlobals = Boolean(
    win._phantom ||
      win.__nightmare ||
      win.callPhantom ||
      win._selenium ||
      win.__webdriver_evaluate ||
      win.__driver_evaluate ||
      win.domAutomation ||
      win.domAutomationController
  );

  return {
    userAgent: navigator.userAgent || '',
    platform: navigator.platform || '',
    maxTouchPoints: navigator.maxTouchPoints || 0,
    screenWidth: window.screen?.width || 0,
    screenHeight: window.screen?.height || 0,
    viewportWidth: window.innerWidth || 0,
    viewportHeight: window.innerHeight || 0,
    pixelRatio: window.devicePixelRatio || 1,
    colorDepth: window.screen?.colorDepth || 0,
    cpuCores:
      typeof navigator.hardwareConcurrency === 'number'
        ? navigator.hardwareConcurrency
        : undefined,
    deviceMemory:
      typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
    language: navigator.language || 'vi',
    languages: Array.isArray(navigator.languages)
      ? Array.from(navigator.languages).slice(0, 5)
      : [navigator.language || 'vi'],
    timezone,
    connectionType,
    gpuRenderer: getGpuRendererOnce(),
    webdriver: Boolean(navigator.webdriver),
    hasAutomationGlobals,
  };
}

function readCachedNetworkInfo(): NetworkInfo | null {
  try {
    const raw = sessionStorage.getItem(NET_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      parsed.data &&
      typeof parsed.cachedAt === 'number' &&
      Date.now() - parsed.cachedAt < NET_CACHE_TTL_MS
    ) {
      return parsed.data as NetworkInfo;
    }
  } catch {
    // ignore
  }
  return null;
}

function writeCachedNetworkInfo(data: NetworkInfo) {
  try {
    sessionStorage.setItem(
      NET_CACHE_KEY,
      JSON.stringify({ data, cachedAt: Date.now() })
    );
  } catch {
    // ignore
  }
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 3500): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Multi-provider IP & ISP lookup with failover & short-term cache.
 * Never permanently caches null on transient mobile errors or ad blockers.
 */
async function fetchNetworkInfo(): Promise<NetworkInfo | null> {
  const cached = readCachedNetworkInfo();
  if (cached) return cached;

  if (lastNetFailureAt && Date.now() - lastNetFailureAt < NET_RETRY_COOLDOWN_MS) {
    return null;
  }

  if (inflightNetPromise) return inflightNetPromise;

  inflightNetPromise = (async (): Promise<NetworkInfo | null> => {
    try {
      // Provider 1: ipwho.is (rich ISP/ASN/country/city/timezone/security)
      const d1 = await fetchJsonWithTimeout('https://ipwho.is/', 3500);
      if (d1 && d1.success !== false && typeof d1.ip === 'string' && d1.ip) {
        const rawIsp =
          (d1.connection && (d1.connection.isp || d1.connection.org)) || '';
        const asn = d1.connection?.asn ? `AS${d1.connection.asn}` : '';
        const city = typeof d1.city === 'string' ? d1.city : '';
        const region = typeof d1.region === 'string' ? d1.region : '';
        const country = typeof d1.country === 'string' ? d1.country : '';
        const countryCode =
          typeof d1.country_code === 'string' ? d1.country_code : '';
        const locParts = [city, country].filter(
          (x) => x.trim().length > 0
        );
        const info: NetworkInfo = {
          ip: d1.ip,
          rawIsp: typeof rawIsp === 'string' ? rawIsp : '',
          asn,
          country,
          countryCode,
          region,
          city,
          estimatedLocation: locParts.join(', '),
          ipTimezone: typeof d1.timezone?.id === 'string' ? d1.timezone.id : '',
          lookupSource: 'ipwho.is',
          providerFlagProxy: Boolean(d1.security?.proxy || d1.security?.vpn),
          providerFlagHosting: Boolean(d1.security?.hosting),
        };
        writeCachedNetworkInfo(info);
        return info;
      }

      // Provider 2: ipapi.co
      const d2 = await fetchJsonWithTimeout('https://ipapi.co/json/', 3500);
      if (d2 && !d2.error && typeof d2.ip === 'string' && d2.ip) {
        const city = typeof d2.city === 'string' ? d2.city : '';
        const region = typeof d2.region === 'string' ? d2.region : '';
        const country = typeof d2.country_name === 'string' ? d2.country_name : '';
        const countryCode =
          typeof d2.country_code === 'string' ? d2.country_code : '';
        const info: NetworkInfo = {
          ip: d2.ip,
          rawIsp: typeof d2.org === 'string' ? d2.org : '',
          asn: typeof d2.asn === 'string' ? d2.asn : '',
          country,
          countryCode,
          region,
          city,
          estimatedLocation: [city, country].filter((x) => x.trim()).join(', '),
          ipTimezone: typeof d2.timezone === 'string' ? d2.timezone : '',
          lookupSource: 'ipapi.co',
        };
        writeCachedNetworkInfo(info);
        return info;
      }

      // Provider 3: freeipapi.com
      const d3 = await fetchJsonWithTimeout('https://freeipapi.com/api/json', 3500);
      if (d3 && typeof d3.ipAddress === 'string' && d3.ipAddress) {
        const city = typeof d3.cityName === 'string' ? d3.cityName : '';
        const region = typeof d3.regionName === 'string' ? d3.regionName : '';
        const country = typeof d3.countryName === 'string' ? d3.countryName : '';
        const countryCode =
          typeof d3.countryCode === 'string' ? d3.countryCode : '';
        const info: NetworkInfo = {
          ip: d3.ipAddress,
          rawIsp: '',
          asn: '',
          country,
          countryCode,
          region,
          city,
          estimatedLocation: [city, country].filter((x) => x.trim()).join(', '),
          ipTimezone: '',
          lookupSource: 'freeipapi.com',
          providerFlagProxy: Boolean(d3.isProxy),
        };
        writeCachedNetworkInfo(info);
        return info;
      }

      // Provider 4: minimal IP-only fallback
      const d4 = await fetchJsonWithTimeout('https://api.ipify.org?format=json', 3000);
      if (d4 && typeof d4.ip === 'string' && d4.ip) {
        const info: NetworkInfo = {
          ip: d4.ip,
          rawIsp: '',
          asn: '',
          country: '',
          countryCode: '',
          region: '',
          city: '',
          estimatedLocation: '',
          ipTimezone: '',
          lookupSource: 'ipify.org',
        };
        writeCachedNetworkInfo(info);
        return info;
      }

      lastNetFailureAt = Date.now();
      return null;
    } finally {
      inflightNetPromise = null;
    }
  })();

  return inflightNetPromise;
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

function computeScrollDepth(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
  const docEl = document.documentElement;
  const scrollTop = window.scrollY || docEl.scrollTop || 0;
  const totalHeight = Math.max(
    docEl.scrollHeight,
    document.body?.scrollHeight || 0
  );
  const viewHeight = window.innerHeight || docEl.clientHeight || 0;
  if (totalHeight <= viewHeight) return 100;
  const pct = ((scrollTop + viewHeight) / totalHeight) * 100;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

function updateActiveTiming(ctx: ActiveVisitContext, now: number) {
  const deltaSec = Math.max(0, (now - ctx.lastTickAt) / 1000);
  const isIdle = now - ctx.lastInputAt > IDLE_THRESHOLD_MS;
  if (ctx.isVisible && !isIdle) {
    // Cap each tick delta to avoid sleeping-laptop spikes
    ctx.activeSeconds += Math.min(deltaSec, HEARTBEAT_INTERVAL_MS / 1000 + 5);
  }
  ctx.lastTickAt = now;
  ctx.lastActiveAt = now;

  // Touch persistent session timestamp so multi-tab stays synchronized
  const session = readVisitSession();
  if (session && session.id === ctx.record.visitSessionId) {
    session.lastActivityAt = now;
    writeVisitSession(session);
  }
}

function buildEngagementPatch(
  ctx: ActiveVisitContext,
  overridePresence?: PresenceState
): Partial<VisitLog> {
  const now = Date.now();
  const durationSeconds = Math.max(0, Math.round((now - ctx.startedAt) / 1000));
  const activeSeconds = Math.max(0, Math.round(ctx.activeSeconds));
  const presenceState = overridePresence || ctx.presenceState;

  const confidence = computeHumanConfidence({
    isAdmin: ctx.record.isAdmin,
    isOwnerDevice: ctx.record.isOwnerDevice,
    botResult: ctx.botResult,
    uaSource: ctx.uaSource,
    isLoggedIn: ctx.record.isLoggedIn,
    hasInteracted: ctx.hasInteracted,
    interactionCount: ctx.interactionCount,
    activeSeconds,
    durationSeconds,
    maxScrollDepth: ctx.maxScrollDepth,
    sessionPageCount: ctx.record.sessionPageCount,
    isDatacenterIp: ctx.record.isDatacenterIp,
    timezoneMismatch: ctx.record.timezoneMismatch,
    presenceState,
  });

  return {
    presenceState,
    lastActiveAt: now,
    isVisible: ctx.isVisible,
    durationSeconds,
    activeSeconds,
    maxScrollDepth: ctx.maxScrollDepth,
    hasInteracted: ctx.hasInteracted,
    interactionCount: ctx.interactionCount,
    humanConfidence: confidence.score,
    trafficType: confidence.trafficType,
    confidenceReasons: confidence.reasons,
  };
}

async function flushActiveVisit(
  overridePresence?: PresenceState,
  force = false
) {
  const ctx = activeVisit;
  if (!ctx) return;

  const now = Date.now();
  updateActiveTiming(ctx, now);
  if (overridePresence) {
    ctx.presenceState = overridePresence;
  }

  const patch = buildEngagementPatch(ctx, overridePresence);
  const sig = `${patch.presenceState}|${patch.hasInteracted}|${Math.floor((patch.maxScrollDepth || 0) / 10)}|${Math.floor((patch.activeSeconds || 0) / 15)}|${patch.humanConfidence}`;
  if (!force && sig === ctx.lastFlushedSignature) {
    return;
  }
  ctx.lastFlushedSignature = sig;
  ctx.record = { ...ctx.record, ...patch };
  patchLocalVisit(ctx.visitId, patch);

  if (!ctx.remoteConfirmed) return;
  try {
    await updateDoc(doc(db, 'visits', ctx.visitId), stripUndefined(patch));
  } catch {
    // ignore transient unload/network update failures
  }
}

function scheduleEngagementSync(delayMs = 4000) {
  if (typeof window === 'undefined') return;
  if (engagementDebounceTimer !== null) {
    window.clearTimeout(engagementDebounceTimer);
  }
  engagementDebounceTimer = window.setTimeout(() => {
    engagementDebounceTimer = null;
    flushActiveVisit();
  }, delayMs);
}

function stopHeartbeat() {
  if (heartbeatTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
}

function startHeartbeat() {
  if (typeof window === 'undefined') return;
  stopHeartbeat();
  heartbeatTimer = window.setInterval(() => {
    const ctx = activeVisit;
    if (!ctx) {
      stopHeartbeat();
      return;
    }
    if (!ctx.isVisible) return;
    const isIdle = Date.now() - ctx.lastInputAt > IDLE_THRESHOLD_MS;
    const nextState: PresenceState = isIdle ? 'idle' : 'online';
    flushActiveVisit(nextState, nextState === 'online');
  }, HEARTBEAT_INTERVAL_MS);
}

function handleUserInteraction() {
  const ctx = activeVisit;
  if (!ctx) return;
  const now = Date.now();
  const wasFirst = !ctx.hasInteracted;
  const wasIdle = ctx.presenceState === 'idle';
  ctx.hasInteracted = true;
  ctx.interactionCount += 1;
  ctx.lastInputAt = now;
  ctx.presenceState = 'online';

  if (wasFirst || wasIdle) {
    scheduleEngagementSync(wasFirst ? 3500 : 1000);
  }
}

function handleScrollActivity() {
  const ctx = activeVisit;
  if (!ctx) return;
  const depth = computeScrollDepth();
  if (depth > ctx.maxScrollDepth) {
    ctx.maxScrollDepth = depth;
  }
  ctx.lastInputAt = Date.now();
  ctx.hasInteracted = true;
  ctx.interactionCount += 1;
  ctx.presenceState = 'online';

  const milestone = depth >= 90 ? 90 : depth >= 60 ? 60 : depth >= 25 ? 25 : 0;
  if (milestone > ctx.lastSentMilestone) {
    ctx.lastSentMilestone = milestone;
    scheduleEngagementSync(3500);
  }
}

function handleVisibilityChange() {
  const ctx = activeVisit;
  if (!ctx) return;
  const visible = document.visibilityState === 'visible';
  ctx.isVisible = visible;
  ctx.lastTickAt = Date.now();
  if (visible) {
    ctx.lastInputAt = Date.now();
    ctx.presenceState = 'online';
    startHeartbeat();
    flushActiveVisit('online', true);
  } else {
    stopHeartbeat();
    flushActiveVisit('left', true);
  }
}

function handlePageHide() {
  stopHeartbeat();
  flushActiveVisit('left', true);
}

function ensureEngagementListeners() {
  if (listenersAttached || typeof window === 'undefined') return;
  listenersAttached = true;

  window.addEventListener('pointerdown', handleUserInteraction, { passive: true });
  window.addEventListener('keydown', handleUserInteraction, { passive: true });
  window.addEventListener('touchstart', handleUserInteraction, { passive: true });
  window.addEventListener('scroll', handleScrollActivity, { passive: true });
  document.addEventListener('visibilitychange', handleVisibilityChange);
  window.addEventListener('pagehide', handlePageHide);
}

export function cleanupVisitorTracking() {
  if (engagementDebounceTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(engagementDebounceTimer);
    engagementDebounceTimer = null;
  }
  stopHeartbeat();
  if (!listenersAttached || typeof window === 'undefined') return;
  listenersAttached = false;

  window.removeEventListener('pointerdown', handleUserInteraction);
  window.removeEventListener('keydown', handleUserInteraction);
  window.removeEventListener('touchstart', handleUserInteraction);
  window.removeEventListener('scroll', handleScrollActivity);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  window.removeEventListener('pagehide', handlePageHide);
}

function toFirestorePayload(record: VisitLog) {
  return stripUndefined({
    id: record.id,
    sessionId: record.sessionId,
    visitSessionId: record.visitSessionId || record.sessionId,
    fingerprintHash: record.fingerprintHash || '',
    userId: record.userId || '',
    userName: record.userName,
    userEmail: record.userEmail || '',
    userAvatar: record.userAvatar || '',
    isLoggedIn: record.isLoggedIn,
    isAdmin: Boolean(record.isAdmin),
    isOwnerDevice: Boolean(record.isOwnerDevice),
    identifiedViaLogin: Boolean(record.identifiedViaLogin),
    isReturning: Boolean(record.isReturning),
    visitNumber: record.visitNumber || 1,
    firstSeenAt: record.firstSeenAt || record.timestamp,
    path: record.path,
    pageTitle: record.pageTitle || getPageLabel(record.path),
    previousPath: record.previousPath || '',
    sessionPageCount: record.sessionPageCount || 1,
    sessionPathTrail: record.sessionPathTrail || [record.path],
    referrer: record.referrer || 'Trực tiếp',
    referrerUrl: record.referrerUrl || '',
    sessionSource: record.sessionSource || record.referrer || 'Trực tiếp',
    sourceChannel: record.sourceChannel || 'direct',
    utmSource: record.utmSource || '',
    utmMedium: record.utmMedium || '',
    utmCampaign: record.utmCampaign || '',
    clickIdType: record.clickIdType || '',
    device: record.device,
    deviceModel: record.deviceModel || '',
    browser: record.browser,
    browserVersion: record.browserVersion || '',
    os: record.os,
    osVersion: record.osVersion || '',
    isInAppBrowser: Boolean(record.isInAppBrowser),
    inAppName: record.inAppName || '',
    uaSource: record.uaSource || 'user-agent',
    architecture: record.architecture || '',
    screen: record.screen || '',
    viewport: record.viewport || '',
    pixelRatio: record.pixelRatio || 1,
    colorDepth: record.colorDepth || 0,
    cpuCores: record.cpuCores,
    deviceMemory: record.deviceMemory,
    maxTouchPoints: record.maxTouchPoints || 0,
    gpuRenderer: record.gpuRenderer || '',
    language: record.language || 'vi',
    languages: record.languages || [record.language || 'vi'],
    timezone: record.timezone || '',
    connectionType: record.connectionType || '',
    ip: record.ip || '',
    ipVersion: record.ipVersion || '',
    isp: record.isp || '',
    rawIsp: record.rawIsp || '',
    asn: record.asn || '',
    country: record.country || '',
    countryCode: record.countryCode || '',
    region: record.region || '',
    city: record.city || '',
    location: record.location || '',
    ipTimezone: record.ipTimezone || '',
    networkLookupSource: record.networkLookupSource || '',
    isDatacenterIp: Boolean(record.isDatacenterIp),
    isVpnOrProxy: Boolean(record.isVpnOrProxy),
    networkHint: record.networkHint || '',
    timezoneMismatch: Boolean(record.timezoneMismatch),
    trafficType: record.trafficType || 'human',
    botName: record.botName || '',
    botReasons: record.botReasons || [],
    humanConfidence: record.humanConfidence ?? 55,
    confidenceReasons: record.confidenceReasons || [],
    presenceState: record.presenceState || 'online',
    lastActiveAt: record.lastActiveAt || record.timestamp,
    durationSeconds: record.durationSeconds || 0,
    activeSeconds: record.activeSeconds || 0,
    maxScrollDepth: record.maxScrollDepth || 0,
    hasInteracted: Boolean(record.hasInteracted),
    interactionCount: record.interactionCount || 0,
    isVisible: record.isVisible !== false,
    userAgent: record.userAgent || '',
    timestamp: record.timestamp,
  });
}

function mapFirestoreVisitDoc(d: QueryDocumentSnapshot<DocumentData>): VisitLog {
  const data = d.data({ serverTimestamps: 'estimate' });
  let ts = typeof data.timestamp === 'number' ? data.timestamp : 0;
  if (!ts && data.createdAt && typeof data.createdAt.toDate === 'function') {
    ts = data.createdAt.toDate().getTime();
  }
  const path = data.path || '/';
  return {
    id: d.id,
    sessionId: data.sessionId || d.id,
    visitSessionId: data.visitSessionId || data.sessionId || d.id,
    fingerprintHash: data.fingerprintHash || '',
    userId: data.userId || '',
    userName: data.userName || 'Khách vãng lai',
    userEmail: data.userEmail || '',
    userAvatar: data.userAvatar || '',
    isLoggedIn: Boolean(data.isLoggedIn),
    isAdmin: Boolean(data.isAdmin),
    isOwnerDevice: Boolean(data.isOwnerDevice),
    identifiedViaLogin: Boolean(data.identifiedViaLogin),
    isReturning:
      typeof data.isReturning === 'boolean' ? data.isReturning : undefined,
    visitNumber:
      typeof data.visitNumber === 'number' ? data.visitNumber : undefined,
    firstSeenAt:
      typeof data.firstSeenAt === 'number' ? data.firstSeenAt : undefined,
    path,
    pageTitle: data.pageTitle || getPageLabel(path),
    previousPath: data.previousPath || '',
    sessionPageCount:
      typeof data.sessionPageCount === 'number' ? data.sessionPageCount : 1,
    sessionPathTrail: Array.isArray(data.sessionPathTrail)
      ? data.sessionPathTrail
      : [path],
    referrer: data.referrer || 'Trực tiếp',
    referrerUrl: data.referrerUrl || '',
    sessionSource: data.sessionSource || data.referrer || 'Trực tiếp',
    sourceChannel: data.sourceChannel || undefined,
    utmSource: data.utmSource || '',
    utmMedium: data.utmMedium || '',
    utmCampaign: data.utmCampaign || '',
    clickIdType: data.clickIdType || '',
    device: data.device || 'Desktop',
    deviceModel: data.deviceModel || '',
    browser: data.browser || 'Trình duyệt khác',
    browserVersion: data.browserVersion || '',
    os: data.os || 'Không rõ',
    osVersion: data.osVersion || '',
    isInAppBrowser: Boolean(data.isInAppBrowser),
    inAppName: data.inAppName || '',
    uaSource: data.uaSource || undefined,
    architecture: data.architecture || '',
    screen: data.screen || '',
    viewport: data.viewport || '',
    pixelRatio:
      typeof data.pixelRatio === 'number' ? data.pixelRatio : undefined,
    colorDepth:
      typeof data.colorDepth === 'number' ? data.colorDepth : undefined,
    cpuCores: typeof data.cpuCores === 'number' ? data.cpuCores : undefined,
    deviceMemory:
      typeof data.deviceMemory === 'number' ? data.deviceMemory : undefined,
    maxTouchPoints:
      typeof data.maxTouchPoints === 'number' ? data.maxTouchPoints : undefined,
    gpuRenderer: data.gpuRenderer || '',
    language: data.language || 'vi',
    languages: Array.isArray(data.languages) ? data.languages : undefined,
    timezone: data.timezone || '',
    connectionType: data.connectionType || '',
    ip: data.ip || '',
    ipVersion: data.ipVersion || '',
    isp: data.isp || '',
    rawIsp: data.rawIsp || '',
    asn: data.asn || '',
    country: data.country || '',
    countryCode: data.countryCode || '',
    region: data.region || '',
    city: data.city || '',
    location: data.location || '',
    ipTimezone: data.ipTimezone || '',
    networkLookupSource: data.networkLookupSource || '',
    isDatacenterIp: Boolean(data.isDatacenterIp),
    isVpnOrProxy: Boolean(data.isVpnOrProxy),
    networkHint: data.networkHint || '',
    timezoneMismatch: Boolean(data.timezoneMismatch),
    trafficType: data.trafficType || (data.isAdmin ? 'admin' : 'human'),
    botName: data.botName || '',
    botReasons: Array.isArray(data.botReasons) ? data.botReasons : undefined,
    humanConfidence:
      typeof data.humanConfidence === 'number'
        ? data.humanConfidence
        : undefined,
    confidenceReasons: Array.isArray(data.confidenceReasons)
      ? data.confidenceReasons
      : undefined,
    presenceState: data.presenceState || undefined,
    lastActiveAt:
      typeof data.lastActiveAt === 'number' ? data.lastActiveAt : ts,
    durationSeconds:
      typeof data.durationSeconds === 'number'
        ? data.durationSeconds
        : undefined,
    activeSeconds:
      typeof data.activeSeconds === 'number' ? data.activeSeconds : undefined,
    maxScrollDepth:
      typeof data.maxScrollDepth === 'number' ? data.maxScrollDepth : undefined,
    hasInteracted: Boolean(data.hasInteracted),
    interactionCount:
      typeof data.interactionCount === 'number'
        ? data.interactionCount
        : undefined,
    isVisible: typeof data.isVisible === 'boolean' ? data.isVisible : undefined,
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
 * Syncs member activity summary on `/users/{userId}` (works even if `/visits` rules lag behind).
 */
async function syncUserActivityDoc(
  user: User,
  path: string,
  deviceLabel: string,
  browserLabel: string,
  osLabel: string,
  netPatch?: { lastIp?: string; lastIsp?: string; lastLocation?: string }
) {
  if (!user.id || user.role === 'admin' || user.username === 'admin') return;
  try {
    await setDoc(
      doc(db, 'users', user.id),
      stripUndefined({
        id: user.id,
        name: user.name,
        email: user.email,
        username: user.username || '',
        avatar: user.avatar || '/images/logo.png',
        role: user.role || 'user',
        lastSeenAt: serverTimestamp(),
        lastPath: path,
        lastDevice: deviceLabel,
        lastBrowser: browserLabel,
        lastOs: osLabel,
        ...netPatch,
      }),
      { merge: true }
    );
  } catch (err: any) {
    console.warn(
      'Firestore /users activity update error:',
      err?.code || err?.message || err
    );
  }
}

/**
 * Retries syncing any locally queued visits that failed while offline or before rules update.
 */
export async function flushPendingLocalVisits() {
  if (isFlushingQueue) return;
  const pending = readLocalVisits()
    .filter((v) => v.source === 'local')
    .slice(0, 20);
  if (pending.length === 0) return;

  isFlushingQueue = true;
  try {
    for (const v of pending) {
      try {
        await setDoc(doc(db, 'visits', v.id), {
          ...toFirestorePayload(v),
          createdAt: serverTimestamp(),
        });
        patchLocalVisit(v.id, { source: 'firestore' });
      } catch {
        // Stop early on first error (likely offline or permission-denied)
        break;
      }
    }
  } finally {
    isFlushingQueue = false;
  }
}

/**
 * Record a REAL website visit immediately with smart Client Hints, bot detection,
 * attribution, session journey, live presence & non-blocking multi-provider IP lookup.
 */
export async function recordWebsiteVisit(
  path: string,
  user: User | null,
  search = ''
) {
  if (!path) return;

  if (path.startsWith('/admin')) {
    if (activeVisit) {
      await flushActiveVisit('navigated', true);
      activeVisit = null;
      stopHeartbeat();
    }
    return;
  }

  const isOwnerDevice = isOwnerDeviceEnabled();
  const visitorId = getOrCreateVisitorId();
  const routeKey = `${visitorId}:${path}:${search}`;
  const now = Date.now();
  if (lastRouteKey === routeKey && now - lastRouteLoggedAt < DEDUPE_WINDOW_MS) {
    return;
  }
  lastRouteKey = routeKey;
  lastRouteLoggedAt = now;

  // Flush previous page's engagement cleanly before switching route
  if (activeVisit && activeVisit.path !== path) {
    await flushActiveVisit('navigated', true);
  }

  // Gather fast local environment & Client Hints (max 350ms, never blocks on network IP!)
  const env = collectEnvironmentSignals();
  const hints = await collectClientHints();

  // If user auth resolved while awaiting Client Hints, use the latest user
  const effectiveUser = pendingUpgradeUser || user;
  pendingUpgradeUser = null;
  const isAdminSession =
    effectiveUser?.role === 'admin' || effectiveUser?.username === 'admin';
  const parsed = parseDeviceAndBrowser(env.userAgent, hints, env.maxTouchPoints);
  const botResult = detectBot(env);

  const fingerprintHash = computeSoftFingerprintHash({
    screenWidth: env.screenWidth,
    screenHeight: env.screenHeight,
    pixelRatio: env.pixelRatio,
    colorDepth: env.colorDepth,
    timezone: env.timezone,
    language: env.language,
    platform: hints?.platform || env.platform || '',
    maxTouchPoints: env.maxTouchPoints,
    cpuCores: env.cpuCores,
    gpuRenderer: env.gpuRenderer,
  });

  const attribution = attributeTrafficSource({
    referrerUrl: typeof document !== 'undefined' ? document.referrer : '',
    currentHostname:
      typeof window !== 'undefined' ? window.location.hostname : '',
    search:
      search || (typeof window !== 'undefined' ? window.location.search : ''),
    isInAppBrowser: parsed.isInAppBrowser,
    inAppName: parsed.inAppName,
  });

  const sessionInfo = getOrUpdateVisitSession({
    now,
    path,
    attribution,
  });

  const initialConfidence = computeHumanConfidence({
    isAdmin: isAdminSession,
    isOwnerDevice,
    botResult,
    uaSource: parsed.uaSource,
    isLoggedIn: Boolean(effectiveUser),
    hasInteracted: false,
    interactionCount: 0,
    activeSeconds: 0,
    durationSeconds: 0,
    maxScrollDepth: 0,
    sessionPageCount: sessionInfo.session.pageCount,
    presenceState: 'online',
  });

  const visitId = `visit_${now}_${Math.random().toString(36).slice(2, 6)}`;
  const pageTitle = getPageLabel(path);
  const screenSize =
    env.screenWidth && env.screenHeight
      ? `${env.screenWidth}x${env.screenHeight}`
      : '';
  const viewportSize =
    env.viewportWidth && env.viewportHeight
      ? `${env.viewportWidth}x${env.viewportHeight}`
      : '';

  const browserDisplay = parsed.browserVersion
    ? `${parsed.browser} ${parsed.browserVersion}`
    : parsed.browser;

  const isVisible =
    typeof document !== 'undefined'
      ? document.visibilityState === 'visible'
      : true;

  const record: VisitLog = {
    id: visitId,
    sessionId: visitorId,
    visitSessionId: sessionInfo.session.id,
    fingerprintHash,
    userId: effectiveUser?.id || '',
    userName: effectiveUser ? effectiveUser.name : 'Khách vãng lai',
    userEmail: effectiveUser?.email || '',
    userAvatar: effectiveUser?.avatar || '',
    isLoggedIn: Boolean(effectiveUser),
    isAdmin: isAdminSession,
    isOwnerDevice,
    identifiedViaLogin: false,
    isReturning: sessionInfo.isReturningVisitor,
    visitNumber: sessionInfo.visitNumber,
    firstSeenAt: sessionInfo.firstSeenAt,
    path,
    pageTitle,
    previousPath: sessionInfo.previousPath,
    sessionPageCount: sessionInfo.session.pageCount,
    sessionPathTrail: sessionInfo.session.pathTrail,
    referrer: attribution.referrer,
    referrerUrl: attribution.referrerUrl,
    sessionSource: sessionInfo.session.entrySource,
    sourceChannel: sessionInfo.session.entryChannel,
    utmSource: sessionInfo.session.utmSource,
    utmMedium: sessionInfo.session.utmMedium,
    utmCampaign: sessionInfo.session.utmCampaign,
    clickIdType: sessionInfo.session.clickIdType,
    device: parsed.device,
    deviceModel: parsed.deviceModel,
    browser: browserDisplay,
    browserVersion: parsed.browserVersion,
    os: parsed.os,
    osVersion: parsed.osVersion,
    isInAppBrowser: parsed.isInAppBrowser,
    inAppName: parsed.inAppName,
    uaSource: parsed.uaSource,
    architecture: parsed.architecture,
    screen: screenSize,
    viewport: viewportSize,
    pixelRatio: env.pixelRatio,
    colorDepth: env.colorDepth,
    cpuCores: env.cpuCores,
    deviceMemory: env.deviceMemory,
    maxTouchPoints: env.maxTouchPoints,
    gpuRenderer: env.gpuRenderer,
    language: env.language,
    languages: env.languages,
    timezone: env.timezone,
    connectionType: env.connectionType,
    ip: '',
    ipVersion: '',
    isp: '',
    rawIsp: '',
    asn: '',
    country: '',
    countryCode: '',
    region: '',
    city: '',
    location: '',
    ipTimezone: '',
    networkLookupSource: '',
    isDatacenterIp: false,
    isVpnOrProxy: false,
    networkHint: '',
    timezoneMismatch: false,
    trafficType: initialConfidence.trafficType,
    botName: botResult.botName,
    botReasons: botResult.reasons,
    humanConfidence: initialConfidence.score,
    confidenceReasons: initialConfidence.reasons,
    presenceState: isVisible ? 'online' : 'idle',
    lastActiveAt: now,
    durationSeconds: 0,
    activeSeconds: 0,
    maxScrollDepth: 0,
    hasInteracted: false,
    interactionCount: 0,
    isVisible,
    userAgent: env.userAgent.slice(0, 260),
    timestamp: now,
    source: 'local',
  };

  // Start tracking engagement on this visit right away
  activeVisit = {
    visitId,
    path,
    startedAt: now,
    lastActiveAt: now,
    lastTickAt: now,
    activeSeconds: 0,
    maxScrollDepth: 0,
    hasInteracted: false,
    interactionCount: 0,
    isVisible,
    lastInputAt: now,
    presenceState: isVisible ? 'online' : 'idle',
    remoteConfirmed: false,
    botResult,
    uaSource: parsed.uaSource,
    record,
    user: effectiveUser,
    lastSentMilestone: 0,
    lastFlushedSignature: '',
  };

  ensureEngagementListeners();
  if (isVisible && !botResult.isBot) {
    startHeartbeat();
  }

  saveLocalVisit(record);

  // 1. Write immediately to Firestore /visits
  let visitWriteSucceeded = false;
  try {
    await setDoc(doc(db, 'visits', visitId), {
      ...toFirestorePayload(record),
      createdAt: serverTimestamp(),
    });
    visitWriteSucceeded = true;
    patchLocalVisit(visitId, { source: 'firestore' });
    if (activeVisit && activeVisit.visitId === visitId) {
      activeVisit.remoteConfirmed = true;
      activeVisit.record = { ...activeVisit.record, source: 'firestore' };
    }
  } catch (err: any) {
    console.warn(
      'Firestore /visits write error:',
      err?.code || err?.message || err
    );
  }

  // 2. Sync real member summary on /users/{userId}
  const shouldSyncUserDoc = Boolean(
    effectiveUser && !isAdminSession && effectiveUser.id
  );
  if (shouldSyncUserDoc && effectiveUser) {
    const deviceLabel = parsed.deviceModel
      ? `${parsed.device} (${parsed.deviceModel})`
      : parsed.device;
    syncUserActivityDoc(
      effectiveUser,
      path,
      deviceLabel,
      browserDisplay,
      parsed.os
    );
  }

  // 3. Non-blocking multi-provider IP/ISP/VPN/timezone enrichment
  fetchNetworkInfo().then(async (net) => {
    if (!net) return;
    const netClass = classifyNetworkInfo({
      ip: net.ip,
      rawIsp: net.rawIsp,
      countryCode: net.countryCode,
      browserTimezone: env.timezone,
      providerFlagProxy: net.providerFlagProxy,
      providerFlagHosting: net.providerFlagHosting,
    });

    const isCurrentActive = activeVisit && activeVisit.visitId === visitId;
    const ctxRecord = isCurrentActive ? activeVisit!.record : record;

    const recomputed = computeHumanConfidence({
      isAdmin: ctxRecord.isAdmin,
      isOwnerDevice: ctxRecord.isOwnerDevice,
      botResult,
      uaSource: parsed.uaSource,
      isLoggedIn: ctxRecord.isLoggedIn,
      hasInteracted: ctxRecord.hasInteracted,
      interactionCount: ctxRecord.interactionCount,
      activeSeconds: ctxRecord.activeSeconds,
      durationSeconds: ctxRecord.durationSeconds,
      maxScrollDepth: ctxRecord.maxScrollDepth,
      sessionPageCount: ctxRecord.sessionPageCount,
      isDatacenterIp: netClass.isDatacenterIp,
      timezoneMismatch: netClass.timezoneMismatch,
      presenceState: ctxRecord.presenceState,
    });

    const netPatch: Partial<VisitLog> = {
      ip: net.ip,
      ipVersion: netClass.ipVersion,
      isp: netClass.isp,
      rawIsp: netClass.rawIsp,
      asn: net.asn,
      country: net.country,
      countryCode: net.countryCode,
      region: net.region,
      city: net.city,
      location: net.estimatedLocation,
      ipTimezone: net.ipTimezone,
      networkLookupSource: net.lookupSource,
      isDatacenterIp: netClass.isDatacenterIp,
      isVpnOrProxy: netClass.isVpnOrProxy,
      networkHint: netClass.networkHint,
      timezoneMismatch: netClass.timezoneMismatch,
      humanConfidence: recomputed.score,
      trafficType: recomputed.trafficType,
      confidenceReasons: recomputed.reasons,
    };

    patchLocalVisit(visitId, netPatch);
    if (isCurrentActive && activeVisit) {
      activeVisit.record = { ...activeVisit.record, ...netPatch };
    }

    if (visitWriteSucceeded) {
      try {
        await updateDoc(doc(db, 'visits', visitId), stripUndefined(netPatch));
      } catch {
        // ignore enrichment update failure
      }
    }

    if (shouldSyncUserDoc && effectiveUser) {
      try {
        await updateDoc(
          doc(db, 'users', effectiveUser.id),
          stripUndefined({
            lastIp: net.ip,
            lastIsp: netClass.isp,
            lastLocation: net.estimatedLocation,
          })
        );
      } catch {
        // ignore enrichment update failure
      }
    }
  });
}

/**
 * When a guest logs in while viewing the current page, upgrade the active visit doc
 * in place instead of creating a duplicate pageview row!
 */
export async function upgradeActiveVisitWithUser(user: User | null) {
  if (!user) return;
  const ctx = activeVisit;
  if (!ctx) {
    // Hold briefly in case recordWebsiteVisit is still awaiting Client Hints
    pendingUpgradeUser = user;
    return;
  }

  const isAdminSession = user.role === 'admin' || user.username === 'admin';
  if (ctx.record.userId === user.id && ctx.record.userName === user.name) {
    return;
  }

  ctx.user = user;
  const recomputed = computeHumanConfidence({
    isAdmin: isAdminSession,
    isOwnerDevice: ctx.record.isOwnerDevice,
    botResult: ctx.botResult,
    uaSource: ctx.uaSource,
    isLoggedIn: true,
    hasInteracted: ctx.hasInteracted,
    interactionCount: ctx.interactionCount,
    activeSeconds: Math.round(ctx.activeSeconds),
    durationSeconds: Math.round((Date.now() - ctx.startedAt) / 1000),
    maxScrollDepth: ctx.maxScrollDepth,
    sessionPageCount: ctx.record.sessionPageCount,
    isDatacenterIp: ctx.record.isDatacenterIp,
    timezoneMismatch: ctx.record.timezoneMismatch,
    presenceState: ctx.presenceState,
  });

  const userPatch: Partial<VisitLog> = {
    userId: user.id,
    userName: user.name,
    userEmail: user.email || '',
    userAvatar: user.avatar || '',
    isLoggedIn: true,
    isAdmin: isAdminSession,
    identifiedViaLogin: true,
    humanConfidence: recomputed.score,
    trafficType: recomputed.trafficType,
    confidenceReasons: recomputed.reasons,
    lastActiveAt: Date.now(),
  };

  ctx.record = { ...ctx.record, ...userPatch };
  patchLocalVisit(ctx.visitId, userPatch);

  if (ctx.remoteConfirmed) {
    try {
      await updateDoc(doc(db, 'visits', ctx.visitId), stripUndefined(userPatch));
    } catch {
      // ignore
    }
  }

  if (!isAdminSession && user.id) {
    const deviceLabel = ctx.record.deviceModel
      ? `${ctx.record.device} (${ctx.record.deviceModel})`
      : ctx.record.device;
    await syncUserActivityDoc(
      user,
      ctx.path,
      deviceLabel,
      ctx.record.browser,
      ctx.record.os,
      ctx.record.ip
        ? {
            lastIp: ctx.record.ip,
            lastIsp: ctx.record.isp,
            lastLocation: ctx.record.location,
          }
        : undefined
    );
  }
}

/**
 * Checks if a visit log represents someone actively online right now.
 */
export function isVisitOnlineNow(visit: VisitLog, nowMs = Date.now()): boolean {
  if (visit.presenceState === 'left' || visit.presenceState === 'navigated') {
    return false;
  }
  const lastSeen = visit.lastActiveAt || visit.timestamp || 0;
  return lastSeen > 0 && nowMs - lastSeen <= ONLINE_WINDOW_MS;
}

/**
 * Smart cross-visit identity linking (honest hint, never overwrites confirmed login!).
 * If an anonymous guest visit shares the same persistent `sessionId` (or an unambiguous
 * `fingerprintHash` mapped to exactly 1 member account) with a logged-in visit, attaches `linkedAccountHint`.
 */
export function enrichVisitsWithIdentityLinks(visits: VisitLog[]): VisitLog[] {
  const byVisitorId = new Map<
    string,
    { userId: string; userName: string; userEmail: string }
  >();
  const byFingerprint = new Map<
    string,
    Map<string, { userId: string; userName: string; userEmail: string }>
  >();

  for (const v of visits) {
    if (!v.isLoggedIn || v.isAdmin || !v.userId) continue;
    if (v.sessionId && !byVisitorId.has(v.sessionId)) {
      byVisitorId.set(v.sessionId, {
        userId: v.userId,
        userName: v.userName,
        userEmail: v.userEmail || '',
      });
    }
    if (v.fingerprintHash) {
      let accounts = byFingerprint.get(v.fingerprintHash);
      if (!accounts) {
        accounts = new Map();
        byFingerprint.set(v.fingerprintHash, accounts);
      }
      accounts.set(v.userId, {
        userId: v.userId,
        userName: v.userName,
        userEmail: v.userEmail || '',
      });
    }
  }

  return visits.map((v) => {
    if (v.isLoggedIn || v.isAdmin) return v;
    const sameVisitor = byVisitorId.get(v.sessionId);
    if (sameVisitor) {
      return {
        ...v,
        linkedAccountHint: {
          userId: sameVisitor.userId,
          userName: sameVisitor.userName,
          userEmail: sameVisitor.userEmail,
          matchType: 'visitor_id',
        },
      };
    }
    if (v.fingerprintHash) {
      const fpAccounts = byFingerprint.get(v.fingerprintHash);
      // Only link by fingerprint if it uniquely maps to ONE account (avoid family shared device mix-ups)
      if (fpAccounts && fpAccounts.size === 1) {
        const only = Array.from(fpAccounts.values())[0];
        return {
          ...v,
          linkedAccountHint: {
            userId: only.userId,
            userName: only.userName,
            userEmail: only.userEmail,
            matchType: 'fingerprint',
          },
        };
      }
    }
    return v;
  });
}

/**
 * Groups visit logs into smart per-person / per-device summaries.
 * - Logged-in members are merged across devices by `userId`.
 * - Guests are grouped by `sessionId` (and annotated with possible duplicate devices sharing the same fingerprint).
 */
export function groupVisitsByVisitor(
  visits: VisitLog[],
  nowMs = Date.now()
): GroupedVisitorSummary[] {
  const enriched = enrichVisitsWithIdentityLinks(visits);

  // Track which visitorIds share the same fingerprintHash (e.g., cleared storage / in-app vs browser)
  const visitorsByFingerprint = new Map<string, Set<string>>();
  for (const v of enriched) {
    if (v.fingerprintHash && v.trafficType !== 'bot') {
      let set = visitorsByFingerprint.get(v.fingerprintHash);
      if (!set) {
        set = new Set();
        visitorsByFingerprint.set(v.fingerprintHash, set);
      }
      set.add(v.sessionId);
    }
  }

  const buckets = new Map<string, VisitLog[]>();
  for (const v of enriched) {
    const key =
      v.isLoggedIn && !v.isAdmin && v.userId
        ? `user:${v.userId}`
        : `device:${v.sessionId}`;
    let list = buckets.get(key);
    if (!list) {
      list = [];
      buckets.set(key, list);
    }
    list.push(v);
  }

  const summaries: GroupedVisitorSummary[] = [];
  for (const [key, list] of buckets.entries()) {
    list.sort((a, b) => b.timestamp - a.timestamp);
    const latest = list[0];
    const oldest = list[list.length - 1];

    const visitorIds = Array.from(new Set(list.map((v) => v.sessionId)));
    const fingerprintHashes = Array.from(
      new Set(list.map((v) => v.fingerprintHash).filter(Boolean) as string[])
    );
    const sessions = new Set(
      list.map((v) => v.visitSessionId || v.sessionId)
    );
    const pagesVisited = Array.from(
      new Set(list.map((v) => v.pageTitle || getPageLabel(v.path)))
    );
    const deviceCombos = new Set(
      list.map((v) => `${v.device}|${v.os}|${v.deviceModel || ''}`)
    );

    // Possible duplicate device IDs sharing fingerprint (excluding already grouped IDs)
    const otherIds = new Set<string>();
    for (const fp of fingerprintHashes) {
      const peers = visitorsByFingerprint.get(fp);
      if (!peers) continue;
      for (const peerId of peers) {
        if (!visitorIds.includes(peerId)) otherIds.add(peerId);
      }
    }

    const loggedInVisit = list.find((v) => v.isLoggedIn && !v.isAdmin);
    const linkedHint = list.find((v) => v.linkedAccountHint)?.linkedAccountHint;
    const isAdmin = list.some((v) => v.isAdmin);
    const isOwnerDevice = list.some((v) => v.isOwnerDevice);

    const anyBot = list.every((v) => v.trafficType === 'bot');
    const anySuspected = list.every(
      (v) => v.trafficType === 'bot' || v.trafficType === 'suspected_bot'
    );
    const trafficType = isAdmin || isOwnerDevice
      ? 'admin'
      : anyBot
      ? 'bot'
      : anySuspected
      ? 'suspected_bot'
      : 'human';

    const maxVisitNumber = Math.max(
      ...list.map((v) => v.visitNumber || 0),
      sessions.size
    );
    const firstSeenAt = Math.min(
      ...list.map((v) => v.firstSeenAt || v.timestamp || oldest.timestamp)
    );
    const lastSeenAt = Math.max(
      ...list.map((v) => v.lastActiveAt || v.timestamp)
    );

    const isOnlineNow = list.some((v) => isVisitOnlineNow(v, nowMs));
    const hasInteracted = list.some((v) => v.hasInteracted);
    const maxScrollDepth = Math.max(
      0,
      ...list.map((v) => v.maxScrollDepth || 0)
    );
    const totalActiveSeconds = list.reduce(
      (acc, v) => acc + (v.activeSeconds || 0),
      0
    );

    const confValues = list
      .map((v) => v.humanConfidence)
      .filter((x): x is number => typeof x === 'number');
    const avgHumanConfidence =
      confValues.length > 0
        ? Math.round(
            confValues.reduce((sum, n) => sum + n, 0) / confValues.length
          )
        : 55;

    const latestWithIp = list.find((v) => v.ip || v.isp || v.location) || latest;
    const entryVisit =
      [...list]
        .reverse()
        .find((v) => v.sourceChannel && v.sourceChannel !== 'direct' && v.sourceChannel !== 'internal') ||
      oldest;

    const deviceSummaryParts = [
      latest.deviceModel || latest.device,
      latest.os,
      latest.browser,
    ].filter(Boolean);

    const displayName = loggedInVisit
      ? loggedInVisit.userName
      : isAdmin
      ? latest.userName
      : linkedHint
      ? `Khách (${linkedHint.userName}?)`
      : 'Khách vãng lai';

    summaries.push({
      key,
      visitorIds,
      fingerprintHashes,
      possibleDuplicateDeviceCount: otherIds.size,
      displayName,
      userId: loggedInVisit?.userId || linkedHint?.userId,
      userEmail: loggedInVisit?.userEmail || linkedHint?.userEmail,
      userAvatar: loggedInVisit?.userAvatar || latest.userAvatar,
      isLoggedIn: Boolean(loggedInVisit),
      linkedFromSameDevice: !loggedInVisit && Boolean(linkedHint),
      isAdmin,
      isOwnerDevice,
      trafficType,
      botName: latest.botName,
      deviceSummary: deviceSummaryParts.join(' · '),
      device: latest.device,
      os: latest.os,
      browser: latest.browser,
      deviceModel: latest.deviceModel,
      isInAppBrowser: latest.isInAppBrowser,
      inAppName: latest.inAppName,
      screen: latest.screen,
      timezone: latest.timezone,
      language: latest.language,
      ip: latestWithIp.ip,
      isp: latestWithIp.isp,
      location: latestWithIp.location,
      networkHint: latestWithIp.networkHint,
      entrySource: entryVisit.sessionSource || entryVisit.referrer || 'Trực tiếp',
      sourceChannel: entryVisit.sourceChannel || 'direct',
      totalPageViews: list.length,
      totalSessions: sessions.size,
      visitNumber: maxVisitNumber,
      isReturning: maxVisitNumber > 1 || sessions.size > 1,
      isOnlineNow,
      presenceState: isOnlineNow
        ? 'online'
        : latest.presenceState || 'left',
      avgHumanConfidence,
      hasInteracted,
      maxScrollDepth,
      totalActiveSeconds,
      firstSeenAt,
      lastSeenAt,
      lastPath: latest.path,
      lastPageTitle: latest.pageTitle || getPageLabel(latest.path),
      pagesVisited,
      devicesUsedCount: deviceCombos.size,
      latestVisit: latest,
      visits: list,
    });
  }

  return summaries.sort((a, b) => {
    if (a.isOnlineNow !== b.isOnlineNow) return a.isOnlineNow ? -1 : 1;
    return b.lastSeenAt - a.lastSeenAt;
  });
}

/**
 * Subscribe to real-time website visit logs from Firestore (with unordered fallback).
 */
export function subscribeToVisits(
  onUpdate: (visits: VisitLog[], status: CollectionSyncState) => void
) {
  let fallbackUnsub: (() => void) | null = null;
  let cancelled = false;

  const mergeWithPending = (remoteVisits: VisitLog[]) => {
    const remoteIds = new Set(remoteVisits.map((v) => v.id));
    const pendingLocal = readLocalVisits().filter(
      (v) => v.source === 'local' && !remoteIds.has(v.id)
    );
    return [...remoteVisits, ...pendingLocal].sort(
      (a, b) => b.timestamp - a.timestamp
    );
  };

  try {
    const colRef = collection(db, 'visits');
    const q = query(colRef, orderBy('timestamp', 'desc'), limit(400));

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        if (cancelled) return;
        const remoteVisits = snapshot.docs.map(mapFirestoreVisitDoc);
        onUpdate(mergeWithPending(remoteVisits), {
          connected: true,
          lastSyncedAt: Date.now(),
        });
      },
      (err) => {
        if (cancelled) return;
        const info = extractErrorInfo(err);
        if (info.code === 'permission-denied') {
          onUpdate(readLocalVisits(), {
            connected: false,
            errorCode: info.code,
            errorMessage: info.message,
            lastSyncedAt: Date.now(),
          });
          return;
        }
        // Fallback unordered subscription if index/field mismatch occurs
        console.warn('Firestore /visits orderBy fallback:', info.code);
        fallbackUnsub = onSnapshot(
          colRef,
          (snap2) => {
            if (cancelled) return;
            const remoteVisits = snap2.docs.map(mapFirestoreVisitDoc);
            onUpdate(mergeWithPending(remoteVisits), {
              connected: true,
              lastSyncedAt: Date.now(),
            });
          },
          (err2) => {
            if (cancelled) return;
            const info2 = extractErrorInfo(err2);
            onUpdate(readLocalVisits(), {
              connected: false,
              errorCode: info2.code,
              errorMessage: info2.message,
              lastSyncedAt: Date.now(),
            });
          }
        );
      }
    );

    return () => {
      cancelled = true;
      unsub();
      if (fallbackUnsub) fallbackUnsub();
    };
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
          .sort(
            (a, b) =>
              (b.lastSeenAt || b.updatedAt || 0) -
              (a.lastSeenAt || a.updatedAt || 0)
          );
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
      query(collection(db, 'visits'), orderBy('timestamp', 'desc'), limit(400))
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
    const info = extractErrorInfo(visitsRes.reason);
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
          (b.lastSeenAt || b.updatedAt || 0) -
          (a.lastSeenAt || a.updatedAt || 0)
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
    console.warn(
      'Không thể xóa visit trên Firestore:',
      err?.code || err?.message || err
    );
  }
}

export async function clearAllVisitLogs() {
  clearLocalVisits();
  try {
    const snap = await getDocs(collection(db, 'visits'));
    if (snap.empty) return;
    const chunks: (typeof snap.docs)[] = [];
    for (let i = 0; i < snap.docs.length; i += 400) {
      chunks.push(snap.docs.slice(i, i + 400));
    }
    for (const chunk of chunks) {
      const batch = writeBatch(db);
      chunk.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  } catch (err: any) {
    console.warn(
      'Không thể xóa toàn bộ visits trên Firestore:',
      err?.code || err?.message || err
    );
  }
}

export function formatRelativeTimeVi(timestamp: number): string {
  if (!timestamp) return 'Chưa có dữ liệu';
  const diffMs = Math.max(0, Date.now() - timestamp);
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

export function formatDurationVi(seconds?: number): string {
  const s = Math.max(0, Math.round(seconds || 0));
  if (s <= 0) return '—';
  if (s < 60) return `${s}s`;
  const min = Math.floor(s / 60);
  const rem = s % 60;
  if (min < 60) return rem > 0 ? `${min}p ${rem}s` : `${min}p`;
  const hrs = Math.floor(min / 60);
  const remMin = min % 60;
  return remMin > 0 ? `${hrs}g ${remMin}p` : `${hrs}g`;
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
