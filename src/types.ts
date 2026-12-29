export type Language = 'vi' | 'en' | 'ja';

export interface Episode {
  id: string;
  title: string;
  description?: string;
  duration?: string;
  videoUrl?: string;
  thumbnail?: string;
  views?: string;
  date?: string;
  isPlaceholder?: boolean;
}

export interface Project {
  id: string;
  title: string;
  category: string;
  year: string;
  description: string;
  mainImage: string;
  gallery?: string[];
  color?: string;
  tags: string[];
  episodes: Episode[];
  views?: number;
  likes?: number;
}

export interface TeamMember {
  name: string;
  role: string;
  image: string;
  position?: 'top' | 'center' | 'bottom';
  facebook?: string;
}

export interface CommentReaction {
  like: number;
  heart: number;
}

export interface Comment {
  id: string;
  project_id: string;
  user_id: string;
  user_name: string;
  user_tag?: string;
  user_avatar?: string;
  content: string;
  created_at: string;
  is_edited?: boolean;
  is_pinned?: boolean;
  parent_id?: string | null;
  reply_to_name?: string;
  likes: number;
  user_reacted?: boolean;
  youtube_url?: string;
  timestamp?: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  username?: string;
  avatar?: string;
  role?: 'user' | 'admin';
}

export interface Product {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  image: string;
  images?: string[];
  description?: string;
  category?: string;
  variants?: string[];
  inStock?: boolean;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedVariant?: string;
}

export type TrafficType = 'human' | 'bot' | 'suspected_bot' | 'admin';
export type PresenceState = 'online' | 'idle' | 'left' | 'navigated';
export type SourceChannel =
  | 'direct'
  | 'social'
  | 'messaging'
  | 'search'
  | 'campaign'
  | 'referral'
  | 'internal';

export interface VisitLog {
  id: string;
  sessionId: string; // Persistent browser/device visitorId
  visitSessionId?: string; // Per-browsing-session ID (30-min inactivity window)
  fingerprintHash?: string; // Privacy-friendly soft device trait hash
  userId?: string;
  userName: string;
  userEmail?: string;
  userAvatar?: string;
  isLoggedIn: boolean;
  isAdmin?: boolean;
  isOwnerDevice?: boolean;
  identifiedViaLogin?: boolean;
  linkedAccountHint?: {
    userId?: string;
    userName: string;
    userEmail?: string;
    matchType: 'visitor_id' | 'fingerprint';
  };

  // New / Returning tracking
  isReturning?: boolean;
  visitNumber?: number; // Session number for this visitorId
  firstSeenAt?: number;

  // Navigation & Session journey
  path: string;
  pageTitle?: string;
  previousPath?: string;
  sessionPageCount?: number;
  sessionPathTrail?: string[];

  // Source & Campaign Attribution
  referrer: string;
  referrerUrl?: string;
  sessionSource?: string; // Original entry source preserved across internal nav
  sourceChannel?: SourceChannel;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  clickIdType?: string; // fbclid, ttclid, gclid, zarsrc, etc.

  // Device / Browser / OS / Hardware
  device: 'Mobile' | 'Tablet' | 'Desktop';
  deviceModel?: string; // Exact model from Client Hints on Android, if available
  browser: string;
  browserVersion?: string;
  os: string;
  osVersion?: string;
  isInAppBrowser?: boolean;
  inAppName?: string;
  uaSource?: 'client-hints' | 'user-agent';
  architecture?: string;
  screen: string;
  viewport?: string;
  pixelRatio?: number;
  colorDepth?: number;
  cpuCores?: number;
  deviceMemory?: number;
  maxTouchPoints?: number;
  gpuRenderer?: string;
  language: string;
  languages?: string[];
  timezone?: string;
  connectionType?: string; // 4g, 3g, 2g, slow-2g, wifi

  // Network & Geo (honest IP-level estimation)
  ip?: string;
  ipVersion?: 'IPv4' | 'IPv6' | '';
  isp?: string;
  rawIsp?: string;
  asn?: string;
  country?: string;
  countryCode?: string;
  region?: string;
  city?: string;
  location?: string;
  ipTimezone?: string;
  networkLookupSource?: string;
  isDatacenterIp?: boolean;
  isVpnOrProxy?: boolean;
  networkHint?: string; // Honest hint e.g. 'IP máy chủ / VPN', 'iCloud Private Relay', etc.
  timezoneMismatch?: boolean;

  // Bot & Human Confidence Analysis
  trafficType?: TrafficType;
  botName?: string;
  botReasons?: string[];
  humanConfidence?: number; // 0-100
  confidenceReasons?: string[];

  // Live Presence & Engagement
  presenceState?: PresenceState;
  lastActiveAt?: number;
  durationSeconds?: number;
  activeSeconds?: number;
  maxScrollDepth?: number; // 0-100
  hasInteracted?: boolean;
  interactionCount?: number;
  isVisible?: boolean;

  userAgent?: string;
  timestamp: number;
  source?: 'firestore' | 'local';
}

export interface GroupedVisitorSummary {
  key: string;
  visitorIds: string[];
  fingerprintHashes: string[];
  possibleDuplicateDeviceCount: number;
  displayName: string;
  userId?: string;
  userEmail?: string;
  userAvatar?: string;
  isLoggedIn: boolean;
  linkedFromSameDevice: boolean;
  isAdmin: boolean;
  isOwnerDevice: boolean;
  trafficType: TrafficType;
  botName?: string;
  deviceSummary: string;
  device: 'Mobile' | 'Tablet' | 'Desktop';
  os: string;
  browser: string;
  deviceModel?: string;
  isInAppBrowser?: boolean;
  inAppName?: string;
  screen?: string;
  timezone?: string;
  language?: string;
  ip?: string;
  isp?: string;
  location?: string;
  networkHint?: string;
  entrySource: string;
  sourceChannel?: SourceChannel;
  totalPageViews: number;
  totalSessions: number;
  visitNumber: number;
  isReturning: boolean;
  isOnlineNow: boolean;
  presenceState: PresenceState;
  avgHumanConfidence: number;
  hasInteracted: boolean;
  maxScrollDepth: number;
  totalActiveSeconds: number;
  firstSeenAt: number;
  lastSeenAt: number;
  lastPath: string;
  lastPageTitle: string;
  pagesVisited: string[];
  devicesUsedCount: number;
  latestVisit: VisitLog;
  visits: VisitLog[];
}

export interface RegisteredUserSummary {
  id: string;
  name: string;
  email: string;
  username?: string;
  avatar?: string;
  role?: string;
  updatedAt?: number;
  lastSeenAt?: number;
  lastPath?: string;
  lastPageTitle?: string;
  lastDevice?: string;
  lastBrowser?: string;
  lastOs?: string;
  lastIp?: string;
  lastIsp?: string;
  lastLocation?: string;
}

export interface CollectionSyncState {
  connected: boolean;
  errorCode?: string;
  errorMessage?: string;
  lastSyncedAt?: number;
}

export interface ContactInquiryRecord {
  id: string;
  name: string;
  email: string;
  service: string;
  message: string;
  timestamp: number;
}


