import { prisma } from "./db";
import type { NewsLang } from "../providers/translate";
import type { NewsFilterConfig } from "../core/news-importance";

const NEWS_LANG_KEY = "newsLang";
const isLang = (v: unknown): v is NewsLang => v === "th" || v === "en";
const NEWS_FILTER_KEY = "newsFilter";
const DEFAULT_FILTER: NewsFilterConfig = { mentionOnly: true, sources: [] };

/** อ่านจาก DB ก่อน ถ้ายังไม่เคยตั้ง ใช้ NEWS_LANG ใน .env และสุดท้ายใช้ th */
export async function getNewsLang(): Promise<NewsLang> {
  const row = await prisma.appSetting.findUnique({
    where: { key: NEWS_LANG_KEY },
  });
  if (isLang(row?.value)) return row.value;
  const env = process.env.NEWS_LANG?.trim().toLowerCase();
  return isLang(env) ? env : "th";
}

export async function setNewsLang(lang: NewsLang): Promise<void> {
  await prisma.appSetting.upsert({
    where: { key: NEWS_LANG_KEY },
    create: { key: NEWS_LANG_KEY, value: lang },
    update: { value: lang },
  });
}

export async function getNewsFilter(): Promise<NewsFilterConfig> {
  const row = await prisma.appSetting.findUnique({
    where: { key: NEWS_FILTER_KEY },
  });
  if (!row) return DEFAULT_FILTER;
  try {
    const v = JSON.parse(row.value);
    return {
      mentionOnly:
        typeof v.mentionOnly === "boolean"
          ? v.mentionOnly
          : DEFAULT_FILTER.mentionOnly,
      sources: Array.isArray(v.sources)
        ? v.sources.filter((s: unknown): s is string => typeof s === "string")
        : [],
    };
  } catch {
    return DEFAULT_FILTER;
  }
}

export async function setNewsFilter(cfg: NewsFilterConfig): Promise<void> {
  const value = JSON.stringify(cfg);
  await prisma.appSetting.upsert({
    where: { key: NEWS_FILTER_KEY },
    create: { key: NEWS_FILTER_KEY, value },
    update: { value },
  });
}
