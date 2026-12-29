import { SourceChannel, TrafficType } from '../types';

export interface ClientHintsSnapshot {
  platform?: string;
  platformVersion?: string;
  model?: string;
  architecture?: string;
  bitness?: string;
  mobile?: boolean;
  brands?: Array<{ brand: string; version: string }>;
  fullVersionList?: Array<{ brand: string; version: string }>;
  isBrave?: boolean;
}

export interface ParsedDeviceInfo {
  device: 'Mobile' | 'Tablet' | 'Desktop';
  deviceModel: string;
  browser: string;
  browserVersion: string;
  os: string;
  osVersion: string;
  isInAppBrowser: boolean;
  inAppName: string;
  uaSource: 'client-hints' | 'user-agent';
  architecture: string;
}

export interface DeviceEnvironmentSignals {
  userAgent: string;
  platform?: string;
  maxTouchPoints: number;
  screenWidth: number;
  screenHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  pixelRatio: number;
  colorDepth: number;
  cpuCores?: number;
  deviceMemory?: number;
  language: string;
  languages: string[];
  timezone: string;
  connectionType: string;
  gpuRenderer: string;
  webdriver: boolean;
  hasAutomationGlobals: boolean;
}

export interface BotDetectionResult {
  isBot: boolean;
  isSuspectedBot: boolean;
  botName: string;
  reasons: string[];
}

export interface AttributionResult {
  referrer: string;
  referrerUrl: string;
  sourceChannel: SourceChannel;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  clickIdType: string;
}

export interface NetworkClassification {
  ipVersion: 'IPv4' | 'IPv6' | '';
  isp: string;
  rawIsp: string;
  isDatacenterIp: boolean;
  isVpnOrProxy: boolean;
  networkHint: string;
  timezoneMismatch: boolean;
}

export interface HumanConfidenceResult {
  score: number;
  trafficType: TrafficType;
  reasons: string[];
}

