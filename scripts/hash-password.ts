import { createInterface } from "node:readline/promises";
import { hashPassword } from "../src/core/password";

async function askHidden(question: string): Promise<string> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: true,
  });
  let muted = false;
  (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (
    s,
  ) => {
    if (!muted) process.stdout.write(s);
  };
  const answer = rl.question(question);
  muted = true; // ซ่อนสิ่งที่พิมพ์
  try {
    return await answer;
  } finally {
    rl.close();
    process.stdout.write("\n");
  }
}

async function main() {
  const pw = await askHidden("รหัสผ่านใหม่ (อย่างน้อย 12 ตัว): ");
  if (pw.length < 12) throw new Error("รหัสผ่านสั้นเกินไป");
  if ((await askHidden("ยืนยันรหัสผ่าน: ")) !== pw)
    throw new Error("รหัสผ่านไม่ตรงกัน");
  console.log(`\nADMIN_PASSWORD_HASH="${await hashPassword(pw)}"`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
