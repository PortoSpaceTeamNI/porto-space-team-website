/** Conversões de hora de Lisboa: ver lib/interviews/lisbon-time.ts (testado com `bun test`). */
export { lisbonToDate, lisbonToDateStrict, weekdayOf, addDays } from "@/lib/interviews/lisbon-time";
export const nowMs = () => Date.now();
