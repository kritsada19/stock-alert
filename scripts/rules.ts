import "dotenv/config";
import { parseArgs } from "node:util";
import { z } from "zod";
import { prisma } from "../src/lib/db";
import { DirectionSchema, PriceCrossParams } from "../src/core/rule-params";

const USAGE = `ใช้:
  npm run rules -- add <SYMBOL> --target <ราคา> [--dir UP|DOWN|BOTH] [--cooldown <นาที>] [--note "..."]
  npm run rules -- list
  npm run rules -- target <ruleId> <ราคาใหม่>
  npm run rules -- toggle <ruleId>
  npm run rules -- rm <ruleId>`;

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      target: { type: "string" },
      dir: { type: "string", default: "BOTH" },
      cooldown: { type: "string" },
      note: { type: "string" },
    },
  });
  const [cmd, a1, a2] = positionals;

  switch (cmd) {
    case "add": {
      const symbol = (a1 ?? "").toUpperCase();
      if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(symbol)) throw new Error("symbol ไม่ถูกต้อง");
      const params = PriceCrossParams.parse({ target: Number(values.target) });
      const direction = DirectionSchema.parse(values.dir.toUpperCase());
      const cooldownMinutes = values.cooldown === undefined ? null : z.coerce.number().int().min(0).parse(values.cooldown);
      const ticker = await prisma.ticker.upsert({ where: { symbol }, create: { symbol }, update: {} });
      const rule = await prisma.alertRule.create({
        data: { tickerId: ticker.id, type: "PRICE_CROSS", direction, params, cooldownMinutes, note: values.note },
      });
      console.log(`เพิ่มกฎ ${rule.id}: ${symbol} ${direction} ${params.target}`);
      break;
    }
    case "list": {
      const rules = await prisma.alertRule.findMany({ include: { ticker: true }, orderBy: { createdAt: "asc" } });
      console.table(rules.map((r) => ({
        id: r.id, symbol: r.ticker.symbol, dir: r.direction, params: JSON.stringify(r.params),
        enabled: r.enabled, state: r.state, lastPrice: r.lastPrice,
        cooldown: r.cooldownMinutes ?? "default", cooldownUntil: r.cooldownUntil?.toISOString() ?? "",
      })));
      break;
    }
    case "target": {
      const params = PriceCrossParams.parse({ target: Number(a2) });
      // เปลี่ยนเป้าแล้วรีเซ็ตสถานะ จะได้ไม่เตือนทันทีถ้าราคาเลยเป้าใหม่ไปแล้ว
      await prisma.alertRule.update({
        where: { id: a1 },
        data: { params, state: "UNKNOWN", version: { increment: 1 }, cooldownUntil: null },
      });
      console.log(`ตั้งเป้าใหม่ ${params.target} แล้ว`);
      break;
    }
    case "toggle": {
      const r = await prisma.alertRule.findUniqueOrThrow({ where: { id: a1 } });
      await prisma.alertRule.update({
        where: { id: a1 },
        data: { enabled: !r.enabled, state: "UNKNOWN", version: { increment: 1 } },
      });
      console.log(`กฎ ${a1}: ${r.enabled ? "ปิด" : "เปิด"}แล้ว`);
      break;
    }
    case "rm": {
      await prisma.alertRule.delete({ where: { id: a1 } });
      console.log(`ลบกฎ ${a1} แล้ว (ประวัติแจ้งเตือนยังอยู่)`);
      break;
    }
    default:
      console.log(USAGE);
  }
}

main()
  .catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());