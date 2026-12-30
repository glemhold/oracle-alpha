

const MARKET_TIME_ZONE = "America/New_York";

export type ForecastHorizon =
  | "1h"
  | "close"
  | "1d"
  | "3d"
  | "5d"
  | "20d"
  | "60d";

export interface MarketClock {
  now: Date;
  localDate: string;
  localTime: string;
  weekday: string;
  isTradingDay: boolean;
  isRegularSession: boolean;
  isPreMarket: boolean;
  isAfterHours: boolean;
  marketOpen: string;
  marketClose: string;
  nextOpen: Date;
  nextClose: Date;
  minutesUntilClose: number | null;
  session: "PRE_MARKET" | "REGULAR" | "AFTER_HOURS" | "CLOSED";
}

function parts(date: Date) {
  const values = new Intl.DateTimeFormat("en-US", {
    timeZone: MARKET_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "long",
    hourCycle: "h23",
  }).formatToParts(date);

  return Object.fromEntries(values.map(p => [p.type, p.value]));
}

function dateKey(date: Date): string {
  const p = parts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

function calendarDate(key: string): Date {
  return new Date(`${key}T12:00:00Z`);
}

function shiftDate(key: string, days: number): string {
  const date = calendarDate(key);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function observedFixedHoliday(year: number, month: number, day: number): string {
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = date.getUTCDay();

  if (weekday === 6) date.setUTCDate(date.getUTCDate() - 1);
  if (weekday === 0) date.setUTCDate(date.getUTCDate() + 1);

  return date.toISOString().slice(0, 10);
}

function nthWeekday(
  year: number,
  month: number,
  weekday: number,
  nth: number
): string {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const offset = (weekday - first.getUTCDay() + 7) % 7;

  first.setUTCDate(1 + offset + (nth - 1) * 7);
  return first.toISOString().slice(0, 10);
}

function lastWeekday(year: number, month: number, weekday: number): string {
  const last = new Date(Date.UTC(year, month, 0));
  const offset = (last.getUTCDay() - weekday + 7) % 7;

  last.setUTCDate(last.getUTCDate() - offset);
  return last.toISOString().slice(0, 10);
}

function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;

  return new Date(Date.UTC(year, month - 1, day));
}

export function getMarketHolidays(year: number): Set<string> {
  const holidays = new Set<string>([
    observedFixedHoliday(year, 1, 1),
    nthWeekday(year, 1, 1, 3),
    nthWeekday(year, 2, 1, 3),
    lastWeekday(year, 5, 1),
    observedFixedHoliday(year, 6, 19),
    observedFixedHoliday(year, 7, 4),
    nthWeekday(year, 9, 1, 1),
    nthWeekday(year, 11, 4, 4),
    observedFixedHoliday(year, 12, 25),
  ]);

  const easter = easterSunday(year);
  easter.setUTCDate(easter.getUTCDate() - 2);
  holidays.add(easter.toISOString().slice(0, 10));

  return holidays;
}

export function isTradingDay(date: Date): boolean {
  const key = dateKey(date);
  const calendar = calendarDate(key);
  const weekday = calendar.getUTCDay();
  const year = Number(key.slice(0, 4));

  if (weekday === 0 || weekday === 6) return false;

  return !getMarketHolidays(year).has(key);
}

function isEarlyClose(date: Date): boolean {
  const p = parts(date);
  const year = Number(p.year);
  const key = dateKey(date);

  const thanksgiving = nthWeekday(year, 11, 4, 4);
  const dayAfterThanksgiving = shiftDate(thanksgiving, 1);

  const july4 = `${year}-07-04`;
  const july4Date = calendarDate(july4);
  const julyWeekday = july4Date.getUTCDay();

  const julyEarlyDate =
    julyWeekday === 2 ? shiftDate(july4, -1) :
    julyWeekday === 3 ? shiftDate(july4, -2) :
    julyWeekday === 4 ? shiftDate(july4, -1) :
    julyWeekday === 5 ? shiftDate(july4, -1) :
    julyWeekday === 6 ? shiftDate(july4, -2) :
    null;

  return (
    key === dayAfterThanksgiving ||
    key === `${year}-12-24` ||
    key === julyEarlyDate
  );
}

function zonedDateTimeToUtc(
  date: Date,
  hour: number,
  minute = 0,
  second = 0
): Date {
  const p = parts(date);
  const target = `${p.year}-${p.month}-${p.day}`;

  const guess = new Date(
    `${target}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}Z`
  );

  const formatted = parts(guess);

  const displayedSeconds =
    Number(formatted.hour) * 3600 +
    Number(formatted.minute) * 60 +
    Number(formatted.second);

  const targetSeconds = hour * 3600 + minute * 60 + second;

  const correction = targetSeconds - displayedSeconds;

  return new Date(guess.getTime() + correction * 1000);
}

function sessionBounds(date: Date) {
  const earlyClose = isEarlyClose(date);
  const closeHour = earlyClose ? 13 : 16;

  return {
    open: zonedDateTimeToUtc(date, 9, 30),
    close: zonedDateTimeToUtc(date, closeHour),
    closeLabel: earlyClose ? "1:00 PM ET" : "4:00 PM ET",
  };
}

export function getNextTradingSession(from = new Date()) {
  const startingKey = dateKey(from);

  for (let offset = 0; offset < 370; offset++) {
    const key = shiftDate(startingKey, offset);
    const candidate = calendarDate(key);

    if (!isTradingDay(candidate)) continue;

    const bounds = sessionBounds(candidate);

    if (offset === 0 && from < bounds.close) {
      return bounds;
    }

    if (offset > 0) {
      return bounds;
    }
  }

  throw new Error("Unable to locate the next trading session.");
}

export function getMarketClock(now = new Date()): MarketClock {
  const p = parts(now);
  const tradingDay = isTradingDay(now);
  const bounds = tradingDay ? sessionBounds(now) : null;

  const open = bounds?.open;
  const close = bounds?.close;

  const pre = !!open && now < open;
  const regular = !!open && !!close && now >= open && now < close;
  const after = !!close && now >= close;

  const nextSession =
    regular || pre
      ? bounds!
      : getNextTradingSession(now);

  return {
    now,
    localDate: `${p.year}-${p.month}-${p.day}`,
    localTime: `${p.hour}:${p.minute}:${p.second}`,
    weekday: p.weekday,
    isTradingDay: tradingDay,
    isRegularSession: regular,
    isPreMarket: pre,
    isAfterHours: after,
    marketOpen: "9:30 AM ET",
    marketClose: bounds?.closeLabel ?? "4:00 PM ET",
    nextOpen: nextSession.open,
    nextClose: nextSession.close,
    minutesUntilClose:
      regular && close
        ? Math.max(0, Math.floor((close.getTime() - now.getTime()) / 60_000))
        : null,
    session: pre
      ? "PRE_MARKET"
      : regular
        ? "REGULAR"
        : after
          ? "AFTER_HOURS"
          : "CLOSED",
  };
}

export function addTradingSessions(
  start: Date,
  sessions: number
): Date {
  if (!Number.isInteger(sessions) || sessions < 0) {
    throw new Error("Trading sessions must be a non-negative integer.");
  }

  const startParts = parts(start);
  let key = dateKey(start);
  let added = 0;

  while (added < sessions) {
    key = shiftDate(key, 1);

    const candidate = calendarDate(key);

    if (isTradingDay(candidate)) {
      added++;
    }
  }

  const targetDate = calendarDate(key);

  return zonedDateTimeToUtc(
    targetDate,
    Number(startParts.hour),
    Number(startParts.minute),
    Number(startParts.second)
  );
}

export function parseForecastHorizon(
  query: string
): ForecastHorizon {
  const q = query.toLowerCase();

  if (/\b(one|1)\s*hour|\b60\s*minutes|\bthis\s*hour\b/.test(q)) {
    return "1h";
  }

  if (/\btonight\b|\bby\s*(the\s*)?close\b|\bmarket\s*close\b|\bend\s*of\s*(the\s*)?day\b/.test(q)) {
    return "close";
  }

  if (/\b(20|twenty)\s*(trading\s*)?days?\b/.test(q)) return "20d";
  if (/\b(60|sixty)\s*(trading\s*)?days?\b/.test(q)) return "60d";
  if (/\b(5|five)\s*(trading\s*)?days?\b|\bone\s*week\b/.test(q)) return "5d";
  if (/\b(3|three)\s*(trading\s*)?days?\b/.test(q)) return "3d";
  if (/\b(tomorrow|next\s*day|one\s*day|24\s*hours?)\b/.test(q)) return "1d";

  return "close";
}

export function getForecastTargetDate(
  horizon: ForecastHorizon,
  now = new Date()
): Date {
  const clock = getMarketClock(now);

  switch (horizon) {
    case "1h":
      return new Date(now.getTime() + 60 * 60 * 1000);

    case "close":
      if (clock.isTradingDay && now < clock.nextClose) {
        return clock.nextClose;
      }

      return getNextTradingSession(now).close;

    case "1d":
      return addTradingSessions(now, 1);

    case "3d":
      return addTradingSessions(now, 3);

    case "5d":
      return addTradingSessions(now, 5);

    case "20d":
      return addTradingSessions(now, 20);

    case "60d":
      return addTradingSessions(now, 60);
  }
}

export function formatMarketDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: MARKET_TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}
