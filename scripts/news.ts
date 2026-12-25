import "dotenv/config";
import { parseArgs } from "node:util";
import { prisma } from "../src/lib/db";
import { getFinnhub } from "../src/providers";
import { recordApiUsage } from "../src/jobs/api-usage";
import { createNewsMatcher, parseKeywordList } from "../src/core/news-filter";
import { SymbolSchema } from "../src/core/rule-params";
import { formatDualTime, truncate } from "../src/core/format";

const USAGE = `ใช้:
  npm run news -- test <SYMBOL> [--hours 24] [--kw "earnings,guidance"] [--ex "rumor"]
      ดึงข่าวจริงแล้วแสดงว่าข่าวไหนผ่านตัวกรอง (dry-run: ไม่บันทึก ไม่ส่ง ใช้ Finnhub 1 ครั้ง)
      ถ้าไม่ใส่ --kw หรือ --ex จะใช้คีย์เวิร์ดที่ตั้งไว้ของหุ้นนั้น
  npm run news -- since <SYMBOL> <ชั่วโมง>
      ถอยจุดเริ่มติดตามย้อนไป N ชั่วโมง เพื่อทดสอบการส่ง (รอบถัดไปจะส่งข่าวในช่วงนั้นที่ผ่านตัวกรอง)`;

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      hours: { type: "string", default: "24" },
      kw: { type: "string" },
      ex: { type: "string" },
    },
  });
  const [cmd, a1, a2] = positionals;

  if (cmd === "since" && a1 && a2) {
    const symbol = SymbolSchema.parse(a1);
    const hours = Number(a2);
    if (!Number.isFinite(hours) || hours <= 0 || hours > 72)
      throw new Error("ชั่วโมงต้องอยู่ระหว่าง 1–72");
    const t = await prisma.ticker.update({
      where: { symbol },
      data: {
        newsSince: new Date(Date.now() - hours * 3_600_000),
        newsLastFetchedAt: null,
      },
    });
    console.log(
      `${symbol}: ติดตามข่าวตั้งแต่ ${formatDualTime(t.newsSince!)} แล้ว รัน npm run job -- news-poll ต่อได้เลย`,
    );
    return;
  }

  if (cmd !== "test" || !a1) {
    console.log(USAGE);
    return;
  }
  const symbol = SymbolSchema.parse(a1);
  const t = await prisma.ticker.findUnique({ where: { symbol } });
  const include =
    values.kw !== undefined
      ? parseKeywordList(values.kw)
      : (t?.newsKeywords ?? []);
  const exclude =
    values.ex !== undefined
      ? parseKeywordList(values.ex)
      : (t?.newsExcludeKeywords ?? []);
  const hours = Math.min(Math.max(Number(values.hours) || 24, 1), 24 * 7);
  const now = Date.now();
  const cutoff = now - hours * 3_600_000;
  const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

  const fh = getFinnhub();
  const before = fh.callCount();
  let news;
  try {
    news = await fh.getCompanyNews(symbol, day(cutoff - 86_400_000), day(now));
  } finally {
    await recordApiUsage("finnhub", fh.callCount() - before);
  }

  const match = createNewsMatcher(include, exclude);
  const rows = news
    .filter((n) => n.publishedAt.getTime() >= cutoff)
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
    .map((n) => {
      const m = match(n);
      return {
        time: formatDualTime(n.publishedAt),
        pass: m.pass ? "✓" : "",
        matched: m.matched.join(","),
        excluded: m.excludedBy.join(","),
        source: n.source,
        headline: truncate(n.headline, 70),
      };
    });
  console.log(
    `${symbol}: ${rows.length} ข่าวใน ${hours} ชม. ผ่านตัวกรอง ${rows.filter((r) => r.pass).length}`,
  );
  console.log(
    `include=[${include.join(", ")}] exclude=[${exclude.join(", ")}]`,
  );
  if (!include.length)
    console.log("ไม่มีคีย์เวิร์ด: ระบบจะไม่ส่งข่าวของหุ้นนี้");
  console.table(rows);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
