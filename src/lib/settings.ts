import { prisma } from "./db";
import type { NewsLang } from "../providers/translate";

const NEWS_LANG_KEY = "newsLang";
const isLang = (v: unknown): v is NewsLang => v === "th" || v === "en";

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
