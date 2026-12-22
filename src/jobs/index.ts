import { runPricePoll } from "./price-poll";
import { runMaintenance } from "./maintenance";
import { flushOutboxWithLease } from "./outbox";

export type JobRunner = (o: { forceOpen?: boolean }) => Promise<unknown>;

export const JOBS: Record<string, JobRunner> = {
  "price-poll": (o) => runPricePoll(o),
  maintenance: () => runMaintenance(),
  "flush-outbox": () => flushOutboxWithLease(),
};