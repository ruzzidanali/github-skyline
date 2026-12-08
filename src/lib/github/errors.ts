export type SkylineErrorCode = "NO_TOKEN" | "BAD_TOKEN" | "RATE_LIMITED" | "NOT_FOUND" | "UPSTREAM";

export class SkylineError extends Error {
  readonly code: SkylineErrorCode;

  constructor(code: SkylineErrorCode, message?: string) {
    super(message ?? code);
    this.name = "SkylineError";
    this.code = code;
  }
}

export const isSkylineError = (e: unknown): e is SkylineError =>
  e instanceof SkylineError || (typeof e === "object" && e !== null && (e as { name?: string }).name === "SkylineError");
