import "dotenv/config";
import { parseArgs } from "node:util";
import { prisma } from "../src/lib/db";
import { ema, macd, rsi } from "../src/core/indicators";
import { evaluateIndicatorRule } from "../src/core/indicator-rule";
import {
  INDICATOR_TYPES,
  parseIndicatorParams,
  SymbolSchema,
} from "../src/core/rule-params";
import { describeRule } from "../src/core/rule-describe";
import { nyDateToDbDate } from "../src/core/market-calendar";
import { loadCloses } from "../src/jobs/bars";

const USAGE = `ใช้:
  npm run bars -- show <SYMBOL> [--n 5]          ค่า EMA12/26, RSI14, MACD(12,26,9) ไว้เทียบกับ TradingView
  npm run bars -- replay <ruleId> [--days 60]    ดูย้อนหลังว่ากฎนี้จะเตือนวันไหนบ้าง (ไม่ส่งจริง)
  npm run bars -- rewind <ruleId> <YYYY-MM-DD>   ถอย lastBarDate เพื่อให้รอบถัดไปประเมินแท่งหลังวันนั้น (สูงสุด 5 แท่ง)
  npm run bars -- reset <SYMBOL>                 ลบแท่งทั้งหมดของหุ้นนี้ แล้วดึงย้อนหลังใหม่ (ใช้เมื่อมี split)`;

const r4 = (v: number | null | undefined) =>
  v == null ? "" : Number(v.toFixed(4));

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      n: { type: "string", default: "5" },
      days: { type: "string", default: "60" },
    },
  });
  const [cmd, a1, a2] = positionals;

  switch (cmd) {
    case "show": {
      const symbol = SymbolSchema.parse(a1 ?? "");
      const t = await prisma.ticker.findUniqueOrThrow({ where: { symbol } });
      const bars = await loadCloses(t.id);
      if (!bars.length)
        throw new Error(
          "ยังไม่มีแท่ง ให้รัน npm run job -- daily-bars ก่อน (ต้องมีกฎ indicator ที่เปิดอยู่)",
        );
      const c = bars.map((b) => b.close);
      const e12 = ema(c, 12),
        e26 = ema(c, 26),
        r14 = rsi(c, 14),
        m = macd(c, 12, 26, 9);
      const n = Math.min(Number(values.n) || 5, bars.length);
      console.log(
        `${symbol}: ${bars.length} แท่ง (${bars[0].date} ถึง ${bars[bars.length - 1].date})`,
      );
      console.table(
        bars.slice(-n).map((b, k) => {
          const i = bars.length - n + k;
          return {
            date: b.date,
            close: b.close,
            EMA12: r4(e12[i]),
            EMA26: r4(e26[i]),
            RSI14: r4(r14[i]),
            MACD: r4(m.macd[i]),
            Signal: r4(m.signal[i]),
            Hist: r4(m.histogram[i]),
          };
        }),
      );
      break;
    }
    case "replay": {
      const rule = await prisma.alertRule.findUniqueOrThrow({
        where: { id: a1 ?? "" },
        include: { ticker: true },
      });
      const ip = parseIndicatorParams(rule.type, rule.params);
      if (!ip) throw new Error("กฎนี้ไม่ใช่ indicator หรือ params ไม่ถูกต้อง");
      const bars = await loadCloses(rule.tickerId);
      const days = Math.min(Number(values.days) || 60, bars.length - 1);
      if (days < 1) throw new Error("แท่งไม่พอ");
      const r = evaluateIndicatorRule(
        {
          ...ip,
          direction: rule.direction,
          lastBarDate: bars[bars.length - 1 - days].date,
        },
        bars,
        days,
      );
      console.log(
        `${rule.ticker.symbol} ${describeRule(rule)}: ย้อนหลัง ${days} แท่ง พบ ${r.events.length} ครั้ง (dry-run)`,
      );
      console.table(
        r.events.map((e) => ({
          date: e.date,
          crossed: e.crossed,
          close: e.close,
          ...Object.fromEntries(
            Object.entries(e.values).map(([k, v]) => [k, r4(v)]),
          ),
        })),
      );
      break;
    }
    case "rewind": {
      if (!a1 || !/^\d{4}-\d{2}-\d{2}$/.test(a2 ?? "")) throw new Error(USAGE);
      const rule = await prisma.alertRule.findUniqueOrThrow({
        where: { id: a1 },
      });
      if (!parseIndicatorParams(rule.type, rule.params))
        throw new Error("ใช้ได้กับกฎ indicator เท่านั้น");
      await prisma.alertRule.update({
        where: { id: a1 },
        data: { lastBarDate: nyDateToDbDate(a2!), version: { increment: 1 } },
      });
      console.log(
        `ตั้ง lastBarDate = ${a2} แล้ว รอบถัดไปจะประเมินแท่งหลังวันนี้ (สูงสุด 5 แท่ง)`,
      );
      break;
    }
    case "reset": {
      const symbol = SymbolSchema.parse(a1 ?? "");
      const t = await prisma.ticker.findUniqueOrThrow({ where: { symbol } });
      const [del] = await prisma.$transaction([
        prisma.dailyBar.deleteMany({ where: { tickerId: t.id } }),
        prisma.alertRule.updateMany({
          where: { tickerId: t.id, type: { in: INDICATOR_TYPES } },
          data: {
            lastBarDate: null,
            state: "UNKNOWN",
            version: { increment: 1 },
          },
        }),
      ]);
      console.log(
        `ลบ ${del.count} แท่งของ ${symbol} แล้ว รอบถัดไปจะดึงย้อนหลังใหม่และตั้งจุดเริ่มต้นใหม่ (ไม่เตือน)`,
      );
      break;
    }
    default:
      console.log(USAGE);
  }
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
