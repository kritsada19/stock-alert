import "dotenv/config";
import { Client } from "@upstash/qstash";

const SCHEDULES = [
  { job: "price-poll", cron: "CRON_TZ=America/New_York */5 9-16 * * 1-5" },
  // 28B: 00:00–03:40 ET อังคาร–เสาร์ ใช้ประเมินแท่งของวันก่อนหน้า ส่วนรอบวันจันทร์ไว้เก็บแท่งวันศุกร์ที่ยังขาด (ถ้าเสาร์ยังดึงไม่ได้)
  { job: "daily-bars", cron: "CRON_TZ=America/New_York 0,20,40 0-3 * * 1-6" },
  // นาทีที่ 7 จะไม่ชนกับ price-poll ที่รันทุก 5 นาที
  { job: "news-poll", cron: "CRON_TZ=America/New_York 7 * * * *" },
  { job: "maintenance", cron: "CRON_TZ=America/New_York 0 3 * * *" },
];

async function main() {
  const token = process.env.QSTASH_TOKEN;
  const appUrl = process.env.APP_URL?.replace(/\/$/, "");
  if (!token || !appUrl?.startsWith("https://"))
    throw new Error("ต้องตั้ง QSTASH_TOKEN และ APP_URL (https://...) ใน .env");

  const client = new Client({
    token,
    ...(process.env.QSTASH_URL ? { baseUrl: process.env.QSTASH_URL } : {}),
  });
  const existing = await client.schedules.list();

  for (const s of SCHEDULES) {
    const destination = `${appUrl}/api/jobs/${s.job}`;
    for (const old of existing.filter((e) => e.destination === destination)) {
      await client.schedules.delete(old.scheduleId);
    }
    const { scheduleId } = await client.schedules.create({
      destination,
      cron: s.cron,
      retries: 2,
    });
    console.log(`${s.job}: ${scheduleId}  ${s.cron}`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
