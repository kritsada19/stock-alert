"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/server/auth-guard";
import { flushNewsOutboxWithLease } from "@/jobs/news-outbox";
import { type ActionState, done, fail } from "@/lib/action-state";
import { setNewsLang } from "@/lib/settings";
import { setNewsFilter } from "@/lib/settings";

export async function saveNewsSettings(
  tickerId: string,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  await requireUser();
  const enabled = fd.get("newsEnabled") === "on";
  const t = await prisma.ticker.findUnique({ where: { id: tickerId } });
  if (!t) return fail("ไม่พบหุ้นนี้");
  if (enabled === t.newsEnabled) return done("บันทึกแล้ว");

  await prisma.$transaction([
    prisma.ticker.update({
      where: { id: tickerId },
      data: {
        newsEnabled: enabled,
        newsSince: enabled ? new Date() : null,
        newsLastFetchedAt: null,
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
  return done(
    enabled ? "เปิดแล้ว จะส่งทุกข่าวที่ออกหลังจากนี้" : "ปิดการส่งข่าวแล้ว",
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

export async function saveNewsLang(
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  await requireUser();
  const lang = fd.get("newsLang");
  if (lang !== "th" && lang !== "en") return fail("ภาษาไม่ถูกต้อง");
  await setNewsLang(lang);
  revalidatePath("/news");
  return done(
    lang === "th"
      ? "จะส่งข่าวเป็นภาษาไทย"
      : "จะส่งข่าวเป็นภาษาอังกฤษ (ต้นฉบับ)",
  );
}

export async function saveNewsFilter(
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  await requireUser();
  const sources = [
    ...new Set(
      String(fd.get("sources") ?? "")
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ];
  if (sources.length > 50 || sources.some((s) => s.length > 60))
    return fail("รายชื่อแหล่งข่าวยาวเกินไป");
  const mentionOnly = fd.get("mentionOnly") === "on";
  await setNewsFilter({ mentionOnly, sources });
  revalidatePath("/news");
  return done(
    sources.length || mentionOnly
      ? "บันทึกตัวกรองแล้ว มีผลตั้งแต่รอบถัดไป"
      : "ปิดตัวกรองแล้ว จะส่งทุกข่าว",
  );
}
