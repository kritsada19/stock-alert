import { runPricePoll } from "./price-poll";
import { runDailyBars } from "./daily-bars";
import { runNewsPoll } from "./news-poll";
import { runMaintenance } from "./maintenance";
import { flushOutboxWithLease } from "./outbox";
import { flushNewsOutboxWithLease } from "./news-outbox";

export type JobRunner = (o: { forceOpen?: boolean }) => Promise<unknown>;

export const JOBS: Record<string, JobRunner> = {
  "price-poll": (o) => runPricePoll(o),
  "daily-bars": () => runDailyBars(),
  "news-poll": () => runNewsPoll(),
  maintenance: () => runMaintenance(),
  "flush-outbox": () => flushOutboxWithLease(),
  "flush-news": () => flushNewsOutboxWithLease(),
};
