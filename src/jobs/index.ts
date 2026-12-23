import { runPricePoll } from "./price-poll";
import { runDailyBars } from "./daily-bars";
import { runMaintenance } from "./maintenance";
import { flushOutboxWithLease } from "./outbox";

export type JobRunner = (o: { forceOpen?: boolean }) => Promise<unknown>;

export const JOBS: Record<string, JobRunner> = {
  "price-poll": (o) => runPricePoll(o),
  "daily-bars": () => runDailyBars(),
  maintenance: () => runMaintenance(),
  "flush-outbox": () => flushOutboxWithLease(),
};
