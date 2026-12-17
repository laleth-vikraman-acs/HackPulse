import type { Land, Source } from "./property";
export const recordTypes = [
  "Patta",
  "Chitta",
  "A-Register",
  "EC",
  "FMB",
  "TSLR",
  "ILR",
  "transfer",
  "linkedOTP",
] as const;
export type RecordType = (typeof recordTypes)[number];
type Lookup =
  | { available: false }
  | { available: true; source: string; retrievedAt: number; records: Source[] };
export interface LandProvider {
  available: (record: RecordType) => boolean;
  searchProperty: (query: Land) => Promise<Lookup>;
  fetch: (kind: RecordType, query: Land) => Promise<Lookup>;
}
// Only enable an adapter after authorization and response validation.
export const government: LandProvider = {
  available: () => false,
  searchProperty: async () => ({ available: false }),
  fetch: async () => ({ available: false }),
};
