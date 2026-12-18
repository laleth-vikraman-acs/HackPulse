import type { Visit } from "./types9.ts";
export const transitions: Record<string, Visit["state"][]> = {
  NEW: ["REQUESTED"],
  REQUESTED: ["ASSIGNED"],
  ASSIGNED: ["SCHEDULED", "ASSIGNED"],
  SCHEDULED: ["IN_PROGRESS", "ASSIGNED"],
  IN_PROGRESS: ["IN_PROGRESS", "EVIDENCE_SUBMITTED"],
  EVIDENCE_SUBMITTED: ["REVIEW_REQUIRED"],
  REVIEW_REQUIRED: ["COMPLETED", "REINSPECTION_REQUIRED"],
  REINSPECTION_REQUIRED: ["ASSIGNED"],
  COMPLETED: ["REINSPECTION_REQUIRED"],
};
export const inspectorStep = (state: string) =>
  ["IN_PROGRESS", "EVIDENCE_SUBMITTED"].includes(state);
