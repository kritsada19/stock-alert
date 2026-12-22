import { getEnv } from "./env";
import { fetchJson, telegramRetryAfter } from "../core/retry";

export async function sendTelegram(text: string): Promise<void> {
  const env = getEnv();
  await fetchJson(
    `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_CHAT_ID,
        text,
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
      }),
    },
    { label: "telegram sendMessage", retries: 3, retryAfterFromBody: telegramRetryAfter },
  );
}