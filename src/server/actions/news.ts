"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/server/auth-guard";
import {
  keywordListError,
  normalizeText,
  parseKeywordList,
} from "@/core/news-filter";
import { flushNewsOutboxWithLease } from "@/jobs/news-outbox";
import { type ActionState, done, fail } from "@/lib/action-state";

const sameSet = (a: string[], b: string[]) =>
  a.map(normalizeText).sort().join("\n") ===
  b.map(normalizeText).sort().join("\n");

export async function saveNewsSettings(
  tickerId: string,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  await requireUser();
  const enabled = fd.get("newsEnabled") === "on";
  const include = parseKeywordList(String(fd.get("newsKeywords") ?? ""));
  const exclude = parseKeywordList(String(fd.get("newsExcludeKeywords") ?? ""));
  const err = keywordListError(include) ?? keywordListError(exclude);
  if (err) return fail(err);

  const t = await prisma.ticker.findUnique({ where: { id: tickerId } });
  if (!t) return fail("ไม่พบหุ้นนี้");
  const restart =
    enabled !== t.newsEnabled ||
    !sameSet(include, t.newsKeywords) ||
    !sameSet(exclude, t.newsExcludeKeywords);

  await prisma.$transaction([
    prisma.ticker.update({
      where: { id: tickerId },
      data: {
        newsEnabled: enabled,
        newsKeywords: include,
        newsExcludeKeywords: exclude,
        // เริ่มนับใหม่: ส่งเฉพาะข่าวที่เผยแพร่หลังจากนี้
        ...(restart
          ? { newsSince: enabled ? new Date() : null, newsLastFetchedAt: null }
          : {}),
      },
    }),
    ...(enabled
      ? []
      : [
          prisma.newsItem.updateMany({
            where: { tickerId, status: "PENDING" },
            data: { status: "SKIPPED", skipReason: "ปิดการติดตามข่าว" },
          }),
        ]),
  ]);
  revalidatePath("/tickers", "layout");
  revalidatePath("/news");
  if (enabled && include.length === 0)
    return done("บันทึกแล้ว แต่ยังไม่มีคีย์เวิร์ด จึงยังไม่ส่งข่าว");
  return done(
    restart && enabled
      ? "บันทึกแล้ว จะส่งเฉพาะข่าวที่ออกหลังจากนี้"
      : "บันทึกแล้ว",
  );
}

export async function retryNews(id: string): Promise<void> {
  await requireUser();
  const r = await prisma.newsItem.updateMany({
    where: { id, status: "FAILED" },
    data: { status: "PENDING", attempts: 0, lastError: null },
  });
  if (r.count) {
    try {
      await flushNewsOutboxWithLease();
    } catch {
      /* ส่งไม่ได้ก็ค้าง PENDING ไว้ให้รอบถัดไป */
    }
  }
  revalidatePath("/news");
  revalidatePath("/tickers", "layout");
}
