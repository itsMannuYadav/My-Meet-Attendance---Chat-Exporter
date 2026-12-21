import type { Epoch, Settings } from '../types';

export interface TimeFormat {
  /** Resolved IANA zone, for example Asia/Kolkata. */
  zone: string;
  hour12: boolean;
}

export function systemZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

export function isValidZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

export function timeFormatOf(settings: Pick<Settings, 'timezone' | 'timeFormat'>): TimeFormat {
  const zone = settings.timezone !== 'auto' && isValidZone(settings.timezone) ? settings.timezone : systemZone();
  return { zone, hour12: settings.timeFormat === '12h' };
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function parts(at: Epoch, zone: string): Record<string, string> {
  let formatter = formatters.get(zone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    formatters.set(zone, formatter);
  }
  return Object.fromEntries(formatter.formatToParts(at).map((p) => [p.type, p.value]));
}

/** 2026-12-21 */
export function isoDate(at: Epoch, f: TimeFormat): string {
  const p = parts(at, f.zone);
  return `${p.year}-${p.month}-${p.day}`;
}

/** 09:02:15, 09:02 or 9:02:15 AM */
export function clock(at: Epoch, f: TimeFormat, seconds = true): string {
  const p = parts(at, f.zone);
  const tail = seconds ? `:${p.minute}:${p.second}` : `:${p.minute}`;
  if (!f.hour12) return `${p.hour}${tail}`;
  const h = Number(p.hour);
  return `${h % 12 || 12}${tail} ${h < 12 ? 'AM' : 'PM'}`;
}

/** 2026-12-21 09:02:15. Always 24-hour: spreadsheets sort and parse it. */
export function isoDateTime(at: Epoch, f: TimeFormat): string {
  return `${isoDate(at, f)} ${clock(at, { ...f, hour12: false })}`;
}

export function fileStamp(at: Epoch, f: TimeFormat): string {
  const p = parts(at, f.zone);
  return `${p.year}-${p.month}-${p.day}_${p.hour}-${p.minute}`;
}

/** 21 Dec 2026 */
export function shortDate(at: Epoch, f: TimeFormat): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: f.zone, day: 'numeric', month: 'short', year: 'numeric' }).format(at);
}

/** 1 h 05 min, 12 min, 40 s */
export function duration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  if (total < 60) return `${total} s`;
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

/** 01:05:09, for running clocks. */
export function stopwatch(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, '0')).join(':');
}

/** Devanagari, Bengali, Arabic-Indic and Persian digits, by the code point of their zero. */
const ZEROS = [0x0966, 0x09e6, 0x0660, 0x06f0];

function normaliseTime(text: string): string {
  return text
    .replace(/[\u202f\u00a0]/g, ' ')
    .replace(/[\u0966-\u096f\u09e6-\u09ef\u0660-\u0669\u06f0-\u06f9]/g, (c) => {
      const code = c.charCodeAt(0);
      return String(code - ZEROS.find((zero) => code >= zero && code < zero + 10)!);
    })
    .trim();
}

const MEET_TIME = /^(\d{1,2})[:.](\d{2})\s*(a\.?m\.?|p\.?m\.?|पूर्वाह्न|अपराह्न)?$/i;

export function looksLikeTime(text: string): boolean {
  return MEET_TIME.test(normaliseTime(text));
}

/**
 * Meet prints only "12:31 PM", in the browser's own time zone. Resolve it to the most recent such minute
 * at or before `now`, which also handles a meeting that runs past midnight.
 */
export function parseMeetTime(text: string, now: Epoch): Epoch | null {
  const m = MEET_TIME.exec(normaliseTime(text));
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = Number(m[2]);
  if (m[3]) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (/^p|अपराह्न/i.test(m[3]) ? 12 : 0);
  }
  if (hour > 23 || minute > 59) return null;
  const d = new Date(now);
  d.setHours(hour, minute, 0, 0);
  if (d.getTime() > now + 90_000) d.setDate(d.getDate() - 1);
  return d.getTime();
}
