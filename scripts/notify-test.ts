import "dotenv/config";
import { sendTelegram } from "../src/lib/telegram";
import { formatDualTime } from "../src/core/format";

sendTelegram(`✅ ทดสอบระบบแจ้งเตือนหุ้น\nเวลา: ${formatDualTime(new Date())}`)
  .then(() => console.log("ส่งแล้ว"))
  .catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
