export const MAX_KEYWORDS = 30;

export const MAX_KEYWORD_LEN = 60;

export const normalizeText = (s: string) => s.normalize("NFKC").toLowerCase();

/** แยกคีย์เวิร์ดด้วยจุลภาคหรือขึ้นบรรทัดใหม่ ตัดช่องว่าง และตัดคำซ้ำ (ไม่สนตัวพิมพ์) */

export function parseKeywordList(input: string): string[] {
  const seen = new Set<string>();

  const out: string[] = [];

  for (const raw of input.split(/[,\n\r]+/)) {
    const k = raw.trim().replace(/\s+/g, " ");

    const key = normalizeText(k);

    if (!k || seen.has(key)) continue;

    seen.add(key);

    out.push(k);
  }

  return out;
}

export function keywordListError(list: string[]): string | null {
  if (list.length > MAX_KEYWORDS)
    return `คีย์เวิร์ดได้ไม่เกิน ${MAX_KEYWORDS} คำ`;

  const long = list.find((k) => k.length > MAX_KEYWORD_LEN);

  if (long)
    return `คีย์เวิร์ดยาวเกิน ${MAX_KEYWORD_LEN} ตัวอักษร: ${long.slice(0, 20)}…`;

  if (list.some((k) => k.replace(/\*+$/, "").trim() === ""))
    return "คีย์เวิร์ดต้องมีตัวอักษรก่อน *";

  return null;
}

const escapeRegExp = (s: string) =>
  s.replace(/[.*+?^${}()|[\]\\]/g, "\\CODEBLOCK8");

const LATIN = /^[a-z0-9][a-z0-9 .&'\-]*$/;

/**

 * คำอังกฤษต้องตรงทั้งคำ ("AI" ไม่ตรงกับ "said" หรือ "OpenAI") และใส่ * ท้ายคำเพื่อค้นคำขึ้นต้นได้ ("downgrad*")

 * คำภาษาอื่น เช่น ไทย ไม่มีขอบเขตคำ จึงค้นแบบ substring

 */

export function compileKeyword(
  keyword: string,
): (normalizedText: string) => boolean {
  const k = normalizeText(keyword.trim());

  const prefix = k.endsWith("*");

  const base = k.replace(/\*+$/, "").trim();

  if (!base) return () => false;

  if (LATIN.test(base)) {
    const body = escapeRegExp(base).replace(/ +/g, "\\s+");

    const re = new RegExp(
      `(?<![a-z0-9])${body}${prefix ? "" : "(?![a-z0-9])"}`,
    );

    return (t) => re.test(t);
  }

  return (t) => t.includes(base);
}

export interface NewsMatch {
  pass: boolean;
  matched: string[];
  excludedBy: string[];
}

export function createNewsMatcher(include: string[], exclude: string[]) {
  const inc = include.map((k) => [k, compileKeyword(k)] as const);

  const exc = exclude.map((k) => [k, compileKeyword(k)] as const);

  return (news: { headline: string; summary?: string | null }): NewsMatch => {
    const text = normalizeText(`${news.headline}\n${news.summary ?? ""}`);

    const matched = inc.filter(([, f]) => f(text)).map(([k]) => k);

    const excludedBy = exc.filter(([, f]) => f(text)).map(([k]) => k);

    // ไม่มีคีย์เวิร์ด = ไม่ส่ง (16B)

    return {
      pass: inc.length > 0 && matched.length > 0 && excludedBy.length === 0,
      matched,
      excludedBy,
    };
  };
}
