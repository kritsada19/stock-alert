import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { NYSE_HOLIDAYS_SEED } from "../src/core/holidays-seed";

const prisma = new PrismaClient();

async function main() {
  for (const h of NYSE_HOLIDAYS_SEED) {
    const data = { name: h.name, closeTimeEt: h.closeTimeEt, source: "seed:nyse" };
    await prisma.marketHoliday.upsert({
      where: { date: new Date(`${h.date}T00:00:00Z`) },
      create: { date: new Date(`${h.date}T00:00:00Z`), ...data },
      update: data,
    });
  }
  console.log(`seed วันหยุด ${NYSE_HOLIDAYS_SEED.length} รายการ`);
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());