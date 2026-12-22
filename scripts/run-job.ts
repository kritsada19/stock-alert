import "dotenv/config";
import { parseArgs } from "node:util";
import { JOBS } from "../src/jobs";
import { prisma } from "../src/lib/db";

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { "force-open": { type: "boolean", default: false } },
  });
  const name = positionals[0];
  if (!name || !Object.hasOwn(JOBS, name)) {
    throw new Error(`ใช้: npm run job -- <${Object.keys(JOBS).join("|")}> [--force-open]`);
  }
  const result = await JOBS[name]({ forceOpen: values["force-open"] });
  console.dir(result, { depth: null });
}

main()
  .catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());