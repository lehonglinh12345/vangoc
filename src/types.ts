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

export interface VisitLog {
  id: string;
  sessionId: string;
  userId?: string;
  userName: string;
  userEmail?: string;
  userAvatar?: string;
  isLoggedIn: boolean;
  isAdmin?: boolean;
  path: string;
  pageTitle?: string;
  referrer: string;
  device: 'Mobile' | 'Tablet' | 'Desktop';
  browser: string;
  os: string;
  screen: string;
  language: string;
  ip?: string;
  isp?: string;
  country?: string;
  location?: string;
  userAgent?: string;
  timestamp: number;
  source?: 'firestore' | 'local';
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


