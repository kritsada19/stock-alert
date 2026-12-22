const thFmt = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
  month: "short",
  year: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const etFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZoneName: "short",
});

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** เช่น "22 ธ.ค. 69 22:35 น. (10:35 EST)" */
export const formatDualTime = (d: Date) =>
  `${thFmt.format(d)} น. (${etFmt.format(d)})`;

export const fmtPrice = (n: number) =>
  n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: n < 1 ? 4 : 2,
  });

export const fmtDuration = (min: number) =>
  min <= 0 ? "ไม่พัก" : min % 60 === 0 ? `${min / 60} ชม.` : `${min} นาที`;

export function formatPriceAlert(a: {
  symbol: string;
  crossed: "UP" | "DOWN";
  target: number;
  price: number;
  changePct: number | null;
  at: Date;
  cooldownMinutes: number;
  note?: string | null;
}): string {
  const head = a.crossed === "UP" ? "🟢 ข้ามขึ้นเหนือ" : "🔴 หลุดลงต่ำกว่า";
  const chg =
    a.changePct == null
      ? ""
      : ` (${a.changePct >= 0 ? "+" : ""}${a.changePct.toFixed(2)}% วันนี้)`;
  const lines = [
    `<b>${escapeHtml(a.symbol)}</b> ${head} <b>${fmtPrice(a.target)}</b>`,
    `ราคา: ${fmtPrice(a.price)}${chg}`,
    `เวลา: ${formatDualTime(a.at)}`,
    `พักเตือนกฎนี้: ${fmtDuration(a.cooldownMinutes)}`,
  ];
  if (a.note) lines.push(`โน้ต: ${escapeHtml(a.note)}`);
  return lines.join("\n");
}

/** แปลงข้อความ HTML ของ Telegram เป็นข้อความธรรมดาเพื่อแสดงบนเว็บ */
export function telegramHtmlToText(s: string): string {
  return s
    .replace(/<[^>]*>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
}

export const fmtMinuteOfDay = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
