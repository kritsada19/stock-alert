"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { requireUser } from "@/server/auth-guard";
import { RuleForm, toRuleData } from "@/core/rule-params";
import { planRuleUpdate, rulePatchFields } from "@/core/rule-edit";
import { type ActionState, done, fail, zodMessage } from "@/lib/action-state";

export async function saveRule(
  tickerId: string,
  ruleId: string | null,
  _prev: ActionState,
  fd: FormData,
): Promise<ActionState> {
  await requireUser();
  const parsed = RuleForm.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail(zodMessage(parsed.error));
  const data = toRuleData(parsed.data);

  if (!ruleId) {
    await prisma.alertRule.create({ data: { tickerId, ...data } });
    revalidatePath(`/tickers/${tickerId}`);
    revalidatePath("/tickers");
    return done("เพิ่มกฎแล้ว จะเตือนเมื่อเข้าเงื่อนไขครั้งถัดไป");
  }

  const before = await prisma.alertRule.findUniqueOrThrow({
    where: { id: ruleId },
  });
  if (before.tickerId !== tickerId) return fail("กฎไม่ตรงกับหุ้นนี้");
  const plan = planRuleUpdate(
    before,
    { ...data, enabled: before.enabled },
    getEnv().DEFAULT_COOLDOWN_MINUTES,
  );
  await prisma.alertRule.update({
    where: { id: ruleId },
    data: { ...data, ...rulePatchFields(plan), version: { increment: 1 } },
  });
  revalidatePath(`/tickers/${tickerId}`);
  return done(
    plan.resetState
      ? "บันทึกแล้ว (เริ่มนับใหม่ ไม่เตือนจากสถานะเดิม)"
      : "บันทึกแล้ว",
  );
}

export async function toggleRule(id: string): Promise<void> {
  await requireUser();
  const r = await prisma.alertRule.findUniqueOrThrow({ where: { id } });
  await prisma.alertRule.update({
    where: { id },
    data: {
      enabled: !r.enabled,
      ...rulePatchFields({ resetState: true }),
      version: { increment: 1 },
    },
  });
  revalidatePath(`/tickers/${r.tickerId}`);
  revalidatePath("/tickers");
}

export async function deleteRule(id: string): Promise<void> {
  await requireUser();
  const r = await prisma.alertRule.delete({ where: { id } });
  revalidatePath(`/tickers/${r.tickerId}`);
  revalidatePath("/tickers");
}
