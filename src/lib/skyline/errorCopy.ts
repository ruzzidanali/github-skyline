import type { SkylineErrorCode } from "@/lib/github/errors";

export type ErrorCode = SkylineErrorCode | "BAD_YEAR";

export function errorCopy(code: ErrorCode): string {
  if (code === "NO_TOKEN" || code === "BAD_TOKEN") return "The city is closed for maintenance.";
  if (code === "RATE_LIMITED") return "Too many visitors. Try again in a minute.";
  return "Couldn't reach GitHub right now.";
}
