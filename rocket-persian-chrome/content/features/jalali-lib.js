/**
 * Lightweight Jalali (Persian) calendar helpers.
 * Gregorian conversion uses ICU via Intl; jalaali-js-style arithmetic used as fallback for parsing.
 */

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function toPersianDigits(value) {
  return String(value).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

function persianDigitsToInt(text) {
  return Number(
    String(text).replace(/[۰-۹]/g, (c) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))),
  );
}

/**
 * Chat date label: «۵ آذر ۱۴۰۵» (روز ماه سال، بدون صفر ابتدای روز).
 * @param {Date} date
 * @returns {string|null}
 */
const PERSIAN_MONTH_NAMES =
  /(?:فروردین|اردیبهشت|خرداد|تیر|مرداد|شهریور|مهر|آبان|آذر|دی|بهمن|اسفند)/;

export function looksLikeJalaliLabel(text) {
  if (!text || typeof text !== 'string') return false;
  return PERSIAN_MONTH_NAMES.test(text) || /[۰-۹]{1,4}\s/.test(text.trim());
}

function ordinalSuffix(day) {
  if (day >= 11 && day <= 13) return 'th';
  const last = day % 10;
  if (last === 1) return 'st';
  if (last === 2) return 'nd';
  if (last === 3) return 'rd';
  return 'th';
}

/** Rocket.Chat-style divider date: "December 12th, 2026" */
export function formatGregorianDividerDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  const day = date.getDate();
  const month = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(date);
  const year = date.getFullYear();
  return `${month} ${day}${ordinalSuffix(day)}, ${year}`;
}

export function formatJalaliChatDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      numberingSystem: 'arabext',
    }).formatToParts(date);

    const rawDay = parts.find((p) => p.type === 'day')?.value?.trim();
    const month = parts.find((p) => p.type === 'month')?.value?.trim();
    const year = parts.find((p) => p.type === 'year')?.value?.trim();
    if (!rawDay || !month || !year) return null;

    const dayNum = persianDigitsToInt(rawDay);
    const day = Number.isFinite(dayNum) ? toPersianDigits(String(dayNum)) : rawDay;

    return `${day} ${month} ${year}`;
  } catch {
    return null;
  }
}

/**
 * @param {Date} date
 * @returns {string} YYYY/MM/DD in Persian calendar with Persian numerals
 */
export function formatJalaliDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (!y || !m || !d) return null;
    return toPersianDigits(`${y}/${m}/${d}`);
  } catch {
    return null;
  }
}

/**
 * @param {Date} date
 * @param {Intl.DateTimeFormatOptions} options
 */
export function formatJalali(date, options = {}) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return null;
  try {
    const fmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      ...options,
      numberingSystem: 'arabext',
    });
    return fmt.format(date);
  } catch {
    return null;
  }
}

/**
 * @param {string} text
 * @returns {boolean}
 */
export function looksLikeRelativeTime(text) {
  const t = text.trim();
  if (!t) return true;
  if (/^(just now|today|yesterday|now)$/i.test(t)) return true;
  if (/\b(ago|minutes?|hours?|days?|weeks?|months?|years?|seconds?)\b/i.test(t)) return true;
  if (/^\d{1,2}:\d{2}(\s?[AP]M)?$/i.test(t)) return true;
  if (/^[\d۰-۹]{1,2}:[\d۰-۹]{2}/.test(t)) return true;
  return false;
}

/**
 * Parse a human-readable date string from Rocket.Chat UI.
 * @param {string} text
 * @returns {Date|null}
 */
export function parseDisplayDate(text) {
  if (!text || typeof text !== 'string') return null;
  const trimmed = text.trim();
  if (!trimmed || looksLikeRelativeTime(trimmed)) return null;

  // Avoid parsing message content-like strings
  if (trimmed.length > 80 || trimmed.includes('\n')) return null;

  const normalized = normalizeEnglishDateLabel(trimmed);

  let timestamp = Date.parse(normalized);
  if (Number.isNaN(timestamp)) {
    // Rocket.Chat style: "December 14, 2026 at 2:30 PM"
    const atMatch = normalized.match(/^(.+?)\s+at\s+(.+)$/i);
    if (atMatch) {
      const datePart = normalizeEnglishDateLabel(atMatch[1]);
      timestamp = Date.parse(`${datePart} ${atMatch[2]}`);
    }
  }
  if (!Number.isNaN(timestamp)) {
    const d = new Date(timestamp);
    const hasClock = /\d{1,2}:\d{2}/.test(normalized) || /\bat\s+\d/i.test(normalized);
    if (!hasClock) {
      // Date.parse("December 22, 2026") is local midnight. UTC fields are the
      // previous calendar day in Iran (UTC+3:30), which made the scroll chip
      // one day behind the in-list divider.
      return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
    }
    return d;
  }

  // Common numeric patterns: 2026/12/14 or 14.12.2026
  const iso = trimmed.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})/);
  if (iso) {
    const d = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }

  return null;
}

/**
 * Rocket.Chat date dividers use ordinals: "December 12th, 2026".
 * @param {string} text
 */
export function normalizeEnglishDateLabel(text) {
  return text
    .replace(/\b(\d{1,2})(st|nd|rd|th)\b/gi, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * @param {string | null | undefined} raw `data-time` from MessageListItem (YYYYMMDD…)
 * @returns {Date|null}
 */
export function dateFromDataTimeAttribute(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length < 8) return null;
  const y = Number(digits.slice(0, 4));
  const m = Number(digits.slice(4, 6));
  const d = Number(digits.slice(6, 8));
  const dt = new Date(y, m - 1, d);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

/**
 * Replace the Gregorian date portion in a datetime string while keeping time suffix.
 * @param {string} original
 * @param {Date} date
 */
export function convertDateSubstring(original, date) {
  const jalali = formatJalaliChatDate(date);
  if (!jalali) return null;

  if (parseDisplayDate(original)) return jalali;

  const atSplit = original.split(/\s+at\s+/i);
  if (atSplit.length === 2 && parseDisplayDate(atSplit[0])) {
    const timeFmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      numberingSystem: 'arabext',
    });
    const timePart = timeFmt.format(date);
    return `${jalali}، ${timePart}`;
  }

  return jalali;
}