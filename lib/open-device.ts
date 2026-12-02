import type { GuestOpenVisit } from './guests'

/** Chi tiết một lần mở, chưa gồm thời điểm — thời điểm do lúc ghi Redis quyết định. */
export type OpenDeviceInfo = Omit<GuestOpenVisit, 'at'>

const LANG: Record<string, string> = {
  vi: 'Tiếng Việt',
  en: 'Tiếng Anh',
  zh: 'Tiếng Trung',
  ja: 'Tiếng Nhật',
  ko: 'Tiếng Hàn',
  fr: 'Tiếng Pháp',
  de: 'Tiếng Đức',
  th: 'Tiếng Thái',
  km: 'Tiếng Khmer',
  lo: 'Tiếng Lào',
  ru: 'Tiếng Nga',
  es: 'Tiếng Tây Ban Nha',
}

const PLACE: Record<string, string> = {
  'Asia/Ho_Chi_Minh': 'Việt Nam',
  'Asia/Saigon': 'Việt Nam',
  'Asia/Bangkok': 'Bangkok, Hà Nội',
  'Asia/Singapore': 'Singapore',
  'Asia/Tokyo': 'Nhật Bản',
  'Asia/Seoul': 'Hàn Quốc',
  'Asia/Shanghai': 'Trung Quốc',
  'Asia/Hong_Kong': 'Hồng Kông',
  'Asia/Taipei': 'Đài Loan',
  'Asia/Jakarta': 'Indonesia',
  'Asia/Kuala_Lumpur': 'Malaysia',
  'Asia/Manila': 'Philippines',
  'Australia/Sydney': 'Úc',
  'Australia/Melbourne': 'Úc',
  'Europe/Paris': 'Pháp',
  'Europe/London': 'Anh',
  'Europe/Berlin': 'Đức',
  'Europe/Prague': 'Séc',
  'Europe/Warsaw': 'Ba Lan',
  'America/Los_Angeles': 'Mỹ',
  'America/New_York': 'Mỹ',
  'America/Chicago': 'Mỹ',
  'America/Denver': 'Mỹ',
  'Pacific/Auckland': 'New Zealand',
}

/** IP công khai của đường mạng. Không phải mã riêng của từng máy. */
export function clientIp(request: Request) {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const ip = (forwarded || request.headers.get('x-real-ip')?.trim() || 'unknown').replace(/\s/g, '')
  return ip.slice(0, 64) || 'unknown'
}

function languageLabel(tag: string) {
  const code = tag.toLowerCase().split('-')[0] ?? ''
  if (!/^[a-z]{2,3}$/.test(code)) return ''
  return LANG[code] ?? code
}

function readLanguage(request: Request, raw: unknown) {
  const fromClient = typeof raw === 'string' ? raw.trim() : ''
  const tag = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})?$/.test(fromClient)
    ? fromClient
    : (request.headers.get('accept-language')?.split(',')[0]?.trim() ?? '')
  return languageLabel(tag)
}

function readTimezone(raw: unknown) {
  if (typeof raw !== 'string') return ''
  const tz = raw.trim()
  if (!/^[A-Za-z0-9_+-]{1,32}(?:\/[A-Za-z0-9_+-]{1,48}){0,2}$/.test(tz)) return ''
  return tz
}

function readScreen(raw: unknown) {
  if (typeof raw !== 'string') return ''
  const screen = raw.trim().toLowerCase()
  return /^\d{2,5}x\d{2,5}$/.test(screen) ? screen : ''
}

function browserName(ua: string) {
  if (/Zalo/i.test(ua)) return 'Zalo'
  if (/Messenger/i.test(ua) || /FBAN\/Messenger/i.test(ua)) return 'Messenger'
  if (/Instagram/i.test(ua)) return 'Instagram'
  if (/FBAN|FBAV|FB_IAB|Facebook/i.test(ua)) return 'Facebook'
  if (/TikTok|musical_ly|Bytedance/i.test(ua)) return 'TikTok'
  if (/coc_coc|coccoc/i.test(ua)) return 'Cốc Cốc'
  if (/SamsungBrowser/i.test(ua)) return 'Samsung Internet'
  if (/Edg\//i.test(ua)) return 'Edge'
  if (/OPR\/|Opera/i.test(ua)) return 'Opera'
  if (/FxiOS\/|Firefox\//i.test(ua)) return 'Firefox'
  if (/CriOS\/|Chrome\//i.test(ua)) return 'Chrome'
  if (/Safari\//i.test(ua)) return 'Safari'
  return 'Trình duyệt khác'
}

function osName(ua: string, platform: string) {
  const plat = platform.toLowerCase()
  if (/android/i.test(ua) || plat === 'android') return 'Android'
  if (/iPhone|iPad|iPod/i.test(ua) || plat === 'ios') return 'iOS'
  if (/Windows/i.test(ua) || plat === 'windows') return 'Windows'
  if (/Mac OS X|Macintosh/i.test(ua) || plat === 'macos') return 'macOS'
  if (/CrOS/i.test(ua) || plat === 'chrome os') return 'ChromeOS'
  if (/Linux/i.test(ua) || plat === 'linux') return 'Linux'
  return 'Không rõ'
}

function deviceKind(ua: string, mobileHint: string, os: string) {
  if (/iPad|Tablet/i.test(ua)) return 'Máy tính bảng'
  if (mobileHint === '?0' && os === 'Android') return 'Máy tính bảng'
  if (mobileHint === '?1' || /Mobi|iPhone|iPod/i.test(ua)) return 'Điện thoại'
  if (os === 'Android' && /Mobile/i.test(ua)) return 'Điện thoại'
  if (os === 'Android' && !/Mobile/i.test(ua)) return 'Máy tính bảng'
  if (os === 'iOS') return 'Điện thoại'
  return 'Máy tính'
}

/** Nơi suy ra từ múi giờ máy, không phải vị trí GPS. */
export function openPlace(tz: string) {
  if (!tz) return ''
  return PLACE[tz] ?? tz.split('/').pop()?.replace(/_/g, ' ') ?? ''
}

export function screenLabel(screen: string) {
  const match = /^(\d{2,5})x(\d{2,5})$/.exec(screen)
  if (!match) return ''
  return `màn ${match[1]}×${match[2]}`
}

/** Đọc IP, máy, hệ điều hành và ứng dụng từ request. Lang, múi giờ, màn hình do trình duyệt gửi kèm và được kiểm tra lại. */
export function readOpenDevice(
  request: Request,
  extra?: { lang?: unknown; tz?: unknown; screen?: unknown },
): OpenDeviceInfo {
  const ua = request.headers.get('user-agent') ?? ''
  const platform = (request.headers.get('sec-ch-ua-platform') ?? '').replace(/^"|"$/g, '')
  const mobile = request.headers.get('sec-ch-ua-mobile') ?? ''
  const os = osName(ua, platform)
  return {
    ip: clientIp(request),
    device: deviceKind(ua, mobile, os),
    os,
    browser: browserName(ua),
    lang: readLanguage(request, extra?.lang),
    tz: readTimezone(extra?.tz),
    screen: readScreen(extra?.screen),
  }
}
