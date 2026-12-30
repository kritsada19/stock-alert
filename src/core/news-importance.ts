export interface NewsFilterConfig {
  mentionOnly: boolean;
  sources: string[];
}

export type ImportanceFilter = (
  n: { headline: string; source?: string | null },

  t: { symbol: string; name?: string | null },
) => boolean;

const SUFFIX =
  /\b(the|inc|incorporated|corp|corporation|co|company|ltd|limited|plc|holdings?|group|sa|ag|nv|se|class [a-c]|common stock|ordinary shares|adr)\b\.?/gi;

const GENERIC = new Set([
  "bank",
  "american",
  "general",
  "united",
  "first",
  "international",
  "national",
  "global",
  "advanced",
  "new",
  "royal",
]);

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\CODEBLOCK0");

export const normSource = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** "Apple Inc" -> ["Apple"], "Meta Platforms Inc" -> ["Meta Platforms", "Meta"] */

export function companyAliases(name?: string | null): string[] {
  if (!name) return [];

  const full = name
    .split(",")[0]
    .replace(/[()]/g, " ")
    .replace(SUFFIX, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (full.length < 3) return [];

  const first = full.split(" ")[0];

  const out = [full];

  if (first !== full && first.length >= 4 && !GENERIC.has(first.toLowerCase()))
    out.push(first);

  return out;
}

export function mentionsTicker(
  headline: string,
  symbol: string,
  name?: string | null,
): boolean {
  const sym = esc(symbol.toUpperCase());

  // ชื่อหุ้น 1 ตัวอักษร (เช่น F) ต้องอยู่ในรูป $F, (F) หรือ NYSE:F จะได้ไม่ชนคำทั่วไป

  const symRe =
    symbol.length <= 1
      ? new RegExp(`(?:\\$|\\(|:\\s?)${sym}(?![A-Za-z0-9])`)
      : new RegExp(`(?<![A-Za-z0-9])\\$?${sym}(?![A-Za-z0-9])`);

  if (symRe.test(headline)) return true;

  return companyAliases(name).some((a) =>
    new RegExp(`(?<![A-Za-z0-9])${esc(a)}(?![A-Za-z0-9])`, "i").test(headline),
  );
}

export function createImportanceFilter(
  cfg: NewsFilterConfig,
): ImportanceFilter {
  const allowed = new Set(cfg.sources.map(normSource).filter(Boolean));

  return (n, t) => {
    if (allowed.size && !allowed.has(normSource(n.source ?? ""))) return false;

    if (cfg.mentionOnly && !mentionsTicker(n.headline, t.symbol, t.name))
      return false;

    return true;
  };
}
