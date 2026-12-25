export const NY_TZ = "America/New_York";
export const REGULAR_OPEN_MIN = 9 * 60 + 30;
export const REGULAR_CLOSE_MIN = 16 * 60;

const nyFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: NY_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
  hourCycle: "h23",
});
const WEEKDAY: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export interface NyParts {
  date: string;
  weekday: number;
  minuteOfDay: number;
}

/** แปลงเวลาเป็นวันที่และนาทีของวันตามเวลานิวยอร์ก (Intl จัดการ DST ให้) */
export function nyParts(d: Date): NyParts {
  const p = Object.fromEntries(
    nyFormatter.formatToParts(d).map((x) => [x.type, x.value]),
  );
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    weekday: WEEKDAY[p.weekday],
    minuteOfDay: Number(p.hour) * 60 + Number(p.minute),
  };
}

export interface HolidayInfo {
  name: string;
  closeTimeEt: string | null;
}

export interface MarketSession {
  date: string;
  minuteOfDay: number;
  openMin: number;
  closeMin: number;
  isTradingDay: boolean;
  /** อยู่ระหว่าง open ถึงก่อน close */
  isOpen: boolean;
  /** รวมนาทีที่ปิดตลาดด้วย เพื่อให้ได้ราคาปิดในรอบสุดท้าย */
  inPollWindow: boolean;
  reason: "open" | "weekend" | "holiday" | "pre-open" | "closed";
  holidayName?: string;
}

export function parseHHMM(s: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) throw new Error(`รูปแบบเวลาไม่ถูกต้อง: ${s}`);
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) throw new Error(`รูปแบบเวลาไม่ถูกต้อง: ${s}`);
  return h * 60 + min;
}

/** Finnhub ส่ง tradingHour เช่น "09:30-13:00" สำหรับวันปิดเร็ว และส่ง "" เมื่อปิดทั้งวัน */
export function parseTradingHourClose(tradingHour: string): string | null {
  const m = /^\s*\d{1,2}:\d{2}\s*-\s*(\d{1,2}):(\d{2})\s*$/.exec(tradingHour);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
}

export function getMarketSession(
  now: Date,
  holiday: HolidayInfo | null,
): MarketSession {
  const p = nyParts(now);
  const base = {
    date: p.date,
    minuteOfDay: p.minuteOfDay,
    openMin: REGULAR_OPEN_MIN,
  };
  const closed = { isTradingDay: false, isOpen: false, inPollWindow: false };

  if (p.weekday === 0 || p.weekday === 6) {
    return {
      ...base,
      ...closed,
      closeMin: REGULAR_CLOSE_MIN,
      reason: "weekend",
    };
  }
  if (holiday && holiday.closeTimeEt === null) {
    return {
      ...base,
      ...closed,
      closeMin: REGULAR_CLOSE_MIN,
      reason: "holiday",
      holidayName: holiday.name,
    };
  }

  const closeMin = holiday?.closeTimeEt
    ? parseHHMM(holiday.closeTimeEt)
    : REGULAR_CLOSE_MIN;
  const isOpen = p.minuteOfDay >= REGULAR_OPEN_MIN && p.minuteOfDay < closeMin;
  const inPollWindow =
    p.minuteOfDay >= REGULAR_OPEN_MIN && p.minuteOfDay <= closeMin;
  const reason = isOpen
    ? "open"
    : p.minuteOfDay < REGULAR_OPEN_MIN
      ? "pre-open"
      : "closed";
  return {
    ...base,
    closeMin,
    isTradingDay: true,
    isOpen,
    inPollWindow,
    reason,
    holidayName: holiday?.name,
  };
}

export function nyDateToDbDate(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

export const dbDateToIso = (d: Date) => d.toISOString().slice(0, 10);

export function addDaysIso(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** วันเทรดก่อนวันที่ date (ข้ามเสาร์-อาทิตย์และวันหยุดเต็มวัน ส่วนวันปิดเร็วนับเป็นวันเทรด) */
export function previousTradingDate(
  date: string,
  holidays: ReadonlyMap<string, HolidayInfo>,
): string {
  let d = date;
  for (let i = 0; i < 15; i++) {
    d = addDaysIso(d, -1);
    const wd = new Date(`${d}T00:00:00Z`).getUTCDay();
    const h = holidays.get(d);
    if (wd !== 0 && wd !== 6 && !(h && h.closeTimeEt === null)) return d;
  }
  throw new Error(`หาวันเทรดก่อน ${date} ไม่พบ`);
}

export function lastCompletedSessionDate(
  now: Date,
  holidays: ReadonlyMap<string, HolidayInfo>,
  readyAfterMin = 0,
): string {
  const today = nyParts(now).date;
  const s = getMarketSession(now, holidays.get(today) ?? null);
  if (s.isTradingDay && s.minuteOfDay >= s.closeMin + readyAfterMin)
    return today;
  return previousTradingDate(today, holidays);
}

/** ข้อมูล EOD ที่เป็นค่าสุดท้ายพร้อมหลัง 00:00 ET จึงใช้วันเทรดล่าสุดก่อนวันนี้ (ตามเวลา NY) */
export const lastFinalSessionDate = (
  now: Date,
  holidays: ReadonlyMap<string, HolidayInfo>,
) => previousTradingDate(nyParts(now).date, holidays);
