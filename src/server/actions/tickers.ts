"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireUser } from "@/server/auth-guard";
import { getPriceProvider } from "@/providers";
import { recordApiUsage } from "@/jobs/api-usage";
import { SymbolSchema } from "@/core/rule-params";
import { rulePatchFields } from "@/core/rule-edit";
import { fmtPrice } from "@/core/format";
import { errMsg } from "@/core/errors";
import { type ActionState, done, fail, zodMessage } from "@/lib/action-state";

const AddTicker = z.object({
  symbol: SymbolSchema,
  name: z
    .string()
    .trim()
    .max(100)
    .transform((s) => s || null),
});

export async function addTicker(
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  await requireUser();
  const parsed = AddTicker.safeParse({
    symbol: fd.get("symbol") ?? "",
    name: fd.get("name") ?? "",
  });
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const { symbol, name } = parsed.data;
  if (await prisma.ticker.findUnique({ where: { symbol } }))
    return fail(`มี ${symbol} อยู่แล้ว`);

  // ตรวจว่าสัญลักษณ์มีจริง (ใช้ 1 call)
  let priceNote = "";
  const provider = getPriceProvider();
  if (provider.name !== "mock") {
    const before = provider.callCount();
    try {
      priceNote = ` ราคาล่าสุด ${fmtPrice((await provider.getQuote(symbol)).price)}`;
    } catch (e) {
      return fail(`ตรวจสัญลักษณ์ไม่ผ่าน: ${errMsg(e)}`);
    } finally {
      await recordApiUsage(provider.name, provider.callCount() - before);
    }
  }

  try {
    await prisma.ticker.create({ data: { symbol, name } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return fail(`มี ${symbol} อยู่แล้ว`);
    throw e;
  }
  revalidatePath("/tickers");
  return done(`เพิ่ม ${symbol} แล้ว${priceNote}`);
}

export async function toggleTicker(id: string): Promise<void> {
  await requireUser();
  const t = await prisma.ticker.findUniqueOrThrow({ where: { id } });
  await prisma.$transaction([
    prisma.ticker.update({ where: { id }, data: { enabled: !t.enabled } }),
    // เปิดกลับมา: ล้างสถานะกฎ จะได้ไม่เตือนจากสถานะที่ค้างไว้ตอนปิด
    ...(t.enabled
      ? []
      : [
          prisma.alertRule.updateMany({
            where: { tickerId: id },
            data: {
              ...rulePatchFields({ resetState: true }),
              version: { increment: 1 },
            },
          }),
        ]),
  ]);
  revalidatePath("/tickers");
  revalidatePath(`/tickers/${id}`);
}

export async function deleteTicker(id: string, toList: boolean): Promise<void> {
  await requireUser();
  await prisma.ticker.delete({ where: { id } }); // กฎถูกลบตาม (Cascade) ส่วนประวัติยังอยู่ (SetNull)
  revalidatePath("/tickers");
  if (toList) redirect("/tickers");
}