// Ordered from most specific (social preview / AI / headless / SEO) to generic.
const BOT_UA_PATTERNS: Array<{ regex: RegExp; name: string }> = [
  { regex: /facebookexternalhit|facebot/i, name: 'Facebook Link Preview' },
  { regex: /meta-externalagent|meta-externalfetcher/i, name: 'Meta Crawler' },
  { regex: /googlebot|adsbot-google|mediapartners-google|google-inspectiontool|googleother/i, name: 'Googlebot' },
  { regex: /bingbot|adidxbot|bingpreview/i, name: 'Bingbot' },
  { regex: /coccocbot/i, name: 'Cốc Cốc Bot' },
  { regex: /zalo.*(bot|preview|crawler|spider)|zpreview/i, name: 'Zalo Link Preview' },
  { regex: /telegrambot/i, name: 'Telegram Preview' },
  { regex: /discordbot/i, name: 'Discord Preview' },
  { regex: /slackbot/i, name: 'Slack Preview' },
  { regex: /linkedinbot/i, name: 'LinkedIn Preview' },
  { regex: /whatsapp/i, name: 'WhatsApp Preview' },
  { regex: /twitterbot/i, name: 'X / Twitter Preview' },
  { regex: /pinterest(bot)?/i, name: 'Pinterest Bot' },
  { regex: /applebot/i, name: 'Applebot' },
  { regex: /duckduckbot/i, name: 'DuckDuckBot' },
  { regex: /yandex(bot|images|accessibility)/i, name: 'YandexBot' },
  { regex: /baiduspider/i, name: 'Baiduspider' },
  { regex: /bytespider|tiktokspider/i, name: 'ByteSpider (TikTok)' },
  { regex: /petalbot/i, name: 'PetalBot' },
  { regex: /gptbot|oai-searchbot|chatgpt-user/i, name: 'OpenAI Bot' },
  { regex: /claudebot|anthropic-ai/i, name: 'ClaudeBot' },
  { regex: /perplexitybot/i, name: 'PerplexityBot' },
  { regex: /ccbot/i, name: 'Common Crawl' },
  { regex: /ahrefsbot/i, name: 'AhrefsBot' },
  { regex: /semrushbot/i, name: 'SemrushBot' },
  { regex: /mj12bot/i, name: 'MJ12bot' },
  { regex: /dotbot/i, name: 'DotBot' },
  { regex: /uptimerobot|pingdom|statuscake|hetrixtools|datadog|newrelic/i, name: 'Uptime Monitor' },
  { regex: /chrome-lighthouse|lighthouse|gtmetrix|pagespeed|ptst\//i, name: 'Performance Scanner' },
  { regex: /headlesschrome/i, name: 'Headless Chrome' },
  { regex: /phantomjs/i, name: 'PhantomJS' },
  { regex: /playwright/i, name: 'Playwright Automation' },
  { regex: /puppeteer/i, name: 'Puppeteer Automation' },
  { regex: /selenium|chromedriver/i, name: 'Selenium Automation' },
  { regex: /curl\/|wget\/|python-requests|python-urllib|httpx\/|axios\/|node-fetch|undici|go-http-client|okhttp\/|libwww-perl|java\//i, name: 'HTTP Client / Script' },
  { regex: /\b(bot|crawler|spider|slurp|scraper|archiver|preview)\b/i, name: 'Crawler / Bot' },
];

// Friendly names for common Samsung / Google / Apple model codes returned by Client Hints.
const MODEL_FRIENDLY_MAP: Array<[RegExp, string]> = [
  [/^SM-S938/i, 'Galaxy S25 Ultra'],
  [/^SM-S936/i, 'Galaxy S25+'],
  [/^SM-S931/i, 'Galaxy S25'],
  [/^SM-S928/i, 'Galaxy S24 Ultra'],
  [/^SM-S926/i, 'Galaxy S24+'],
  [/^SM-S921/i, 'Galaxy S24'],
  [/^SM-S918/i, 'Galaxy S23 Ultra'],
  [/^SM-S916/i, 'Galaxy S23+'],
  [/^SM-S911/i, 'Galaxy S23'],
  [/^SM-S908/i, 'Galaxy S22 Ultra'],
  [/^SM-S906/i, 'Galaxy S22+'],
  [/^SM-S901/i, 'Galaxy S22'],
  [/^SM-F956/i, 'Galaxy Z Fold6'],
  [/^SM-F946/i, 'Galaxy Z Fold5'],
  [/^SM-F741/i, 'Galaxy Z Flip6'],
  [/^SM-F731/i, 'Galaxy Z Flip5'],
  [/^SM-A556/i, 'Galaxy A55'],
  [/^SM-A546/i, 'Galaxy A54'],
  [/^SM-A356/i, 'Galaxy A35'],
  [/^SM-A155|^SM-A156/i, 'Galaxy A15'],
  [/^SM-G998/i, 'Galaxy S21 Ultra'],
  [/^SM-G991/i, 'Galaxy S21'],
  [/^SM-N986/i, 'Galaxy Note20 Ultra'],
  [/^Pixel\s+\d/i, ''], // keep original Pixel name
];

function formatDeviceModel(rawModel?: string): string {
  const clean = (rawModel || '').trim();
  if (!clean || clean === 'K') return '';
  for (const [regex, friendly] of MODEL_FRIENDLY_MAP) {
    if (regex.test(clean)) {
      return friendly ? `${friendly} (${clean})` : clean;
    }
  }
  return clean;
}

function majorVersion(ver?: string): string {
  if (!ver) return '';
  const match = ver.match(/^(\d+)(?:\.(\d+))?/);
  if (!match) return ver;
  return match[2] && match[2] !== '0' ? `${match[1]}.${match[2]}` : match[1];
}

function extractVersion(ua: string, regex: RegExp): string {
  const match = ua.match(regex);
  return match && match[1] ? match[1].replace(/_/g, '.') : '';
}

function pickBrandFromHints(
  list?: Array<{ brand: string; version: string }>
): { name: string; version: string } | null {
  if (!Array.isArray(list) || list.length === 0) return null;
  const ignore = /not.?a.?brand|chromium/i;
  const priority: Array<{ match: RegExp; label: string }> = [
    { match: /microsoft edge/i, label: 'Edge' },
    { match: /coc.?coc/i, label: 'Cốc Cốc' },
    { match: /opera/i, label: 'Opera' },
    { match: /brave/i, label: 'Brave' },
    { match: /vivaldi/i, label: 'Vivaldi' },
    { match: /samsung internet/i, label: 'Samsung Internet' },
    { match: /yandex/i, label: 'Yandex Browser' },
    { match: /google chrome/i, label: 'Chrome' },
  ];

  for (const entry of priority) {
    const found = list.find((item) => entry.match.test(item.brand));
    if (found) {
      return { name: entry.label, version: majorVersion(found.version) };
    }
  }

  const fallback = list.find((item) => !ignore.test(item.brand));
  if (fallback) {
    return { name: fallback.brand, version: majorVersion(fallback.version) };
  }
  return null;
}

/**
 * Combines User-Agent Client Hints (accurate Windows 11, Android 13-16, real device model,
 * exact macOS version, Brave API) with enhanced UA parsing (including Vietnamese in-app browsers).
 */
export function parseDeviceAndBrowser(
  ua: string,
  hints?: ClientHintsSnapshot | null,
  maxTouchPoints = 0
): ParsedDeviceInfo {
  const safeUa = ua || '';
  const lower = safeUa.toLowerCase();
  const hasHints = Boolean(
    hints &&
      (hints.platform ||
        hints.platformVersion ||
        hints.model ||
        (hints.fullVersionList && hints.fullVersionList.length > 0))
  );

  // Detect In-App Browsers (very common in Vietnam traffic)
  let inAppName = '';
  if (/\bzalopc\b/i.test(safeUa)) {
    inAppName = 'Zalo PC';
  } else if (/\bzalo\b/i.test(safeUa)) {
    inAppName = 'Zalo';
  } else if (/messengerforios|orca-android|fb_iab.*messenger/i.test(safeUa)) {
    inAppName = 'Messenger';
  } else if (/\bfban\b|\bfbav\b|\bfb_iab\b/i.test(safeUa)) {
    inAppName = 'Facebook';
  } else if (/\bbarcelona\b|\bthreads\b/i.test(safeUa)) {
    inAppName = 'Threads';
  } else if (/\binstagram\b/i.test(safeUa)) {
    inAppName = 'Instagram';
  } else if (/musical_ly|tiktok|bytedancewebview|trill/i.test(safeUa)) {
    inAppName = 'TikTok';
  } else if (/\btelegram\b/i.test(safeUa)) {
    inAppName = 'Telegram';
  } else if (/\bline\//i.test(safeUa)) {
    inAppName = 'LINE';
  } else if (/micromessenger/i.test(safeUa)) {
    inAppName = 'WeChat';
  } else if (/\bgoogleapp\b|\bgsa\//i.test(safeUa)) {
    inAppName = 'Google App';
  } else if (/\byoutube\b/i.test(safeUa)) {
    inAppName = 'YouTube App';
  }

  const isInAppBrowser = Boolean(inAppName);
  const isTouchMac = /macintosh/i.test(safeUa) && maxTouchPoints > 1;
  const isDesktopZalo =
    inAppName === 'Zalo PC' ||
    (inAppName === 'Zalo' &&
      (/windows|macintosh|linux/i.test(safeUa) && !/android|iphone|ipad|ipod|mobile/i.test(safeUa)));

  if (isDesktopZalo) {
    inAppName = 'Zalo PC';
  }

  // Device type (Tablet / Mobile / Desktop)
  let device: 'Mobile' | 'Tablet' | 'Desktop' = 'Desktop';
  if (
    isTouchMac ||
    /ipad|tablet|playbook|silk|sm-t\d+|sm-x\d+|lenovo tb|kindle|(android(?!.*mobile))/i.test(safeUa)
  ) {
    device = 'Tablet';
  } else if (isDesktopZalo) {
    device = 'Desktop';
  } else if (
    hints?.mobile === true ||
    /mobi|iphone|ipod|android.*mobile|windows phone|blackberry|iemobile|opera mini/i.test(safeUa) ||
    (isInAppBrowser && /iphone|ipod|android/i.test(safeUa))
  ) {
    device = 'Mobile';
  }

  // Browser & version
  let browser = 'Trình duyệt khác';
  let browserVersion = '';
  const hintBrand = pickBrandFromHints(hints?.fullVersionList || hints?.brands);

  if (isInAppBrowser) {
    browser = inAppName.endsWith('App') || inAppName === 'Zalo PC'
      ? inAppName
      : `${inAppName} App`;
    browserVersion =
      extractVersion(safeUa, /zalo(?:theme)?[\/\s](\d+(?:\.\d+)?)/i) ||
      extractVersion(safeUa, /fbav\/(\d+(?:\.\d+)?)/i) ||
      extractVersion(safeUa, /instagram\s+(\d+(?:\.\d+)?)/i) ||
      extractVersion(safeUa, /musical_ly[_\/](\d+(?:\.\d+)?)/i) ||
      '';
  } else if (hints?.isBrave || /\bbrave\b/i.test(safeUa)) {
    browser = 'Brave';
    browserVersion =
      hintBrand?.name === 'Brave'
        ? hintBrand.version
        : majorVersion(extractVersion(safeUa, /chrome\/(\d+(?:\.\d+)?)/i));
  } else if (lower.includes('coccoc') || lower.includes('coc_coc_browser')) {
    browser = 'Cốc Cốc';
    browserVersion = majorVersion(extractVersion(safeUa, /coc_coc_browser\/(\d+(?:\.\d+)?)/i));
  } else if (/edg\/|edga\/|edgios\//i.test(safeUa)) {
    browser = 'Edge';
    browserVersion =
      hintBrand?.name === 'Edge'
        ? hintBrand.version
        : majorVersion(extractVersion(safeUa, /edg(?:a|ios)?\/(\d+(?:\.\d+)?)/i));
  } else if (/opr\/|opera|opt\//i.test(safeUa)) {
    browser = 'Opera';
    browserVersion =
      hintBrand?.name === 'Opera'
        ? hintBrand.version
        : majorVersion(extractVersion(safeUa, /(?:opr|opt|opera)\/(\d+(?:\.\d+)?)/i));
  } else if (/vivaldi/i.test(safeUa)) {
    browser = 'Vivaldi';
    browserVersion = majorVersion(extractVersion(safeUa, /vivaldi\/(\d+(?:\.\d+)?)/i));
  } else if (/samsungbrowser\//i.test(safeUa)) {
    browser = 'Samsung Internet';
    browserVersion = majorVersion(extractVersion(safeUa, /samsungbrowser\/(\d+(?:\.\d+)?)/i));
  } else if (/yabrowser\//i.test(safeUa)) {
    browser = 'Yandex Browser';
    browserVersion = majorVersion(extractVersion(safeUa, /yabrowser\/(\d+(?:\.\d+)?)/i));
  } else if (/duckduckgo\//i.test(safeUa) || /\bddg\//i.test(safeUa)) {
    browser = 'DuckDuckGo';
    browserVersion = majorVersion(extractVersion(safeUa, /(?:duckduckgo|ddg)\/(\d+(?:\.\d+)?)/i));
  } else if (/ucbrowser\//i.test(safeUa)) {
    browser = 'UC Browser';
    browserVersion = majorVersion(extractVersion(safeUa, /ucbrowser\/(\d+(?:\.\d+)?)/i));
  } else if (/miuibrowser\//i.test(safeUa)) {
    browser = 'Mi Browser';
    browserVersion = majorVersion(extractVersion(safeUa, /miuibrowser\/(\d+(?:\.\d+)?)/i));
  } else if (/heytapbrowser\//i.test(safeUa)) {
    browser = 'OPPO Browser';
    browserVersion = majorVersion(extractVersion(safeUa, /heytapbrowser\/(\d+(?:\.\d+)?)/i));
  } else if (/vivobrowser\//i.test(safeUa)) {
    browser = 'Vivo Browser';
    browserVersion = majorVersion(extractVersion(safeUa, /vivobrowser\/(\d+(?:\.\d+)?)/i));
  } else if (/huaweibrowser\//i.test(safeUa)) {
    browser = 'Huawei Browser';
    browserVersion = majorVersion(extractVersion(safeUa, /huaweibrowser\/(\d+(?:\.\d+)?)/i));
  } else if (/crios\//i.test(safeUa)) {
    browser = 'Chrome (iOS)';
    browserVersion = majorVersion(extractVersion(safeUa, /crios\/(\d+(?:\.\d+)?)/i));
  } else if (/fxios\//i.test(safeUa)) {
    browser = 'Firefox (iOS)';
    browserVersion = majorVersion(extractVersion(safeUa, /fxios\/(\d+(?:\.\d+)?)/i));
  } else if (/firefox\//i.test(safeUa)) {
    browser = 'Firefox';
    browserVersion = majorVersion(extractVersion(safeUa, /firefox\/(\d+(?:\.\d+)?)/i));
  } else if (/chrome\//i.test(safeUa)) {
    browser = hintBrand?.name || 'Chrome';
    browserVersion =
      hintBrand?.version || majorVersion(extractVersion(safeUa, /chrome\/(\d+(?:\.\d+)?)/i));
  } else if (/safari\//i.test(safeUa)) {
    browser = 'Safari';
    browserVersion = majorVersion(extractVersion(safeUa, /version\/(\d+(?:\.\d+)?)/i));
  } else if (hintBrand) {
    browser = hintBrand.name;
    browserVersion = hintBrand.version;
  }

  // OS & exact version (Client Hints defeats UA freeze on Windows 11, Android 13+, macOS 13+!)
  let os = 'Không rõ';
  let osVersion = '';
  const hintPlatform = (hints?.platform || '').toLowerCase();
  const hintPlatVer = (hints?.platformVersion || '').trim();
  const platMajor = Number.parseInt(hintPlatVer.split('.')[0] || '', 10);

  if (isTouchMac) {
    os = 'iPadOS';
    osVersion = extractVersion(safeUa, /version\/(\d+(?:\.\d+)?)/i);
  } else if (/ipad/i.test(safeUa)) {
    os = 'iPadOS';
    osVersion = extractVersion(safeUa, /OS (\d+[_.]\d+)/i);
  } else if (/iphone|ipod/i.test(safeUa)) {
    os = 'iOS';
    osVersion = extractVersion(safeUa, /OS (\d+[_.]\d+)/i);
  } else if (hintPlatform === 'android' || /android/i.test(safeUa)) {
    os = 'Android';
    if (hintPlatform === 'android' && hintPlatVer && !Number.isNaN(platMajor) && platMajor > 0) {
      osVersion = majorVersion(hintPlatVer);
    } else {
      osVersion = majorVersion(extractVersion(safeUa, /Android (\d+(?:\.\d+)?)/i));
    }
  } else if (hintPlatform === 'windows' || /windows/i.test(safeUa)) {
    if (hintPlatform === 'windows' && !Number.isNaN(platMajor)) {
      if (platMajor >= 13) {
        os = 'Windows 11';
        osVersion = '11';
      } else if (platMajor > 0) {
        os = 'Windows 10';
        osVersion = '10';
      } else if (/windows nt 6\.3/i.test(safeUa)) {
        os = 'Windows 8.1';
        osVersion = '8.1';
      } else if (/windows nt 6\.1/i.test(safeUa)) {
        os = 'Windows 7';
        osVersion = '7';
      } else {
        os = 'Windows';
      }
    } else if (/windows nt 10/i.test(safeUa)) {
      os = 'Windows 10/11';
      osVersion = '10/11';
    } else if (/windows nt 6\.3/i.test(safeUa)) {
      os = 'Windows 8.1';
      osVersion = '8.1';
    } else if (/windows nt 6\.1/i.test(safeUa)) {
      os = 'Windows 7';
      osVersion = '7';
    } else {
      os = 'Windows';
    }
  } else if (hintPlatform === 'macos' || /mac os x/i.test(safeUa)) {
    os = 'macOS';
    if (hintPlatform === 'macos' && hintPlatVer && !Number.isNaN(platMajor) && platMajor >= 10) {
      osVersion = majorVersion(hintPlatVer);
    } else {
      const macVer = extractVersion(safeUa, /Mac OS X (\d+[_.]\d+)/i);
      if (macVer && macVer !== '10.15') osVersion = macVer;
    }
  } else if (hintPlatform === 'chrome os' || /cros/i.test(safeUa)) {
    os = 'ChromeOS';
    osVersion = hintPlatVer ? majorVersion(hintPlatVer) : '';
  } else if (hintPlatform === 'linux' || /linux/i.test(safeUa)) {
    os = /ubuntu/i.test(safeUa) ? 'Ubuntu' : 'Linux';
  }

  const osLabel =
    os === 'Windows 10' || os === 'Windows 11' || os === 'Windows 10/11' || os === 'Windows 8.1' || os === 'Windows 7'
      ? os
      : osVersion
      ? `${os} ${osVersion}`
      : os;

  // Device model (exact from Client Hints on Android; honest type hint on Apple)
  let deviceModel = formatDeviceModel(hints?.model);
  if (!deviceModel) {
    if (/iphone/i.test(safeUa)) {
      deviceModel = 'iPhone';
    } else if (/ipad/i.test(safeUa) || isTouchMac) {
      deviceModel = 'iPad';
    } else if (/ipod/i.test(safeUa)) {
      deviceModel = 'iPod touch';
    }
  }

  // Architecture string
  let architecture = '';
  if (hints?.architecture) {
    architecture = hints.bitness
      ? `${hints.architecture}-${hints.bitness}`
      : hints.architecture;
  } else if (/arm64|aarch64/i.test(safeUa)) {
    architecture = 'arm-64';
  } else if (/win64|wow64|x86_64|x64/i.test(safeUa)) {
    architecture = 'x86-64';
  }

  return {
    device,
    deviceModel,
    browser,
    browserVersion,
    os: osLabel,
    osVersion,
    isInAppBrowser,
    inAppName,
    uaSource: hasHints ? 'client-hints' : 'user-agent',
    architecture,
  };
}

/**
 * Detects bots, social link previews (Facebook/Zalo/Telegram/Discord), AI crawlers,
 * search engine spiders, and browser automation (Playwright/Puppeteer/Headless).
 */
export function detectBot(env: DeviceEnvironmentSignals): BotDetectionResult {
  const reasons: string[] = [];
  const ua = env.userAgent || '';

  for (const rule of BOT_UA_PATTERNS) {
    if (rule.regex.test(ua)) {
      reasons.push(`User-Agent khớp ${rule.name}`);
      return {
        isBot: true,
        isSuspectedBot: false,
        botName: rule.name,
        reasons,
      };
    }
  }

  if (env.webdriver) {
    reasons.push('navigator.webdriver = true (trình duyệt tự động)');
    return {
      isBot: true,
      isSuspectedBot: false,
      botName: 'Trình duyệt tự động (WebDriver)',
      reasons,
    };
  }

  if (env.hasAutomationGlobals) {
    reasons.push('Phát hiện biến toàn cục của Selenium/PhantomJS');
    return {
      isBot: true,
      isSuspectedBot: false,
      botName: 'Automation Tool',
      reasons,
    };
  }

  let suspicionPoints = 0;
  if (!ua.trim()) {
    suspicionPoints += 3;
    reasons.push('Thiếu User-Agent');
  }
  if (env.screenWidth === 0 || env.screenHeight === 0) {
    suspicionPoints += 2;
    reasons.push('Kích thước màn hình bằng 0');
  }
  if (!env.languages || env.languages.length === 0) {
    suspicionPoints += 1;
    reasons.push('Trình duyệt không khai báo ngôn ngữ');
  }
  if (env.gpuRenderer && /swiftshader|llvmpipe|software renderer/i.test(env.gpuRenderer)) {
    suspicionPoints += 1;
    reasons.push('Render đồ họa phần mềm (hay gặp ở headless)');
  }

  if (suspicionPoints >= 3) {
    return {
      isBot: false,
      isSuspectedBot: true,
      botName: 'Nghi ngờ tự động',
      reasons,
    };
  }

  return {
    isBot: false,
    isSuspectedBot: false,
    botName: '',
    reasons,
  };
}

const KNOWN_DOMAINS: Array<{
  regex: RegExp;
  label: string;
  channel: SourceChannel;
}> = [
  { regex: /(^|\.)(facebook|fb)\.(com|me|watch)$/i, label: 'Facebook', channel: 'social' },
  { regex: /(^|\.)messenger\.com$/i, label: 'Messenger', channel: 'messaging' },
  { regex: /(^|\.)zalo\.(me|vn)$/i, label: 'Zalo', channel: 'messaging' },
  { regex: /(^|\.)instagram\.com$/i, label: 'Instagram', channel: 'social' },
  { regex: /(^|\.)threads\.(net|com)$/i, label: 'Threads', channel: 'social' },
  { regex: /(^|\.)(tiktok\.com|vm\.tiktok\.com)$/i, label: 'TikTok', channel: 'social' },
  { regex: /(^|\.)(youtube\.com|youtu\.be)$/i, label: 'YouTube', channel: 'social' },
  { regex: /(^|\.)(t\.me|telegram\.org|web\.telegram\.org)$/i, label: 'Telegram', channel: 'messaging' },
  { regex: /(^|\.)(x\.com|twitter\.com|t\.co)$/i, label: 'X (Twitter)', channel: 'social' },
  { regex: /(^|\.)reddit\.com$/i, label: 'Reddit', channel: 'social' },
  { regex: /(^|\.)(linkedin\.com|lnkd\.in)$/i, label: 'LinkedIn', channel: 'social' },
  { regex: /(^|\.)pinterest\.(com|vn)$/i, label: 'Pinterest', channel: 'social' },
  { regex: /(^|\.)google\.[a-z.]+$/i, label: 'Google Search', channel: 'search' },
  { regex: /(^|\.)bing\.com$/i, label: 'Bing Search', channel: 'search' },
  { regex: /(^|\.)coccoc\.com$/i, label: 'Cốc Cốc Search', channel: 'search' },
  { regex: /(^|\.)duckduckgo\.com$/i, label: 'DuckDuckGo', channel: 'search' },
  { regex: /(^|\.)yahoo\.com$/i, label: 'Yahoo Search', channel: 'search' },
  { regex: /(^|\.)yandex\.[a-z.]+$/i, label: 'Yandex Search', channel: 'search' },
  { regex: /(^|\.)chatgpt\.com$/i, label: 'ChatGPT', channel: 'referral' },
  { regex: /(^|\.)perplexity\.ai$/i, label: 'Perplexity', channel: 'referral' },
  { regex: /(^|\.)claude\.ai$/i, label: 'Claude', channel: 'referral' },
  { regex: /(^|\.)github\.com$/i, label: 'GitHub', channel: 'referral' },
];

const CLICK_ID_MAP: Array<{ param: string; label: string; channel: SourceChannel }> = [
  { param: 'fbclid', label: 'Facebook', channel: 'social' },
  { param: 'ttclid', label: 'TikTok', channel: 'social' },
  { param: 'gclid', label: 'Google Ads', channel: 'campaign' },
  { param: 'gad_source', label: 'Google Ads', channel: 'campaign' },
  { param: 'msclkid', label: 'Bing Ads', channel: 'campaign' },
  { param: 'igshid', label: 'Instagram', channel: 'social' },
  { param: 'zarsrc', label: 'Zalo', channel: 'messaging' },
  { param: 'gidzl', label: 'Zalo', channel: 'messaging' },
  { param: 'twclid', label: 'X (Twitter)', channel: 'social' },
];

function inferChannelFromUtm(utmSource: string, utmMedium: string): SourceChannel {
  const s = `${utmSource} ${utmMedium}`.toLowerCase();
  if (/cpc|ppc|paid|ads|banner|campaign|promo/.test(s)) return 'campaign';
  if (/zalo|messenger|telegram|whatsapp|chat|sms/.test(s)) return 'messaging';
  if (/facebook|fb|tiktok|instagram|youtube|threads|twitter|social/.test(s)) return 'social';
  if (/google|bing|coccoc|organic|seo|search/.test(s)) return 'search';
  return 'campaign';
}

function channelFromInApp(inAppName: string): SourceChannel {
  if (/zalo|messenger|telegram|line|wechat/i.test(inAppName)) return 'messaging';
  if (/facebook|tiktok|instagram|threads|youtube/i.test(inAppName)) return 'social';
  if (/google/i.test(inAppName)) return 'search';
  return 'referral';
}

/**
 * Smarter traffic source attribution combining UTM params, click IDs (fbclid/zarsrc/ttclid/gclid),
 * document.referrer normalization, and in-app browser fallback (Zalo/FB/TikTok strip referrers!).
 */
export function attributeTrafficSource(params: {
  referrerUrl: string;
  currentHostname: string;
  search: string;
  isInAppBrowser: boolean;
  inAppName: string;
}): AttributionResult {
  const rawRef = (params.referrerUrl || '').trim();
  const qs = new URLSearchParams(params.search || '');
  const utmSource = (qs.get('utm_source') || '').trim();
  const utmMedium = (qs.get('utm_medium') || '').trim();
  const utmCampaign = (qs.get('utm_campaign') || '').trim();

  let clickIdType = '';
  let clickLabel = '';
  let clickChannel: SourceChannel = 'referral';
  for (const item of CLICK_ID_MAP) {
    if (qs.has(item.param)) {
      clickIdType = item.param;
      clickLabel = item.label;
      clickChannel = item.channel;
      break;
    }
  }

  // 1. Explicit UTM takes top priority
  if (utmSource) {
    const label = utmCampaign
      ? `${utmSource} (${utmCampaign})`
      : utmMedium
      ? `${utmSource} / ${utmMedium}`
      : utmSource;
    return {
      referrer: label,
      referrerUrl: rawRef,
      sourceChannel: inferChannelFromUtm(utmSource, utmMedium),
      utmSource,
      utmMedium,
      utmCampaign,
      clickIdType,
    };
  }

  // 2. Click ID (e.g., fbclid, zarsrc, gidzl, ttclid, gclid)
  if (clickIdType) {
    return {
      referrer: `${clickLabel} (${clickIdType})`,
      referrerUrl: rawRef,
      sourceChannel: clickChannel,
      utmSource,
      utmMedium,
      utmCampaign,
      clickIdType,
    };
  }

  // 3. Parse HTTP referrer
  if (rawRef) {
    try {
      const refUrl = new URL(rawRef);
      const host = refUrl.hostname.toLowerCase().replace(/^www\./, '');
      const currHost = (params.currentHostname || '').toLowerCase().replace(/^www\./, '');
      if (currHost && host === currHost) {
        return {
          referrer: 'Nội bộ',
          referrerUrl: rawRef,
          sourceChannel: 'internal',
          utmSource,
          utmMedium,
          utmCampaign,
          clickIdType,
        };
      }

      for (const known of KNOWN_DOMAINS) {
        if (known.regex.test(host)) {
          return {
            referrer: known.label,
            referrerUrl: rawRef,
            sourceChannel: known.channel,
            utmSource,
            utmMedium,
            utmCampaign,
            clickIdType,
          };
        }
      }

      return {
        referrer: host,
        referrerUrl: rawRef,
        sourceChannel: 'referral',
        utmSource,
        utmMedium,
        utmCampaign,
        clickIdType,
      };
    } catch {
      // fall through
    }
  }

  // 4. In-app browsers almost always strip document.referrer!
  if (params.isInAppBrowser && params.inAppName) {
    return {
      referrer: `${params.inAppName} (trong app)`,
      referrerUrl: rawRef,
      sourceChannel: channelFromInApp(params.inAppName),
      utmSource,
      utmMedium,
      utmCampaign,
      clickIdType,
    };
  }

  return {
    referrer: 'Trực tiếp',
    referrerUrl: rawRef,
    sourceChannel: 'direct',
    utmSource,
    utmMedium,
    utmCampaign,
    clickIdType,
  };
}

/**
 * Normalizes popular Vietnamese ISP/carrier names for clean Admin display.
 */
export function normalizeVietnamIsp(rawIsp: string): string {
  const clean = (rawIsp || '').trim();
  if (!clean) return '';
  if (/viettel/i.test(clean)) return 'Viettel';
  if (/vnpt|vinaphone|vietnam posts and telecommunications|vdc/i.test(clean)) return 'VNPT';
  if (/fpt telecom|fpt corporation|\bfpt\b/i.test(clean)) return 'FPT Telecom';
  if (/mobifone|\bvms\b/i.test(clean)) return 'MobiFone';
  if (/vietnamobile/i.test(clean)) return 'Vietnamobile';
  if (/\bsctv\b/i.test(clean)) return 'SCTV';
  if (/cmc telecom|cmc corporation/i.test(clean)) return 'CMC Telecom';
  if (/netnam/i.test(clean)) return 'NetNam';
  if (/htc-itc/i.test(clean)) return 'HTC-ITC';
  if (/gmobile|gtel mobile/i.test(clean)) return 'Gmobile';
  if (/spt|saigon postel/i.test(clean)) return 'SPT';
  return clean;
}

const DATACENTER_ISP_REGEX =
  /amazon|aws|google cloud|google llc|microsoft|azure|digitalocean|linode|akamai|vultr|hetzner|ovh|oracle cloud|choopa|contabo|scaleway|fastly|tencent cloud|alibaba cloud|datapacket|m247|leaseweb|hostinger|ionos|kamatera/i;

const VPN_PROXY_ISP_REGEX =
  /nordvpn|expressvpn|surfshark|proton|mullvad|private internet|cyberghost|windscribe|warp|cloudflare|icloud private relay|mask\.icloud/i;

const COUNTRY_TZ_RULES: Record<string, RegExp> = {
  VN: /^(Asia\/Ho_Chi_Minh|Asia\/Saigon|Asia\/Bangkok|Asia\/Hanoi|Asia\/Phnom_Penh|Asia\/Vientiane)$/i,
  TH: /^(Asia\/Bangkok)$/i,
  JP: /^(Asia\/Tokyo)$/i,
  KR: /^(Asia\/Seoul)$/i,
  SG: /^(Asia\/Singapore)$/i,
  MY: /^(Asia\/Kuala_Lumpur|Asia\/Kuching)$/i,
  ID: /^(Asia\/Jakarta|Asia\/Makassar|Asia\/Jayapura|Asia\/Pontianak)$/i,
  PH: /^(Asia\/Manila)$/i,
  TW: /^(Asia\/Taipei)$/i,
  HK: /^(Asia\/Hong_Kong)$/i,
  CN: /^(Asia\/Shanghai|Asia\/Urumqi|Asia\/Chongqing)$/i,
  US: /^(America\/|Pacific\/Honolulu|US\/)/i,
  CA: /^(America\/|Canada\/)/i,
  GB: /^(Europe\/London)$/i,
  FR: /^(Europe\/Paris)$/i,
  DE: /^(Europe\/Berlin|Europe\/Busingen)$/i,
  NL: /^(Europe\/Amsterdam)$/i,
  AU: /^(Australia\/)/i,
};

export function checkTimezoneCountryMatch(
  browserTimezone: string,
  countryCode: string
): boolean | null {
  const tz = (browserTimezone || '').trim();
  const cc = (countryCode || '').trim().toUpperCase();
  if (!tz || !cc) return null;
  const rule = COUNTRY_TZ_RULES[cc];
  if (!rule) return null;
  return rule.test(tz);
}

/**
 * Classifies IP type, Vietnamese carrier, datacenter/VPN/proxy clues, and timezone mismatch.
 * Note: VPN/Proxy != Bot. We provide honest hints instead of false accusations.
 */
export function classifyNetworkInfo(params: {
  ip: string;
  rawIsp: string;
  countryCode: string;
  browserTimezone: string;
  providerFlagProxy?: boolean;
  providerFlagHosting?: boolean;
}): NetworkClassification {
  const ip = (params.ip || '').trim();
  const ipVersion: 'IPv4' | 'IPv6' | '' = !ip
    ? ''
    : ip.includes(':')
    ? 'IPv6'
    : 'IPv4';

  const rawIsp = (params.rawIsp || '').trim();
  const isp = normalizeVietnamIsp(rawIsp);

  const isCloudflare = /cloudflare/i.test(rawIsp);
  const isVpnKeyword = VPN_PROXY_ISP_REGEX.test(rawIsp);
  const isDatacenter =
    Boolean(params.providerFlagHosting) ||
    (DATACENTER_ISP_REGEX.test(rawIsp) && !isCloudflare);
  const isVpnOrProxy = Boolean(params.providerFlagProxy) || isVpnKeyword;

  const tzMatch = checkTimezoneCountryMatch(
    params.browserTimezone,
    params.countryCode
  );
  const timezoneMismatch = tzMatch === false;

  let networkHint = '';
  if (/icloud private relay|mask\.icloud/i.test(rawIsp)) {
    networkHint = 'iCloud Private Relay';
  } else if (/cloudflare/i.test(rawIsp)) {
    networkHint = 'Cloudflare WARP / Proxy';
  } else if (isVpnOrProxy && timezoneMismatch) {
    networkHint = 'Khả năng cao đang dùng VPN/Proxy';
  } else if (isDatacenter) {
    networkHint = 'IP máy chủ / Cloud (không phải Wi-Fi/4G thường)';
  } else if (isVpnOrProxy) {
    networkHint = 'Có thể dùng VPN / Proxy';
  } else if (timezoneMismatch) {
    networkHint = `Lệch múi giờ (${params.browserTimezone} vs ${params.countryCode.toUpperCase()})`;
  }

  return {
    ipVersion,
    isp,
    rawIsp,
    isDatacenterIp: isDatacenter,
    isVpnOrProxy,
    networkHint,
    timezoneMismatch,
  };
}

/**
 * Generates a lightweight, deterministic, privacy-respecting soft device fingerprint hash (FNV-1a).
 * Used strictly as a secondary hint when localStorage is reset / cross-webview.
 */
export function computeSoftFingerprintHash(env: {
  screenWidth: number;
  screenHeight: number;
  pixelRatio: number;
  colorDepth: number;
  timezone: string;
  language: string;
  platform: string;
  maxTouchPoints: number;
  cpuCores?: number;
  gpuRenderer?: string;
}): string {
  const normalizedGpu = (env.gpuRenderer || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .slice(0, 80);

  const parts = [
    `${env.screenWidth}x${env.screenHeight}@${Math.round((env.pixelRatio || 1) * 10) / 10}`,
    String(env.colorDepth || 0),
    (env.timezone || '').toLowerCase(),
    (env.language || '').toLowerCase(),
    (env.platform || '').toLowerCase(),
    `t${env.maxTouchPoints || 0}`,
    `c${env.cpuCores || 0}`,
    normalizedGpu,
  ];
  const input = parts.join('|');

  // Dual 32-bit FNV-1a for low collision rate with zero external deps
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `fp_${hex1}${hex2}`;
}

/**
 * Transparent 0-100 human confidence scoring with Vietnamese explanations.
 */
export function computeHumanConfidence(input: {
  isAdmin?: boolean;
  isOwnerDevice?: boolean;
  botResult: BotDetectionResult;
  uaSource?: 'client-hints' | 'user-agent';
  isLoggedIn?: boolean;
  hasInteracted?: boolean;
  interactionCount?: number;
  activeSeconds?: number;
  durationSeconds?: number;
  maxScrollDepth?: number;
  sessionPageCount?: number;
  isDatacenterIp?: boolean;
  timezoneMismatch?: boolean;
  presenceState?: string;
}): HumanConfidenceResult {
  if (input.isAdmin || input.isOwnerDevice) {
    return {
      score: 100,
      trafficType: 'admin',
      reasons: [
        input.isAdmin ? 'Phiên đăng nhập Admin' : 'Thiết bị đã đánh dấu là máy Admin',
      ],
    };
  }

  if (input.botResult.isBot) {
    return {
      score: 5,
      trafficType: 'bot',
      reasons: input.botResult.reasons,
    };
  }

  let score = 52;
  const reasons: string[] = [...input.botResult.reasons];

  if (input.botResult.isSuspectedBot) {
    score -= 26;
  }
  if (input.isLoggedIn) {
    score += 14;
    reasons.push('Đã đăng nhập tài khoản thành viên');
  }
  if (input.hasInteracted) {
    score += 20;
    const count = input.interactionCount || 1;
    reasons.push(`Có tương tác thật (${count} thao tác)`);
  }
  if ((input.activeSeconds || 0) >= 10) {
    score += 10;
    reasons.push(`Ở lại đọc trang ≥ ${Math.round(input.activeSeconds || 0)}s`);
  } else if ((input.activeSeconds || 0) >= 4) {
    score += 5;
  }
  if ((input.maxScrollDepth || 0) >= 25) {
    score += 8;
    reasons.push(`Cuộn xem ${Math.round(input.maxScrollDepth || 0)}% trang`);
  }
  if ((input.sessionPageCount || 1) >= 2) {
    score += 7;
    reasons.push(`Chuyển xem ${input.sessionPageCount} trang trong phiên`);
  }
  if (input.uaSource === 'client-hints') {
    score += 5;
    reasons.push('Client Hints trình duyệt hợp lệ');
  }
  if (input.timezoneMismatch === false) {
    score += 4;
    reasons.push('Múi giờ khớp quốc gia IP');
  }
  if (input.isDatacenterIp && !input.hasInteracted && !input.isLoggedIn) {
    score -= 18;
    reasons.push('IP máy chủ/datacenter và chưa có tương tác');
  } else if (input.isDatacenterIp) {
    score -= 6;
    reasons.push('IP máy chủ/datacenter (có thể VPN)');
  }
  if (input.timezoneMismatch) {
    score -= 6;
    reasons.push('Múi giờ thiết bị lệch với quốc gia IP');
  }
  if (
    !input.hasInteracted &&
    input.presenceState === 'left' &&
    (input.durationSeconds || 0) <= 2
  ) {
    score -= 8;
    reasons.push('Thoát nhanh (≤ 2s) chưa tương tác');
  }

  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const isSuspected =
    (input.botResult.isSuspectedBot && !input.hasInteracted && !input.isLoggedIn) ||
    (!input.hasInteracted && !input.isLoggedIn && clamped < 35);

  if (reasons.length === 0) {
    reasons.push('Chờ thêm tín hiệu tương tác để tăng độ tin cậy');
  }

  return {
    score: clamped,
    trafficType: isSuspected ? 'suspected_bot' : 'human',
    reasons,
  };
}

export function getSourceChannelLabel(channel?: SourceChannel): string {
  switch (channel) {
    case 'social':
      return 'Mạng xã hội';
    case 'messaging':
      return 'Tin nhắn / Chat';
    case 'search':
      return 'Tìm kiếm';
    case 'campaign':
      return 'Chiến dịch / QC';
    case 'referral':
      return 'Website khác';
    case 'internal':
      return 'Nội bộ';
    default:
      return 'Trực tiếp';
  }
}
