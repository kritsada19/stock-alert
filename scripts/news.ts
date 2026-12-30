import "dotenv/config";
import { parseArgs } from "node:util";
import { prisma } from "../src/lib/db";
import { getFinnhub } from "../src/providers";
import { recordApiUsage } from "../src/jobs/api-usage";
import { SymbolSchema } from "../src/core/rule-params";
import { formatDualTime, truncate } from "../src/core/format";
import { getNewsFilter } from "../src/lib/settings";
import { createImportanceFilter } from "../src/core/news-importance";

const USAGE = `ใช้:
  npm run news -- test <SYMBOL> [--hours 24]   ดูข่าวจริงที่ระบบจะส่ง (dry-run: ไม่บันทึก ไม่ส่ง ใช้ Finnhub 1 ครั้ง)
  npm run news -- since <SYMBOL> <ชั่วโมง>      ถอยจุดเริ่มติดตามย้อนไป N ชั่วโมง เพื่อทดสอบการส่ง`;

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { hours: { type: "string", default: "24" } },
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
  const t = await prisma.ticker.findUnique({
    where: { symbol },
    select: { name: true },
  });
  const isImportant = createImportanceFilter(await getNewsFilter());
  const rows = news
    .filter((n) => n.publishedAt.getTime() >= cutoff)
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime())
    .map((n) => ({
      ผ่าน: isImportant(n, { symbol, name: t?.name }) ? "✓" : "",
      time: formatDualTime(n.publishedAt),
      source: n.source,
      headline: truncate(n.headline, 70),
    }));
  console.log(
    `${symbol}: ${rows.length} ข่าวใน ${hours} ชม. ผ่านตัวกรอง ${rows.filter((r) => r.ผ่าน).length}`,
  );
  console.table(rows);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
