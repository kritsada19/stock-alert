"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth-guard";
import { sendTelegram } from "@/lib/telegram";
import { runPricePoll } from "@/jobs/price-poll";
import { formatDualTime } from "@/core/format";
import { errMsg } from "@/core/errors";
import { type ActionState, done, fail } from "@/lib/action-state";

export async function sendTestMessage(
  _prev: ActionState,
): Promise<ActionState> {
  await requireUser();
  try {
    await sendTelegram(`ทดสอบจากหน้าเว็บ\nเวลา: ${formatDualTime(new Date())}`);
    return done("ส่งแล้ว ตรวจใน Telegram");
  } catch (e) {
    return fail(`ส่งไม่สำเร็จ: ${errMsg(e)}`);
  }
}

export async function runPricePollNow(
  _prev: ActionState,
): Promise<ActionState> {
  await requireUser();
  try {
    const s = await runPricePoll(); // เคารพเวลาตลาด นอกเวลาจะได้ skipped
    revalidatePath("/");
    const err = s.errors.length ? `, error ${s.errors.length}` : "";
    return done(
      `${s.status}: ${s.symbols} หุ้น, ${s.rules} กฎ, เตือน ${s.triggered}${err}`,
    );
  } catch (e) {
    return fail(errMsg(e));
  }
}
