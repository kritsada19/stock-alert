import { z } from "zod";

export const DirectionSchema = z.enum(["UP", "DOWN", "BOTH"]);
export const PriceCrossParams = z.object({ target: z.number().finite().positive() });
export type PriceCrossParams = z.infer<typeof PriceCrossParams>;
