import { errMsg } from "../core/errors";
import { truncate } from "../core/format";

export type NewsLang = "th" | "en";

export function getNewsLang(): NewsLang {
  return process.env.NEWS_LANG?.trim().toLowerCase() === "en" ? "en" : "th";
}

/** ผลจาก endpoint ฟรีมีรูปแบบ [[["คำแปล","ต้นฉบับ",...], ...], ...] ข้อความยาวจะแบ่งเป็นหลายท่อน */
export function parseGtxResponse(data: unknown): string {
  if (!Array.isArray(data) || !Array.isArray(data[0]))
    throw new Error("รูปแบบผลแปลไม่ถูกต้อง");
  return data[0]
    .map((seg: unknown) =>
      Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : "",
    )
    .join("");
}

async function translateFree(text: string, to: string): Promise<string> {
  const url = new URL("https://translate.googleapis.com/translate_a/single");
  url.search = new URLSearchParams({
    client: "gtx",
    sl: "auto",
    tl: to,
    dt: "t",
    q: text,
  }).toString();
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Google Translate HTTP ${res.status}`);
  return parseGtxResponse(await res.json());
}

async function translateOfficial(
  texts: string[],
  to: string,
  key: string,
): Promise<string[]> {
  const res = await fetch(
    `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: texts, target: to, format: "text" }),
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!res.ok) throw new Error(`Cloud Translation HTTP ${res.status}`);
  const j = (await res.json()) as {
    data?: { translations?: { translatedText: string }[] };
  };
  const out = j.data?.translations?.map((t) => t.translatedText);
  if (!out || out.length !== texts.length) throw new Error("ผลแปลไม่ครบ");
  return out;
}

/** แปลหัวข้อและสรุปข่าว ถ้าแปลไม่สำเร็จจะคืนต้นฉบับ */
export async function translateNews(n: {
  headline: string;
  summary?: string | null;
}) {
  const headline = n.headline.trim();
  const raw = n.summary?.trim();
  const summary = raw && raw !== headline ? truncate(raw, 500) : null; // ตัดก่อนแปล ช่วยประหยัดโควตา
  if (getNewsLang() === "en") return { headline, summary };

  const texts = summary ? [headline, summary] : [headline];
  try {
    const key = process.env.GOOGLE_TRANSLATE_API_KEY?.trim();
    const out = key
      ? await translateOfficial(texts, "th", key)
      : await Promise.all(texts.map((t) => translateFree(t, "th")));
    return {
      headline: out[0] || headline,
      summary: summary ? out[1] || summary : null,
    };
  } catch (e) {
    console.warn(`แปลข่าวไม่สำเร็จ ส่งต้นฉบับแทน: ${errMsg(e)}`);
    return { headline, summary };
  }
}
